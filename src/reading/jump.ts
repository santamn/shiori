import { searchUrl } from '../search.ts'
import type { Bookmark } from '../state.ts'
import { commit, deviceName, refresh, view } from '../store/index.ts'
import { beginJump, endJump } from './session.ts'

export const pickBookmark = async (bookmark: Bookmark): Promise<void> => {
  beginJump({ keepRow: true })
  await commit({ kind: 'pick', mark: bookmark, at: Date.now(), device: deviceName() })
  location.assign(searchUrl(bookmark.tweetId))
}

// 画面に出ていた栞は古いことがあるので、読み直した最新の栞へ移る
export const resume = async (): Promise<void> => {
  beginJump()
  await refresh()
  const latest = view().bookmarks[0]
  if (latest) location.assign(searchUrl(latest.tweetId))
  else endJump()
}
