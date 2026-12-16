import { markOf, type PostView } from '../post.ts'
import { commit, deviceName } from '../store/index.ts'

export const pin = (post: PostView): void => {
  void commit({ kind: 'manual', mark: markOf(post), at: Date.now(), device: deviceName() })
}
