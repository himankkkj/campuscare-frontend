import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest'
import { api } from './api'
import { supabase } from './supabase'

vi.mock('./supabase', () => ({ supabase: { auth: { getSession: vi.fn() } } }))

const reply = (status, body) =>
  Promise.resolve({ ok: status < 400, status, json: () => (body === undefined ? Promise.reject(new Error('no body')) : Promise.resolve(body)) })

describe('api', () => {
  beforeEach(() => {
    globalThis.fetch = vi.fn()
    supabase.auth.getSession.mockResolvedValue({ data: { session: { access_token: 'token-123' } } })
  })
  afterEach(() => vi.restoreAllMocks())

  test('calls /api with the login token and returns the JSON body', async () => {
    fetch.mockReturnValue(reply(200, { ok: 1 }))
    await expect(api('/issues')).resolves.toEqual({ ok: 1 })
    const [url, init] = fetch.mock.calls[0]
    expect(url).toBe('/api/issues')
    expect(init.headers).toMatchObject({ Authorization: 'Bearer token-123', 'Content-Type': 'application/json' })
  })

  test('sends no Authorization header when signed out', async () => {
    supabase.auth.getSession.mockResolvedValue({ data: { session: null } })
    fetch.mockReturnValue(reply(200, []))
    await api('/lookups/categories')
    expect(fetch.mock.calls[0][1].headers).not.toHaveProperty('Authorization')
  })

  test('passes method and body through', async () => {
    fetch.mockReturnValue(reply(201, { id: 1 }))
    await api('/issues', { method: 'POST', body: '{"a":1}' })
    expect(fetch.mock.calls[0][1]).toMatchObject({ method: 'POST', body: '{"a":1}' })
  })

  test("an error response throws the server's message and status", async () => {
    fetch.mockReturnValue(reply(429, { error: 'Daily limit reached' }))
    await expect(api('/issues', { method: 'POST' })).rejects.toMatchObject({ message: 'Daily limit reached', status: 429 })
  })

  test('an error without a JSON body still throws something readable', async () => {
    fetch.mockReturnValue(reply(502, undefined))
    await expect(api('/health')).rejects.toMatchObject({ message: 'Request failed (502)', status: 502 })
  })
})
