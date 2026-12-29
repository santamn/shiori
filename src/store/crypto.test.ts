import { spyOn, test } from 'bun:test'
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
test('以前のバージョンが Gist に書いた中身を復号できる', async () => {
  const payload = 'CKQiJg44QmQuFF7J.qxShVDe1aVKHE6brfVJIdrEUyoNLdNZ7XyhUKhBa2L12uDoeKTBz-tVSx-0w9uSeASIdJ1lC'
  assert.deepEqual(await decryptState(payload, 'yuqTD0k0YaqxYEp9PsW_WimvtvmA7QCA0TjxCXqaN9c'), EMPTY_STATE)
})
// ページの外側で動くときの Uint8Array はページのもので、渡したオブジェクトを読めずに例外になる
test('Base64 の変換にオプションのオブジェクトを渡さない', async () => {
  const toBase64 = spyOn(Uint8Array.prototype, 'toBase64')
  const fromBase64 = spyOn(Uint8Array, 'fromBase64')
  try {
    await decryptState(await encryptState(EMPTY_STATE, newKey()), key)
    assert.ok(toBase64.mock.calls.length > 0 && fromBase64.mock.calls.length > 0)
    assert.ok(toBase64.mock.calls.every(args => args.length === 0))
    assert.ok(fromBase64.mock.calls.every(args => args.length === 1))
  } finally {
    toBase64.mockRestore()
    fromBase64.mockRestore()
  }
})
