import { test } from 'bun:test'
import assert from 'node:assert/strict'
import { markOf, type PostView, targetPost } from './post.ts'

const p = (id: string, top: number, bottom: number, extra: Partial<PostView> = {}): PostView => ({
  id,
  author: 'tanaka',
  text: '本文',
  repost: false,
  ad: false,
  top,
  bottom,
  ...extra,
})

test('上端にかかっている投稿を選ぶ', () => {
  assert.equal(targetPost([p('300', -50, 10), p('200', 10, 120)], 0)?.id, '300')
})
test('上端より上に抜けた投稿は選ばない', () => {
  assert.equal(targetPost([p('300', -100, -1), p('200', -1, 100)], 0)?.id, '200')
})
test('ヘッダーの下端を上端として扱う', () => {
  assert.equal(targetPost([p('300', 0, 50), p('200', 50, 150)], 53)?.id, '200')
})
test('リポストと広告を飛ばし、その下の最初の投稿を選ぶ', () => {
  const posts = [p('300', 0, 100, { repost: true }), p('', 100, 200, { ad: true }), p('100', 200, 300)]
  assert.equal(targetPost(posts, 0)?.id, '100')
})
test('会話の元の投稿がリプライより古ければリプライを選ぶ', () => {
  assert.equal(targetPost([p('100', 0, 100), p('300', 100, 200), p('200', 200, 300)], 0)?.id, '300')
})
test('DOM の順ではなく位置の順で選ぶ', () => {
  assert.equal(targetPost([p('200', 100, 200), p('300', 0, 100)], 0)?.id, '300')
})
test('候補がなければ undefined', () => {
  assert.equal(targetPost([], 0), undefined)
  assert.equal(targetPost([p('300', 0, 100, { repost: true })], 0), undefined)
})
test('markOf は改行をまとめ、絵文字を割らずに 40 文字で切る', () => {
  assert.equal(markOf(p('1', 0, 1, { text: '😀'.repeat(41) })).text, '😀'.repeat(40))
  assert.deepEqual(markOf(p('1', 0, 1, { text: ' 朝から\n\n雪が  積もった ' })), {
    tweetId: '1',
    author: 'tanaka',
    text: '朝から 雪が 積もった',
  })
})
