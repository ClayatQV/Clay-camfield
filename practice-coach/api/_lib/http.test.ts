import { afterEach, describe, expect, it } from 'vitest'
import { checkPasscode, passcodeOf } from './http.js'

const req = (headers: Record<string, string>) => new Request('https://x.test/api/modules', { method: 'POST', headers })

describe('passcodeOf', () => {
  it('reads the app header first', () => {
    expect(passcodeOf(req({ 'x-passcode': 'abc', authorization: 'Bearer zzz' }))).toBe('abc')
  })
  it('falls back to a bearer token', () => {
    expect(passcodeOf(req({ authorization: 'Bearer abc' }))).toBe('abc')
    expect(passcodeOf(req({ Authorization: 'bearer  abc ' }))).toBe('abc')
  })
  it('ignores other authorization schemes and empty headers', () => {
    expect(passcodeOf(req({ authorization: 'Basic abc' }))).toBe('')
    expect(passcodeOf(req({}))).toBe('')
  })
})

describe('checkPasscode', () => {
  const prev = process.env.APP_PASSCODE
  afterEach(() => {
    if (prev === undefined) delete process.env.APP_PASSCODE
    else process.env.APP_PASSCODE = prev
  })
  it('accepts either header with the right code and rejects the rest', async () => {
    process.env.APP_PASSCODE = 'open-sesame'
    expect(checkPasscode(req({ 'x-passcode': 'open-sesame' }))).toBeNull()
    expect(checkPasscode(req({ authorization: 'Bearer open-sesame' }))).toBeNull()
    expect(checkPasscode(req({ authorization: 'Bearer nope' }))?.status).toBe(401)
    expect(checkPasscode(req({}))?.status).toBe(401)
  })
  it('says the coach is off when the server has no passcode', () => {
    delete process.env.APP_PASSCODE
    expect(checkPasscode(req({ 'x-passcode': 'x' }))?.status).toBe(503)
  })
})
