import { markOf } from '../post.ts'
import { searchUrl } from '../search.ts'
import type { Bookmark } from '../state.ts'
import { commit, deviceName, refresh, settle, view } from '../store/index.ts'
import { currentPlace, type PostOnScreen, selectFollowingTab, topPost } from '../x.ts'
import { beginJump, continueRow, endJump, endRow, joinRound } from './session.ts'

export { isJumping } from './session.ts'

const LATEST = 'shiori:latest'
const LATEST_EXPIRES_MS = 30_000
const FIND_TOP_MS = 15_000

const moveTo = async (url: string): Promise<void> => {
  await settle()
  location.assign(url)
}

export const pickBookmark = async (bookmark: Bookmark): Promise<void> => {
  beginJump({ keepRow: true })
  await commit({ kind: 'pick', mark: bookmark, at: Date.now(), device: deviceName() })
  await moveTo(searchUrl(bookmark.tweetId))
}

// 画面に出ていた栞は古いことがあるので、読み直した最新の栞へ移る
export const resume = async (): Promise<void> => {
  beginJump()
  await refresh()
  const latest = view().bookmarks[0]
  if (latest) await moveTo(searchUrl(latest.tweetId))
  else endJump()
}

export const goLatest = async (): Promise<void> => {
  beginJump()
  sessionStorage.setItem(LATEST, String(Date.now()))
  await moveTo('https://x.com/home')
}

const sleep = (ms: number): Promise<void> => new Promise(resolve => setTimeout(resolve, ms))

const findTop = async (): Promise<PostOnScreen | undefined> => {
  const deadline = Date.now() + FIND_TOP_MS
  let previousId: string | undefined
  while (Date.now() < deadline) {
    if (currentPlace() === 'following') {
      scrollTo(0, 0)
      const top = topPost()
      // タブを切り替えた直後は「おすすめ」の投稿が残っていることがあるので、続けて同じ投稿なら確かとみなす
      if (top && top.id === previousId) return top
      previousId = top?.id
      await sleep(250)
    } else {
      // 選ばれている「フォロー中」を押すと並び順のメニューが開くことがあるので、切り替わるのを待ってから確かめる
      await sleep(location.pathname === '/home' && selectFollowingTab() ? 1000 : 250)
    }
  }
  return undefined
}

export type LatestOutcome = { readonly ok: true; readonly undo: () => void } | { readonly ok: false }

const saveLatest = async (): Promise<LatestOutcome> => {
  const top = await findTop()
  if (!top) return { ok: false }
  // 控えが古いと、元に戻したときに別の端末の進みが消える
  await refresh()
  const before = view()
  void commit({ kind: 'latest', mark: markOf(top), at: Date.now(), device: deviceName() })
  joinRound(view().round)
  continueRow()
  return {
    ok: true,
    undo: () => {
      endRow()
      void commit({ kind: 'undo', round: before.round + 1, before })
      joinRound(view().round)
    },
  }
}

// ページを開いたときに呼ぶ。最新に戻る途中でなければ undefined
export const finishLatest = (): Promise<LatestOutcome> | undefined => {
  const startedAt = Number(sessionStorage.getItem(LATEST))
  sessionStorage.removeItem(LATEST)
  if (Date.now() - startedAt > LATEST_EXPIRES_MS) return undefined
  beginJump()
  return saveLatest().finally(endJump)
}
