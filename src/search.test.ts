import { test } from 'bun:test'
import assert from 'node:assert/strict'
import { searchedId, searchUrl } from './search.ts'

const url =
  'https://x.com/search?q=filter%3Afollows+%28-filter%3Areplies+OR+filter%3Aself_threads%29+include%3Aretweets+max_id%3A1867000000000000000&f=live'
test('栞の ID から「最新」タブの検索 URL を作る', () => {
  assert.equal(searchUrl('1867000000000000000'), url)
})
test('スクリプトが開いた検索結果から栞の ID を読む', () => {
  assert.equal(searchedId(url), '1867000000000000000')
  assert.equal(
    searchedId(
      'https://x.com/search?q=filter%3Afollows+%28-filter%3Areplies+OR+filter%3Aself_threads%29+include%3Aretweets+max_id%3A123&src=typed_query',
    ),
    '123',
  )
})
test('ほかの検索、ホーム、数字でない ID では undefined', () => {
  assert.equal(searchedId('https://x.com/search?q=cats&f=live'), undefined)
  assert.equal(searchedId('https://x.com/home'), undefined)
  assert.equal(
    searchedId(
      'https://x.com/search?q=filter%3Afollows+%28-filter%3Areplies+OR+filter%3Aself_threads%29+include%3Aretweets+max_id%3Aabc',
    ),
    undefined,
  )
})
