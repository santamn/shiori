import { test } from 'bun:test'
import assert from 'node:assert/strict'
import { applyOp, type Bookmark, EMPTY_STATE, enqueue, type Op, type State } from './state.ts'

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

const auto = (id: string, extra: object = {}): Op => ({
  kind: 'auto',
  mark: bm(id),
  at: 9,
  device: 'PC',
  round: 0,
  continueRow: true,
  ...extra,
})

test('auto は最新の栞より古い位置へだけ動かす', () => {
  const s = stateOf(bm('200'))
  assert.deepEqual(
    applyOp(s, auto('100')).bookmarks.map(b => [b.tweetId, b.via]),
    [['100', 'auto']],
  )
  assert.equal(applyOp(s, auto('300')), s)
  assert.equal(applyOp(s, auto('200')), s)
})
test('auto は栞がなければ何もしない', () => {
  assert.equal(applyOp(EMPTY_STATE, auto('100')), EMPTY_STATE)
})
test('auto は周番号が違えば何もしない', () => {
  const s = { ...stateOf(bm('200')), round: 2 }
  assert.equal(applyOp(s, auto('100', { round: 1 })), s)
})
test('auto は区切りが変わったら新しい行を足す', () => {
  const next = applyOp(stateOf(bm('200')), auto('100', { continueRow: false }))
  assert.deepEqual(
    next.bookmarks.map(b => b.tweetId),
    ['100', '200'],
  )
})
test('auto は最新の栞が別の端末のものなら新しい行を足す', () => {
  const next = applyOp(stateOf(bm('200', { device: 'スマホ' })), auto('100'))
  assert.deepEqual(
    next.bookmarks.map(b => b.tweetId),
    ['100', '200'],
  )
})
test('auto は桁数の違う ID を数として比べる', () => {
  const next = applyOp(stateOf(bm('1000000000000000000')), auto('999999999999999999'))
  assert.equal(next.bookmarks[0]?.tweetId, '999999999999999999')
})
test('enqueue は続いた auto を 1 つにまとめ、最初の continueRow を残す', () => {
  assert.deepEqual(enqueue([auto('100', { continueRow: false })], auto('90')), [auto('90', { continueRow: false })])
})
test('enqueue は auto 以外を末尾に足す', () => {
  const m: Op = { kind: 'manual', mark: bm('300'), at: 1, device: 'PC' }
  assert.deepEqual(enqueue([auto('100')], m), [auto('100'), m])
})
