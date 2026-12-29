import type { Bookmark } from '../state.ts'
import type { SetupFailure } from '../store/index.ts'
import { failureMessage } from './format.ts'
import { h } from './h.ts'
import { bookmarkRow } from './row.ts'

export const historyView = (props: {
  readonly bookmarks: readonly Bookmark[]
  readonly now: number
  readonly onPick: (bookmark: Bookmark) => void
  readonly failure?: SetupFailure
  readonly onLatest: () => void
  readonly onSettings: () => void
}): HTMLElement =>
  h(
    'div',
    { className: 'shiori-history' },
    h('div', { className: 'shiori-heading' }, '栞から読む'),
    ...(props.failure ? [h('div', { className: 'shiori-error', role: 'alert' }, failureMessage(props.failure))] : []),
    h(
      'div',
      { className: 'shiori-list' },
      ...props.bookmarks.map(bookmark => bookmarkRow(bookmark, props.now, () => props.onPick(bookmark))),
    ),
    h(
      'div',
      { className: 'shiori-foot' },
      h('button', { className: 'shiori-latest', onclick: props.onLatest }, '↑ 最新に戻る'),
      h('button', { className: 'shiori-gear', ariaLabel: '設定', onclick: props.onSettings }, '⚙\uFE0E'),
    ),
  )
