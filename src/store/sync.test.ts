import { test } from 'bun:test'
import assert from 'node:assert/strict'
import type { Send } from '../platform.ts'
import { applyOp, EMPTY_STATE, type Op, type State } from '../state.ts'
import { decryptState, encryptState, newKey } from './crypto.ts'
import type { Config } from './setup-code.ts'
import { syncOnce } from './sync.ts'

const key = newKey()
const config: Config = { gistId: 'g1', key, token: 'github_pat_x', device: 'PC' }
const manual = (id: string): Op => ({
  kind: 'manual',
  mark: { tweetId: id, author: 'a', text: 't' },
  at: 1,
  device: 'PC',
})
const fakeGist = async (initial: State, onPatch = () => {}) => {
  let content = await encryptState(initial, key)
  let patches = 0
  const send: Send = async req => {
    if (req.method === 'GET') return { status: 200, text: JSON.stringify({ files: { 'shiori.enc': { content } } }) }
    patches++
    onPatch()
    content = JSON.parse(req.body ?? '').files['shiori.enc'].content
    return { status: 200, text: '{}' }
  }
  return { send, state: () => decryptState(content, key), patches: () => patches }
}
const memory = (ops: readonly Op[]) => {
  let pending = ops
  let cache: State | undefined
  return {
    loadPending: () => pending,
    savePending: (o: readonly Op[]) => {
      pending = o
    },
    saveCache: (s: State) => {
      cache = s
    },
    pending: () => pending,
    cache: () => cache,
  }
}

test('pending の op を Gist の状態に当てて書き込み、pending を空にする', async () => {
  const gist = await fakeGist(applyOp(EMPTY_STATE, manual('100')))
  const mem = memory([manual('200')])
  assert.deepEqual(await syncOnce({ send: gist.send, config, ...mem }), { ok: true, wrote: true })
  assert.deepEqual(
    (await gist.state())?.bookmarks.map(b => b.tweetId),
    ['200', '100'],
  )
  assert.deepEqual(mem.pending(), [])
  assert.deepEqual(
    mem.cache()?.bookmarks.map(b => b.tweetId),
    ['200', '100'],
  )
})
test('状態が変わらなければ書き込まない', async () => {
  const gist = await fakeGist(applyOp(EMPTY_STATE, manual('100')))
  const mem = memory([{ kind: 'pick', mark: { tweetId: '100', author: 'a', text: 't' }, at: 2, device: 'PC' }])
  assert.deepEqual(await syncOnce({ send: gist.send, config, ...mem }), { ok: true, wrote: false })
  assert.equal(gist.patches(), 0)
  assert.deepEqual(mem.pending(), [])
})
test('書き込みの最中に足された op は残す', async () => {
  const mem = memory([manual('200')])
  const gist = await fakeGist(EMPTY_STATE, () => mem.savePending([...mem.pending(), manual('300')]))
  await syncOnce({ send: gist.send, config, ...mem })
  assert.deepEqual(mem.pending(), [manual('300')])
})
test('401 なら token の失敗を返し、pending を残す', async () => {
  const mem = memory([manual('200')])
  const send: Send = async () => ({ status: 401, text: '{}' })
  assert.deepEqual(await syncOnce({ send, config, ...mem }), { ok: false, reason: 'token' })
  assert.deepEqual(mem.pending(), [manual('200')])
  assert.equal(mem.cache(), undefined)
})
test('鍵が違えば decrypt の失敗を返し、書き込まない', async () => {
  const gist = await fakeGist(EMPTY_STATE)
  const mem = memory([manual('200')])
  const other = { ...config, key: newKey() }
  assert.deepEqual(await syncOnce({ send: gist.send, config: other, ...mem }), { ok: false, reason: 'decrypt' })
  assert.equal(gist.patches(), 0)
})
