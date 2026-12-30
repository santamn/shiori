import { jest, test } from 'bun:test'
import assert from 'node:assert/strict'
import { applyOp, EMPTY_STATE, type Op, type State } from '../state.ts'
import { decryptState, encryptState, newKey } from './crypto.ts'
import { commit, settle } from './index.ts'

type Request = { method: string; data?: string; onload: (res: { status: number; responseText: string }) => void }

const key = newKey()
const mark = (tweetId: string) => ({ tweetId, author: 'a', text: 't' })
const auto = (id: string, continueRow: boolean): Op => ({
  kind: 'auto',
  mark: mark(id),
  at: 1,
  device: 'PC',
  round: 0,
  continueRow,
})
const START = applyOp(EMPTY_STATE, { kind: 'manual', mark: mark('300'), at: 0, device: 'PC' })
const ids = (state: State | undefined) => state?.bookmarks.map(b => b.tweetId)

const fakeBrowser = async (responding: Promise<void>) => {
  const values = new Map<string, unknown>([
    ['config', { gistId: 'a', key, token: 't', device: 'PC' }],
    ['cache', START],
  ])
  const writing = Promise.withResolvers<void>()
  const requests: string[] = []
  let content = await encryptState(START, key)
  Object.assign(globalThis, {
    GM_getValue: (name: string, fallback: unknown) => structuredClone(values.get(name) ?? fallback),
    GM_setValue: (name: string, value: unknown) => values.set(name, structuredClone(value)),
    GM_xmlhttpRequest: async (req: Request) => {
      requests.push(req.method)
      if (req.method === 'PATCH') {
        writing.resolve()
        await responding
        content = JSON.parse(req.data ?? '').files['shiori.enc'].content
      }
      req.onload({ status: 200, responseText: JSON.stringify({ files: { 'shiori.enc': { content } } }) })
    },
  })
  return { values, requests, writing: writing.promise, gist: () => decryptState(content, key) }
}

test('Gist に書き込んでいる最中に読み進めた位置も保存する', async () => {
  const response = Promise.withResolvers<void>()
  const browser = await fakeBrowser(response.promise)
  const first = commit(auto('200', false))
  await browser.writing
  const second = commit(auto('100', true))
  response.resolve()
  await Promise.all([first, second])
  assert.deepEqual(ids(await browser.gist()), ['100', '300'])
  assert.deepEqual(browser.values.get('pending'), [])
})
test('soon の保存は端末内にすぐ残し、続けて来ても 3 秒後に 1 回だけ Gist と同期する', async () => {
  const browser = await fakeBrowser(Promise.resolve())
  jest.useFakeTimers()
  try {
    void commit(auto('200', false), 'soon')
    jest.advanceTimersByTime(2000)
    void commit(auto('100', true), 'soon')
    assert.deepEqual(browser.values.get('pending'), [auto('100', false)])
    assert.deepEqual(browser.requests, [])
    jest.advanceTimersByTime(1000)
    assert.deepEqual(browser.requests, ['GET'])
    jest.advanceTimersByTime(3000)
    assert.deepEqual(browser.requests.filter(method => method === 'GET').length, 1)
  } finally {
    jest.useRealTimers()
  }
})
test('settle は書き込みが終わるまで待つ', async () => {
  const response = Promise.withResolvers<void>()
  const browser = await fakeBrowser(response.promise)
  const events: string[] = []
  void commit(auto('200', false)).then(() => events.push('保存'))
  await browser.writing
  const settled = settle().then(() => events.push('移動'))
  response.resolve()
  await settled
  assert.deepEqual(events, ['保存', '移動'])
})
test('settle は 3 秒後の同期を取り消し、位置は端末内に残す', async () => {
  const browser = await fakeBrowser(Promise.resolve())
  jest.useFakeTimers()
  try {
    void commit(auto('200', false), 'soon')
    void settle()
    jest.advanceTimersByTime(3000)
    assert.deepEqual(browser.requests, [])
    assert.deepEqual(browser.values.get('pending'), [auto('200', false)])
    void commit(auto('100', true), 'soon')
    jest.advanceTimersByTime(3000)
    assert.deepEqual(browser.requests, ['GET'])
  } finally {
    jest.useRealTimers()
  }
})
