import { isOlder } from './snowflake.ts'
import type { Mark } from './state.ts'

export type PostView = {
  readonly id: string
  readonly author: string
  readonly text: string
  readonly repost: boolean
  readonly ad: boolean
  readonly top: number
  readonly bottom: number
}

const TEXT_LENGTH = 40

// 会話の表示ではリプライの上に古い元の投稿が並ぶので、すぐ下より古い候補は飛ばす
export const targetPost = <T extends PostView>(posts: readonly T[], edge: number): T | undefined => {
  const candidates = posts
    .filter(post => post.bottom > edge && !post.repost && !post.ad)
    .toSorted((a, b) => a.top - b.top)
  return candidates.find((post, i) => {
    const below = candidates[i + 1]
    return below === undefined || !isOlder(post.id, below.id)
  })
}

export const markOf = (post: PostView): Mark => ({
  tweetId: post.id,
  author: post.author,
  text: [...post.text.replace(/\s+/g, ' ').trim()].slice(0, TEXT_LENGTH).join(''),
})
