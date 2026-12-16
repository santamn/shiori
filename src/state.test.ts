import { test } from 'bun:test'
import assert from 'node:assert/strict'
import { applyOp, type Bookmark, EMPTY_STATE, type State } from './state.ts'

const bm = (tweetId: string, extra: Partial<Bookmark> = {}): Bookmark => ({
  tweetId,
  author: 'tanaka',
  text: '本文',
  savedAt: 0,
  device: 'PC',
  via: 'auto',
  ...extra,
})
const stateOf = (...bookmarks: Bookmark[]): State => ({ ...EMPTY_STATE, bookmarks })

test('manual は先頭に足し、10 件を超えたら一番古い栞を落とす', () => {
  const s = stateOf(...['10', '9', '8', '7', '6', '5', '4', '3', '2', '1'].map(id => bm(id)))
  const next = applyOp(s, { kind: 'manual', mark: bm('11'), at: 5, device: 'スマホ' })
  assert.equal(next.bookmarks.length, 10)
  assert.deepEqual(next.bookmarks[0], {
    tweetId: '11',
    author: 'tanaka',
    text: '本文',
    savedAt: 5,
    device: 'スマホ',
    via: 'manual',
  })
  assert.equal(next.bookmarks.at(-1)?.tweetId, '2')
})
test('pick は最新と違う栞を先頭に足す', () => {
  const next = applyOp(stateOf(bm('200'), bm('100')), { kind: 'pick', mark: bm('100'), at: 5, device: 'スマホ' })
  assert.deepEqual(
    next.bookmarks.map(b => [b.tweetId, b.via]),
    [
      ['100', 'pick'],
      ['200', 'auto'],
      ['100', 'auto'],
    ],
  )
})
test('pick は最新と同じ投稿なら受け取った状態をそのまま返す', () => {
  const s = stateOf(bm('200'))
  assert.equal(applyOp(s, { kind: 'pick', mark: bm('200'), at: 5, device: 'PC' }), s)
})
