import { searchedId } from './search.ts'

const SEL = {
  post: 'article[data-testid="tweet"]',
  text: '[data-testid="tweetText"]',
  repostLabel: '[data-testid="socialContext"]',
  column: '[data-testid="primaryColumn"]',
  tabs: '[data-testid="primaryColumn"] [role="tablist"]',
  selectedTab: '[data-testid="primaryColumn"] [role="tab"][aria-selected="true"]',
  compose: 'a[href="/compose/post"]',
} as const

export type Place = 'following' | 'search'

export const currentPlace = (): Place | undefined => {
  if (location.pathname === '/home' && document.querySelector(SEL.selectedTab)?.textContent?.trim() === 'フォロー中') {
    return 'following'
  }
  return searchedId(location.href) === undefined ? undefined : 'search'
}

export const readColors = (): { readonly background: string; readonly accent: string } => {
  const compose = document.querySelector(SEL.compose)
  return {
    background: getComputedStyle(document.body).backgroundColor,
    accent: compose ? getComputedStyle(compose).backgroundColor : '',
  }
}

export type Layout = { readonly mobile: boolean; readonly compose?: DOMRect; readonly column?: DOMRect }

// X は幅が 500px 未満のときに下のナビを出す
export const layout = (): Layout => ({
  mobile: matchMedia('(max-width: 499px)').matches,
  compose: document.querySelector(SEL.compose)?.getBoundingClientRect(),
  column: document.querySelector(SEL.column)?.getBoundingClientRect(),
})
