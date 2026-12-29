import { tweetTime } from '../snowflake.ts'
import type { Bookmark } from '../state.ts'
import { monthDayTime, savedAgo } from './format.ts'
import { h } from './h.ts'

export const bookmarkBody = (bookmark: Bookmark, now: number): HTMLElement =>
  h(
    'span',
    { className: 'shiori-row-body' },
    h(
      'span',
      {},
      h('b', {}, `@${bookmark.author}`),
      h('span', { className: 'shiori-sub' }, ` · ${monthDayTime(tweetTime(bookmark.tweetId))}`),
    ),
    h('span', {}, bookmark.text),
    h('span', { className: 'shiori-sub shiori-small' }, `${bookmark.device} · ${savedAgo(bookmark.savedAt, now)}`),
  )

export const bookmarkRow = (bookmark: Bookmark, now: number, onClick: () => void): HTMLButtonElement =>
  h(
    'button',
    { className: 'shiori-row', onclick: onClick },
    bookmarkBody(bookmark, now),
    h('span', { className: 'shiori-sub shiori-chevron', ariaHidden: 'true' }, '›'),
  )
