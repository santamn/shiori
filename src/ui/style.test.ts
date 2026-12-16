import { test } from 'bun:test'
import assert from 'node:assert/strict'
import { palette } from './style.ts'

test('X の背景色に合わせて文字と線の色を選ぶ', () => {
  assert.deepEqual(palette('rgb(0, 0, 0)', 'rgb(29, 155, 240)'), {
    '--shiori-bg': 'rgb(0, 0, 0)',
    '--shiori-text': '#e7e9ea',
    '--shiori-sub': '#71767b',
    '--shiori-line': '#2f3336',
    '--shiori-accent': 'rgb(29, 155, 240)',
  })
  assert.equal(palette('rgb(21, 32, 43)', 'rgb(29, 155, 240)')['--shiori-text'], '#e7e9ea')
  assert.deepEqual(palette('rgb(255, 255, 255)', 'rgb(249, 24, 128)'), {
    '--shiori-bg': 'rgb(255, 255, 255)',
    '--shiori-text': '#0f1419',
    '--shiori-sub': '#536471',
    '--shiori-line': '#eff3f4',
    '--shiori-accent': 'rgb(249, 24, 128)',
  })
})
test('アクセント色が読めなければ X の既定の青にする', () => {
  assert.equal(palette('rgb(0, 0, 0)', 'rgba(0, 0, 0, 0)')['--shiori-accent'], '#1d9bf0')
  assert.equal(palette('rgb(0, 0, 0)', '')['--shiori-accent'], '#1d9bf0')
})
