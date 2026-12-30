// 「フォロー中」は知らない人への返信だけを隠すが、検索では返信先を条件にできないので、スレッド以外の返信をすべて除く
export const SEARCH_PREFIX = 'filter:follows (-filter:replies OR filter:self_threads) include:retweets max_id:'

export const searchUrl = (tweetId: string): string => {
  const url = new URL('https://x.com/search')
  url.searchParams.set('q', SEARCH_PREFIX + tweetId)
  url.searchParams.set('f', 'live')
  return url.href
}

export const searchedId = (href: string): string | undefined => {
  const url = new URL(href)
  const q = url.searchParams.get('q')
  if (url.pathname !== '/search' || !q?.startsWith(SEARCH_PREFIX)) return undefined
  const id = q.slice(SEARCH_PREFIX.length)
  return /^\d+$/.test(id) ? id : undefined
}
