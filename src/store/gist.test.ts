import { test } from 'bun:test'
import assert from 'node:assert/strict'
import type { HttpRequest, Send } from '../platform.ts'
import { createGist, readGist, writeGist } from './gist.ts'

const calls: HttpRequest[] = []
const reply =
  (status: number, body: unknown): Send =>
  async req => {
    calls.push(req)
    return { status, text: JSON.stringify(body) }
  }
const lastCall = (): HttpRequest => {
  const req = calls.at(-1)
  assert.ok(req)
  return req
}

test('createGist は secret gist を作って ID を返す', async () => {
  assert.deepEqual(await createGist(reply(201, { id: 'g1' }), 'github_pat_x', 'payload'), { ok: true, value: 'g1' })
  const req = lastCall()
  assert.equal(req.method, 'POST')
  assert.equal(req.url, 'https://api.github.com/gists')
  assert.equal(req.headers.Authorization, 'Bearer github_pat_x')
  assert.deepEqual(JSON.parse(req.body ?? ''), {
    description: '栞',
    public: false,
    files: { 'shiori.enc': { content: 'payload' } },
  })
})
test('readGist は API の応答からファイルの中身を返す', async () => {
  const res = await readGist(reply(200, { files: { 'shiori.enc': { content: 'payload' } } }), 'github_pat_x', 'g1')
  assert.deepEqual(res, { ok: true, value: 'payload' })
  assert.equal(lastCall().url, 'https://api.github.com/gists/g1')
})
test('writeGist はファイルを PATCH で書き換える', async () => {
  assert.deepEqual(await writeGist(reply(200, {}), 'github_pat_x', 'g1', 'next'), { ok: true, value: undefined })
  assert.equal(lastCall().method, 'PATCH')
  assert.deepEqual(JSON.parse(lastCall().body ?? ''), { files: { 'shiori.enc': { content: 'next' } } })
})
test('失敗を状態コードで分ける', async () => {
  assert.deepEqual(await readGist(reply(401, {}), 't', 'g1'), { ok: false, reason: 'token' })
  assert.deepEqual(await readGist(reply(404, {}), 't', 'g1'), { ok: false, reason: 'notFound' })
  assert.deepEqual(await readGist(reply(0, ''), 't', 'g1'), { ok: false, reason: 'network' })
  assert.deepEqual(await writeGist(reply(500, {}), 't', 'g1', 'x'), { ok: false, reason: 'http', status: 500 })
  assert.deepEqual(await readGist(reply(200, { files: {} }), 't', 'g1'), { ok: false, reason: 'notFound' })
})
