/**
 * One place that talks to Claude. Structured outputs (zod), prompt caching on
 * the system prompt, server-side refusal fallbacks on by default, and errors
 * mapped to something the app can show.
 */
import Anthropic from '@anthropic-ai/sdk'
import { betaZodOutputFormat } from '@anthropic-ai/sdk/helpers/beta/zod'
import type { z } from 'zod'

export const MODEL = 'claude-opus-5-5'

let client: Anthropic | null = null
function getClient(): Anthropic {
  if (!client) client = new Anthropic({ maxRetries: 2, timeout: 55_000 })
  return client
}

export class AiError extends Error {
  status: number
  retryable: boolean
  constructor(status: number, message: string, retryable = false) {
    super(message)
    this.status = status
    this.retryable = retryable
  }
}

export type Effort = 'low' | 'medium' | 'high'

/** SDK and parse failures → an AiError the app can show (never the key). */
function mapError(e: unknown): AiError {
  if (e instanceof AiError) return e
  if (e instanceof Anthropic.AuthenticationError) return new AiError(502, 'The AI key on the server is missing or invalid.')
  if (e instanceof Anthropic.RateLimitError) return new AiError(503, 'The AI is busy right now. Try again in a moment.', true)
  if (e instanceof Anthropic.APIConnectionError) return new AiError(503, 'Could not reach the AI service.', true)
  if (e instanceof Anthropic.APIError) return new AiError(502, `AI error (${e.status ?? '?'}): ${String(e.message).replace(/sk-ant-[\w-]+/g, '[key]').slice(0, 300)}`, (e.status ?? 500) >= 500)
  // Not an API error: usually the structured output failed to parse, or a refusal came back.
  const msg = e instanceof Error ? `${e.name}: ${e.message}` : String(e)
  console.error('ask() failed:', msg)
  return new AiError(500, `Unexpected AI error (${msg.replace(/sk-ant-[\w-]+/g, '[key]').slice(0, 200)}).`, true)
}

export async function ask<S extends z.ZodType>(opts: {
  system: string
  user: string
  schema: S
  effort: Effort
  maxTokens?: number
  /** Fast mode: ~2.5× output speed at higher per-token price; for long structured results that must beat a function timeout. */
  fast?: boolean
}): Promise<z.infer<S>> {
  if (!process.env.ANTHROPIC_API_KEY) throw new AiError(503, 'The AI coach is not set up on the server yet (no API key).')
  const c = getClient()
  let res
  try {
    res = await c.beta.messages.parse({
      model: MODEL,
      max_tokens: opts.maxTokens ?? 8000,
      betas: ['server-side-fallback-2026-07-01'],
      fallbacks: 'default',
      system: [{ type: 'text', text: opts.system, cache_control: { type: 'ephemeral' } }],
      messages: [{ role: 'user', content: opts.user }],
      output_config: { effort: opts.effort, format: betaZodOutputFormat(opts.schema) },
      ...(opts.fast ? { speed: 'fast' as const } : {}),
    })
  } catch (e) {
    throw mapError(e)
  }
  if (res.stop_reason === 'refusal') throw new AiError(422, 'The AI declined this request.')
  if (res.stop_reason === 'max_tokens') throw new AiError(502, 'The AI answer was cut off. Try again.', true)
  const parsed = res.parsed_output
  if (!parsed) throw new AiError(502, 'The AI answer could not be read. Try again.', true)
  const check = opts.schema.safeParse(parsed)
  if (!check.success) throw new AiError(502, 'The AI answer had the wrong shape. Try again.', true)
  return check.data
}

/**
 * Like ask(), but Claude may search the web and read pages first (server-side
 * tools, nothing to run here). Streams so a long turn never trips the HTTP
 * timeout, resumes a paused turn, and reports how many searches and reads it
 * made so the app can say what the answer rests on. Meant for the chart
 * cross-check; one call can run a few minutes, so the caller's function must
 * allow that (api/[name].ts sets maxDuration).
 */
export async function askWeb<S extends z.ZodType>(opts: {
  system: string
  user: string
  schema: S
  effort: Effort | 'xhigh'
  maxTokens?: number
  /** caps on tool use, so a check cannot run away */
  searches?: number
  fetches?: number
  /** sites never searched or read (e.g. ones whose terms forbid scraping) */
  blocked?: string[]
  /** wall-clock budget for the whole call, ms */
  budgetMs?: number
}): Promise<{ data: z.infer<S>; searches: number; fetches: number }> {
  if (!process.env.ANTHROPIC_API_KEY) throw new AiError(503, 'The AI coach is not set up on the server yet (no API key).')
  const c = getClient()
  const deadline = Date.now() + (opts.budgetMs ?? 270_000)
  const blocked = opts.blocked?.length ? opts.blocked : null
  const tools = [
    { type: 'web_search_20260318' as const, name: 'web_search' as const, max_uses: opts.searches ?? 8, blocked_domains: blocked },
    { type: 'web_fetch_20260318' as const, name: 'web_fetch' as const, max_uses: opts.fetches ?? 6, blocked_domains: blocked, max_content_tokens: 20_000 },
  ]
  const messages: Anthropic.Beta.BetaMessageParam[] = [{ role: 'user', content: opts.user }]
  let searches = 0
  let fetches = 0
  let container: string | undefined
  for (let turn = 0; turn < 4; turn++) {
    const left = deadline - Date.now()
    if (left < 15_000) break
    let res
    try {
      const stream = c.beta.messages.stream(
        {
          model: MODEL,
          max_tokens: opts.maxTokens ?? 16_000,
          betas: ['server-side-fallback-2026-07-01'],
          fallbacks: 'default',
          system: [{ type: 'text', text: opts.system, cache_control: { type: 'ephemeral' } }],
          messages,
          tools,
          thinking: { type: 'adaptive' },
          output_config: { effort: opts.effort, format: betaZodOutputFormat(opts.schema) },
          ...(container ? { container } : {}),
        },
        { timeout: left, maxRetries: 0 },
      )
      res = await stream.finalMessage()
    } catch (e) {
      throw mapError(e)
    }
    for (const b of res.content) {
      if (b.type === 'server_tool_use') {
        if (b.name === 'web_search') searches++
        else if (b.name === 'web_fetch') fetches++
      }
    }
    if (res.container?.id) container = res.container.id
    if (res.stop_reason === 'pause_turn') {
      // The server paused a long tool turn; send it back unchanged and it carries on.
      messages.push({ role: 'assistant', content: res.content })
      continue
    }
    if (res.stop_reason === 'refusal') throw new AiError(422, 'The AI declined this request.')
    if (res.stop_reason === 'max_tokens') throw new AiError(502, 'The AI answer was cut off. Try again.', true)
    const parsed = res.parsed_output
    if (!parsed) throw new AiError(502, 'The AI answer could not be read. Try again.', true)
    const check = opts.schema.safeParse(parsed)
    if (!check.success) throw new AiError(502, 'The AI answer had the wrong shape. Try again.', true)
    return { data: check.data, searches, fetches }
  }
  throw new AiError(504, 'The check ran out of time before it finished. Try again; a second run is often quicker.', true)
}
