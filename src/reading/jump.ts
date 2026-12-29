import { searchUrl } from '../search.ts'
import type { Bookmark } from '../state.ts'
import { commit, deviceName } from '../store/index.ts'
import { beginJump } from './session.ts'

export const pickBookmark = async (bookmark: Bookmark): Promise<void> => {
  beginJump({ keepRow: true })
  await commit({ kind: 'pick', mark: bookmark, at: Date.now(), device: deviceName() })
  location.assign(searchUrl(bookmark.tweetId))
}
