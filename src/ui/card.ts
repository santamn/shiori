import { isJumping, pickBookmark, resume } from '../reading/jump.ts'
import { config, subscribe, view } from '../store/index.ts'
import { findPost, type Place, timelineList } from '../x.ts'
import { h } from './h.ts'
import { bookmarkBody, bookmarkRow } from './row.ts'

const card = h('div', { className: 'shiori-card' })
let expanded = false
let stopLive = (): void => {}

const render = (): void => {
  const [latest, ...others] = view().bookmarks
  if (!latest) return
  const now = Date.now()
  const main = h(
    'button',
    {
      className: 'shiori-card-main',
      onclick: () => {
        void resume()
      },
    },
    h('span', { className: 'shiori-card-go' }, '続きから読む ›'),
    bookmarkBody(latest, now),
  )
  const more = h(
    'button',
    {
      className: 'shiori-card-more',
      ariaExpanded: String(expanded),
      onclick: () => {
        expanded = !expanded
        render()
      },
    },
    'ほかの栞 ⌄',
  )
  const rows = others.map(bookmark =>
    bookmarkRow(bookmark, now, () => {
      void pickBookmark(bookmark)
    }),
  )
  card.replaceChildren(
    h(
      'div',
      { className: 'shiori-card-box' },
      h('div', { className: 'shiori-card-top' }, main, ...(others.length > 0 ? [more] : [])),
      ...(expanded ? rows : []),
    ),
  )
}

const place = (list: HTMLElement): void => {
  stopLive()
  expanded = false
  render()
  stopLive = subscribe(render)
  // リストの中の要素は位置を絶対指定で決めているので、リストの外に置く
  list.before(card)
}

const remove = (): void => {
  stopLive()
  stopLive = () => {}
  card.remove()
}

const latestIsOffTimeline = (): boolean => {
  const latest = view().bookmarks[0]
  return latest !== undefined && findPost(latest.tweetId) === undefined
}

export const updateCard = (current: Place | undefined): void => {
  const list = current === 'following' && config() !== undefined ? timelineList() : undefined
  if (list === undefined) {
    remove()
    return
  }
  const placed = card.nextElementSibling === list
  if (placed === latestIsOffTimeline()) return
  // 最新に戻る途中で出すと、最新の栞が変わったときに消えて、投稿の位置がずれる
  if (!placed && isJumping()) return
  // 画面より上で出し入れすると、読んでいる投稿の位置がずれる
  if ((placed ? card.getBoundingClientRect().bottom : list.getBoundingClientRect().top) < 0) return
  if (placed) remove()
  else place(list)
}
