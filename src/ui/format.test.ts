import { test } from 'bun:test'
import assert from 'node:assert/strict'
import { monthDayTime, parseDateTimeInput, savedAgo } from './format.ts'

const now = Date.parse('2026-12-15T12:00:00+09:00')
test('投稿日時を M/D HH:MM で表す', () => {
  assert.equal(monthDayTime(1733962461839), '12/12 09:14')
})
test('保存してからの時間を表す', () => {
  assert.equal(savedAgo(now - 30_000, now), 'たった今')
  assert.equal(savedAgo(now - 3 * 60_000, now), '3 分前')
  assert.equal(savedAgo(Date.parse('2026-12-15T08:05:00+09:00'), now), '今日 08:05')
  assert.equal(savedAgo(Date.parse('2026-12-14T21:10:00+09:00'), now), '昨日 21:10')
  assert.equal(savedAgo(Date.parse('2026-12-12T23:41:00+09:00'), now), '12/12 23:41')
})
test('datetime-local の値を端末の時刻で読み、空や不正なら undefined', () => {
  assert.equal(parseDateTimeInput('2026-12-10T08:12'), 1796857920000)
  assert.equal(parseDateTimeInput(''), undefined)
  assert.equal(parseDateTimeInput('abc'), undefined)
})
