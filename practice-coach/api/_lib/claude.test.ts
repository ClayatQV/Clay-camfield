import { describe, expect, it } from 'vitest'
import { z } from 'zod'
import { AiError, readStructured } from './claude'

// The first live plan draft failed with "failed to parse structured output … unterminated
// string": the answer hit max_tokens and the SDK's parser threw before the stop reason was
// read. readStructured() looks at the stop reason first and never asks for a blind retry
// of a budget problem.

const S = z.object({ title: z.string(), n: z.number() })
type Block = { type: string; text?: string }
const msg = (stop: string | null, text: string | null, extra: Block[] = []) => ({ stop_reason: stop, content: [...extra, ...(text === null ? [] : [{ type: 'text', text }])] })
const fails = (res: ReturnType<typeof msg>): AiError => {
  try {
    readStructured(res, S)
  } catch (e) {
    return e as AiError
  }
  throw new Error('expected readStructured to throw')
}

describe('readStructured', () => {
  it('reads a whole answer and ignores thinking blocks', () => {
    expect(readStructured(msg('end_turn', '{"title":"Diminished: the sound","n":1}', [{ type: 'thinking' }]), S)).toEqual({ title: 'Diminished: the sound', n: 1 })
  })
  it('a cut-off answer says it ran out of room and is not retried blindly', () => {
    const e = fails(msg('max_tokens', '{"title":"Dimin'))
    expect(e).toBeInstanceOf(AiError)
    expect(e.status).toBe(502)
    expect(e.retryable).toBe(false)
    expect(e.message).toMatch(/ran out of room/)
    expect(e.message).toMatch(/fewer modules/)
  })
  it('a refusal is a 422', () => {
    expect(fails(msg('refusal', null)).status).toBe(422)
  })
  it('unreadable JSON after a normal stop is retryable', () => {
    const e = fails(msg('end_turn', '{"title": "x", "n": '))
    expect(e.retryable).toBe(true)
    expect(e.message).toMatch(/could not be read/)
  })
  it('the wrong shape is retryable', () => {
    const e = fails(msg('end_turn', '{"title": 3}'))
    expect(e.retryable).toBe(true)
    expect(e.message).toMatch(/wrong shape/)
  })
  it('an empty answer is retryable', () => {
    expect(fails(msg('end_turn', '   ')).retryable).toBe(true)
  })
})
