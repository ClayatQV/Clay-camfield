import Anthropic from '@anthropic-ai/sdk'
import { describe, expect, it } from 'vitest'
import { classifyKeyError } from './claude'

// The health route checks the key for real (Clay's key carries an expiry). Only an
// authentication or permission error condemns the key; the rest is weather.
const h = new Headers()
describe('classifyKeyError', () => {
  it('an expired or revoked key is invalid, with what to do about it', () => {
    const r = classifyKeyError(new Anthropic.AuthenticationError(401, { type: 'error', error: { type: 'authentication_error', message: 'invalid x-api-key' } }, 'invalid x-api-key', h))
    expect(r.key).toBe('invalid')
    expect(r.detail).toMatch(/Anthropic Console/)
    expect(r.detail).toMatch(/Vercel/)
  })
  it('a rate limit means the key works', () => {
    expect(classifyKeyError(new Anthropic.RateLimitError(429, {}, 'slow down', h)).key).toBe('ok')
  })
  it('a connection failure or a server error judges nothing', () => {
    expect(classifyKeyError(new Anthropic.APIConnectionError({ message: 'offline' })).key).toBe('unreachable')
    expect(classifyKeyError(new Anthropic.InternalServerError(500, {}, 'oops', h)).key).toBe('unreachable')
  })
})
