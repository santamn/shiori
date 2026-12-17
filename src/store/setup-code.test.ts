import { test } from 'bun:test'
import assert from 'node:assert/strict'
import { formatSetupCode, parseSetupCode } from './setup-code.ts'

const key = 'B'.repeat(43)
const secrets = { gistId: 'a1b2c3d4e5f6', key, token: 'github_pat_11ABCD_xyz' }
test('設定コードを組み立てて分解すると元に戻る', () => {
  assert.equal(formatSetupCode(secrets), `a1b2c3d4e5f6.${key}:github_pat_11ABCD_xyz`)
  assert.deepEqual(parseSetupCode(formatSetupCode(secrets)), secrets)
})
test('前後や途中の空白と改行は無視する', () => {
  assert.deepEqual(parseSetupCode(`  ${formatSetupCode(secrets).replace(':', ':\n')}\n`), secrets)
})
test('形が違えば undefined', () => {
  assert.equal(parseSetupCode(`a1b2c3d4e5f6.${key}`), undefined)
  assert.equal(parseSetupCode(`a1b2c3d4e5f6.${key}:ghp_abc`), undefined)
  assert.equal(parseSetupCode('a1b2c3d4e5f6.short:github_pat_x'), undefined)
})
