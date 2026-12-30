import { tweetTime } from '../snowflake.ts'
import type { Bookmark } from '../state.ts'
import type { SetupFailure } from '../store/index.ts'
import { failureMessage, monthDayTime, parseDateTimeInput } from './format.ts'
import { h } from './h.ts'
import { bookmarkRow } from './row.ts'

const boundaryForm = (
  boundaryId: string | undefined,
  onBoundary: (ms: number | undefined) => void,
): HTMLFormElement => {
  const input = h('input', { type: 'datetime-local', className: 'shiori-input', ariaLabel: '新着の範囲' })
  if (boundaryId !== undefined) {
    const at = new Date(tweetTime(boundaryId))
    at.setSeconds(0, 0)
    input.valueAsNumber = at.getTime() - at.getTimezoneOffset() * 60_000
  }
  const submit = h('button', { className: 'shiori-primary' }, '決定')
  const showSubmit = (): void => {
    submit.hidden = input.value === ''
  }
  showSubmit()
  return h(
    'form',
    {
      className: 'shiori-range-form',
      oninput: showSubmit,
      onsubmit: event => {
        event.preventDefault()
        onBoundary(parseDateTimeInput(input.value))
      },
    },
    input,
    h('button', { type: 'button', className: 'shiori-outline', onclick: () => onBoundary(undefined) }, '戻る'),
    submit,
  )
}

export const historyView = (props: {
  readonly bookmarks: readonly Bookmark[]
  readonly now: number
  readonly onPick: (bookmark: Bookmark) => void
  readonly failure?: SetupFailure
  readonly onLatest: () => void
  readonly boundaryId?: string
  readonly editingBoundary: boolean
  readonly onEditBoundary: () => void
  readonly onBoundary: (ms: number | undefined) => void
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
      ...(props.editingBoundary
        ? [boundaryForm(props.boundaryId, props.onBoundary)]
        : [
            h('button', { className: 'shiori-latest', onclick: props.onLatest }, '↑ 最新に戻る'),
            h(
              'button',
              { className: 'shiori-range', onclick: props.onEditBoundary },
              props.boundaryId === undefined
                ? '新着の範囲：未設定 ›'
                : `新着は ${monthDayTime(tweetTime(props.boundaryId))} まで ›`,
            ),
            h('button', { className: 'shiori-gear', ariaLabel: '設定', onclick: props.onSettings }, '⚙\uFE0E'),
          ]),
    ),
  )
