import { test } from 'bun:test'
import assert from 'node:assert/strict'
import { EMPTY_STATE } from '../state.ts'
import { decryptState, encryptState, newKey } from './crypto.ts'

const key = newKey()
test('暗号化して復号すると元の状態に戻る', async () => {
  const state = { ...EMPTY_STATE, round: 3, boundaryId: '1866500000000000000' }
  const payload = await encryptState(state, key)
  assert.match(payload, /^[A-Za-z0-9_-]{16}\.[A-Za-z0-9_-]+$/)
  assert.deepEqual(await decryptState(payload, key), state)
})
test('同じ状態でも暗号化するたびに IV が変わる', async () => {
  assert.notEqual(await encryptState(EMPTY_STATE, key), await encryptState(EMPTY_STATE, key))
})
test('鍵が違うか中身が壊れていれば undefined', async () => {
  const payload = await encryptState(EMPTY_STATE, key)
  assert.equal(await decryptState(payload, newKey()), undefined)
  assert.equal(await decryptState('abc', key), undefined)
})
test('鍵は設定コードに入れる 43 文字の base64url', () => {
  assert.match(newKey(), /^[A-Za-z0-9_-]{43}$/)
})
