import type { Bookmark } from '../state.ts'
import { h } from './h.ts'
import { bookmarkRow } from './row.ts'

export const historyView = (props: {
  readonly bookmarks: readonly Bookmark[]
  readonly now: number
  readonly onPick: (bookmark: Bookmark) => void
}): HTMLElement =>
  h(
    'div',
    { className: 'shiori-history' },
    h('div', { className: 'shiori-heading' }, '栞から読む'),
    h(
      'div',
      { className: 'shiori-list' },
      ...props.bookmarks.map(bookmark => bookmarkRow(bookmark, props.now, () => props.onPick(bookmark))),
    ),
  )
