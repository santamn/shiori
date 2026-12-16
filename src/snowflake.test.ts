import { test } from 'bun:test'
import assert from 'node:assert/strict'
import { idAt, isOlder, tweetTime } from './snowflake.ts'

test('ツイート ID から投稿日時を求める', () => {
  assert.equal(tweetTime('1867000000000000000'), 1733962461839)
})
test('日時からその時刻の最小のツイート ID を求め、元の日時に戻せる', () => {
  assert.equal(idAt(1796857920000), '2130802671743926272')
  assert.equal(tweetTime(idAt(1796857920000)), 1796857920000)
})
test('ID は桁数が違っても数として比べる', () => {
  assert.equal(isOlder('999999999999999999', '1000000000000000000'), true)
  assert.equal(isOlder('1867000000000000000', '1867000000000000000'), false)
})
