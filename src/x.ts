import { type PostView, targetPost } from './post.ts'
import { searchedId } from './search.ts'

const SEL = {
  post: 'article[data-testid="tweet"]',
  text: '[data-testid="tweetText"]',
  repostLabel: '[data-testid="socialContext"]',
  column: '[data-testid="primaryColumn"]',
  tabs: '[role="tablist"]',
  tab: '[role="tab"]',
  selectedTab: '[role="tab"][aria-selected="true"]',
  bottomBar: '[data-testid="BottomBar"]',
  compose: 'a[href="/compose/post"]',
  cell: '[data-testid="cellInnerDiv"]',
} as const

export type Place = 'following' | 'search'

const isFollowingTab = (tab: Element | null): boolean => tab?.textContent?.trim() === 'フォロー中'

export const currentPlace = (): Place | undefined => {
  if (location.pathname === '/home' && isFollowingTab(document.querySelector(SEL.selectedTab))) return 'following'
  return searchedId(location.href) === undefined ? undefined : 'search'
}

// 押すタブが画面にあったかを返す
export const selectFollowingTab = (): boolean => {
  const tab = [...document.querySelectorAll<HTMLElement>(SEL.tab)].find(isFollowingTab)
  tab?.click()
  return tab !== undefined
}

export const readColors = (): { readonly background: string; readonly accent: string } => {
  const compose = document.querySelector(SEL.compose)
  return {
    background: getComputedStyle(document.body).backgroundColor,
    accent: compose ? getComputedStyle(compose).backgroundColor : '',
  }
}

export type Layout = {
  readonly mobile: boolean
  readonly compose?: DOMRect
  readonly column?: DOMRect
  readonly bottomBar?: DOMRect
}

// X は幅が 500px 未満のときに下のナビを出す
export const layout = (): Layout => ({
  mobile: matchMedia('(max-width: 499px)').matches,
  compose: document.querySelector(SEL.compose)?.getBoundingClientRect(),
  column: document.querySelector(SEL.column)?.getBoundingClientRect(),
  bottomBar: document.querySelector(SEL.bottomBar)?.getBoundingClientRect(),
})

export const liftCompose = (px: number): void => {
  const compose = document.querySelector<HTMLElement>(SEL.compose)
  if (compose) compose.style.translate = px > 0 ? `0 ${-px}px` : ''
}

export type PostOnScreen = PostView & { readonly el: HTMLElement }

const postsOnScreen = (): PostOnScreen[] =>
  [...document.querySelectorAll<HTMLElement>(SEL.post)].map(el => {
    const permalink = el
      .querySelector('time')
      ?.closest('a')
      ?.getAttribute('href')
      ?.match(/^\/([^/]+)\/status\/(\d+)/)
    const { top, bottom } = el.getBoundingClientRect()
    return {
      el,
      id: permalink?.[2] ?? '',
      author: permalink?.[1] ?? '',
      text: el.querySelector(SEL.text)?.textContent ?? '',
      repost: el.querySelector(SEL.repostLabel) !== null,
      ad: !permalink,
      top,
      bottom,
    }
  })

// スマホでは X のヘッダーがスクロールで隠れ、タブの下端が負になる
const headerBottom = (): number => Math.max(0, document.querySelector(SEL.tabs)?.getBoundingClientRect().bottom ?? 0)

export const topPost = (): PostOnScreen | undefined => targetPost(postsOnScreen(), headerBottom())

export const findPost = (tweetId: string): HTMLElement | undefined =>
  postsOnScreen().find(post => post.id === tweetId && !post.repost)?.el

// 右の列のトレンドも同じ種類のセルを使うので、投稿を含むセルから探す
export const timelineList = (): HTMLElement | undefined =>
  document.querySelector(`${SEL.cell}:has(${SEL.post})`)?.parentElement?.parentElement ?? undefined
