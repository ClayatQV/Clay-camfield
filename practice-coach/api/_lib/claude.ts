/**
 * One place that talks to Claude. Structured outputs (zod schema, parsed here
 * so a cut-off answer is reported as such), streaming, prompt caching on the
 * system prompt, server-side refusal fallbacks on by default, and errors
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
  if (e instanceof Anthropic.AuthenticationError) return new AiError(502, 'The AI key on the server was rejected: it has expired or been revoked. Make a new key in the Anthropic Console, replace ANTHROPIC_API_KEY in Vercel, and redeploy.')
  if (e instanceof Anthropic.RateLimitError) return new AiError(503, 'The AI is busy right now. Try again in a moment.', true)
  if (e instanceof Anthropic.APIConnectionError) return new AiError(503, 'Could not reach the AI service.', true)
  if (e instanceof Anthropic.APIError) return new AiError(502, `AI error (${e.status ?? '?'}): ${String(e.message).replace(/sk-ant-[\w-]+/g, '[key]').slice(0, 300)}`, (e.status ?? 500) >= 500)
  // Not an API error: usually the structured output failed to parse, or a refusal came back.
  const msg = e instanceof Error ? `${e.name}: ${e.message}` : String(e)
  console.error('ask() failed:', msg)
  return new AiError(500, `Unexpected AI error (${msg.replace(/sk-ant-[\w-]+/g, '[key]').slice(0, 200)}).`, true)
}

/**
 * The JSON-schema output format for a zod schema, without the SDK's own
 * parser. The SDK parses the answer the moment it arrives and throws on a
 * cut-off one before anyone can read the stop reason (Clay hit exactly that on
 * the first live plan draft: "failed to parse structured output … unterminated
 * string"). Reading it ourselves in readStructured() turns that into a plain
 * "ran out of room" the player can act on.
 */
function formatFor<S extends z.ZodType>(schema: S): { type: 'json_schema'; schema: Record<string, unknown> } {
  return { type: 'json_schema', schema: betaZodOutputFormat(schema).schema }
}

type Finished = { stop_reason: string | null; content: ReadonlyArray<{ type: string; text?: string }> }

/**
 * Read a structured answer out of a finished message: the stop reason first
 * (a cut-off answer is a budget problem, not a parse problem, and a blind
 * retry with the same budget fails the same way), then the JSON, then the
 * schema. Pure, so it is tested without a key.
 */
export function readStructured<S extends z.ZodType>(res: Finished, schema: S): z.infer<S> {
  if (res.stop_reason === 'refusal') throw new AiError(422, 'The AI declined this request.')
  if (res.stop_reason === 'max_tokens') throw new AiError(502, 'The AI ran out of room before it finished writing. Ask for less at once (fewer modules, a shorter note) and try again.', false)
  const text = res.content
    .filter((b) => b.type === 'text' && typeof b.text === 'string')
    .map((b) => b.text as string)
    .join('')
  if (!text.trim()) throw new AiError(502, 'The AI sent an empty answer. Try again.', true)
  let raw: unknown
  try {
    raw = JSON.parse(text)
  } catch {
    throw new AiError(502, 'The AI answer could not be read. Try again.', true)
  }
  const check = schema.safeParse(raw)
  if (!check.success) throw new AiError(502, 'The AI answer had the wrong shape. Try again.', true)
  return check.data
}

export async function ask<S extends z.ZodType>(opts: {
  system: string
  user: string
  schema: S
  effort: Effort
  maxTokens?: number
  /** Fast mode: ~2.5× output speed at a higher per-token price; for long structured results the player is waiting on. */
  fast?: boolean
}): Promise<z.infer<S>> {
  if (!process.env.ANTHROPIC_API_KEY) throw new AiError(503, 'The AI coach is not set up on the server yet (no API key).')
  const c = getClient()
  let res: Finished
  try {
    // Streamed: the request timeout then covers only the connection, so a long
    // answer (a plan draft can take a minute or two) is never cut off by it.
    const stream = c.beta.messages.stream({
      model: MODEL,
      max_tokens: opts.maxTokens ?? 8000,
      betas: ['server-side-fallback-2026-07-01'],
      fallbacks: 'default',
      system: [{ type: 'text', text: opts.system, cache_control: { type: 'ephemeral' } }],
      messages: [{ role: 'user', content: opts.user }],
      output_config: { effort: opts.effort, format: formatFor(opts.schema) },
      ...(opts.fast ? { speed: 'fast' as const } : {}),
    })
    res = await stream.finalMessage()
  } catch (e) {
    throw mapError(e)
  }
  return readStructured(res, opts.schema)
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
          output_config: { effort: opts.effort, format: formatFor(opts.schema) },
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
    return { data: readStructured(res, opts.schema), searches, fetches }
  }
  throw new AiError(504, 'The check ran out of time before it finished. Try again; a second run is often quicker.', true)
}

/* ---------------- is the key alive? ---------------- */

export type KeyState = 'ok' | 'invalid' | 'unreachable' | 'missing'

/**
 * What an error from a key check means. Pure, so it is tested without a key.
 * A rate limit or a server-side failure says nothing against the key.
 */
export function classifyKeyError(e: unknown): { key: KeyState; detail: string } {
  if (e instanceof Anthropic.AuthenticationError || e instanceof Anthropic.PermissionDeniedError) {
    return { key: 'invalid', detail: 'Anthropic rejected the key: it has expired or been revoked. Make a new key in the Anthropic Console, replace ANTHROPIC_API_KEY in Vercel, and redeploy.' }
  }
  if (e instanceof Anthropic.RateLimitError) return { key: 'ok', detail: 'The key works (Anthropic is rate-limiting right now).' }
  if (e instanceof Anthropic.APIConnectionError) return { key: 'unreachable', detail: 'Could not reach Anthropic to check the key.' }
  if (e instanceof Anthropic.APIError && (e.status ?? 500) >= 500) return { key: 'unreachable', detail: `Anthropic answered ${e.status ?? '5xx'}; the key was not judged.` }
  return { key: 'unreachable', detail: `The check failed (${e instanceof Error ? e.message.replace(/sk-ant-[\w-]+/g, '[key]').slice(0, 120) : 'unknown'}).` }
}

let keyCache: { at: number; result: { key: KeyState; detail: string | null } } | null = null

/**
 * Asks Anthropic whether the configured key still works, with a free call
 * (the Models API bills no tokens). Cached per warm instance: a good answer
 * for ten minutes, a bad one for one, so the health route stays cheap even
 * though every page load asks it. Clay's key carries an expiry (Dec 18 emails),
 * and "ai: true" only ever meant "a key is set".
 */
export async function keyCheck(): Promise<{ key: KeyState; detail: string | null; checkedAt: string }> {
  if (!process.env.ANTHROPIC_API_KEY) return { key: 'missing', detail: 'No ANTHROPIC_API_KEY on the server.', checkedAt: new Date().toISOString() }
  const now = Date.now()
  if (keyCache && now - keyCache.at < (keyCache.result.key === 'ok' ? 10 * 60_000 : 60_000)) return { ...keyCache.result, checkedAt: new Date(keyCache.at).toISOString() }
  let result: { key: KeyState; detail: string | null }
  try {
    await getClient().models.retrieve(MODEL, null, { timeout: 6_000, maxRetries: 0 })
    result = { key: 'ok', detail: null }
  } catch (e) {
    result = classifyKeyError(e)
  }
  keyCache = { at: now, result }
  return { ...result, checkedAt: new Date(now).toISOString() }
}
