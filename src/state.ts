import { isOlder } from './snowflake.ts'

export type Via = 'auto' | 'manual' | 'pick' | 'latest'
export type Mark = { readonly tweetId: string; readonly author: string; readonly text: string }
export type Bookmark = Mark & { readonly savedAt: number; readonly device: string; readonly via: Via }
export type State = {
  readonly version: 1
  readonly round: number
  readonly bookmarks: readonly Bookmark[]
  readonly lastLatestId?: string
  readonly boundaryId?: string
}

export const EMPTY_STATE: State = { version: 1, round: 0, bookmarks: [] }

type Saving = { readonly mark: Mark; readonly at: number; readonly device: string }
export type Op =
  | (Saving & { readonly kind: 'manual' | 'pick' | 'latest' })
  | (Saving & { readonly kind: 'auto'; readonly round: number; readonly continueRow: boolean })
  | { readonly kind: 'undo'; readonly round: number; readonly before: State }
  | { readonly kind: 'boundary'; readonly boundaryId: string }

const HISTORY_LIMIT = 10

const addBookmark = (state: State, op: Saving, via: Via): State => {
  const { tweetId, author, text } = op.mark
  const bookmark: Bookmark = { tweetId, author, text, savedAt: op.at, device: op.device, via }
  return { ...state, bookmarks: [bookmark, ...state.bookmarks].slice(0, HISTORY_LIMIT) }
}

export const applyOp = (state: State, op: Op): State => {
  switch (op.kind) {
    case 'manual':
      return addBookmark(state, op, 'manual')
    case 'pick':
      return state.bookmarks[0]?.tweetId === op.mark.tweetId ? state : addBookmark(state, op, 'pick')
    case 'auto': {
      const [latest, ...older] = state.bookmarks
      if (!latest || op.round !== state.round || !isOlder(op.mark.tweetId, latest.tweetId)) return state
      const replaces = op.continueRow && latest.device === op.device
      return addBookmark(replaces ? { ...state, bookmarks: older } : state, op, 'auto')
    }
    case 'latest':
      return {
        ...addBookmark(state, op, 'latest'),
        round: state.round + 1,
        lastLatestId: op.mark.tweetId,
        boundaryId: state.lastLatestId ?? state.boundaryId,
      }
    case 'undo':
      return state.round === op.round ? op.before : state
    case 'boundary':
      return { ...state, boundaryId: op.boundaryId }
  }
}

// auto は状態が変わるときだけ足すので、続いた auto は後のものほど古く、最後の 1 つがあれば足りる
export const enqueue = (pending: readonly Op[], op: Op): readonly Op[] => {
  const last = pending.at(-1)
  return op.kind === 'auto' && last?.kind === 'auto'
    ? [...pending.slice(0, -1), { ...op, continueRow: last.continueRow }]
    : [...pending, op]
}

// 最新の栞か、それより新しい位置にいるか。そこから下へ読めば、栞との間に読んでいない投稿を残さない
export const reachesLatest = (state: State, topId: string): boolean => {
  const latest = state.bookmarks[0]
  return latest !== undefined && !isOlder(topId, latest.tweetId)
}

export const shouldShowBanner = (state: State, topId: string | undefined, dismissed: boolean): boolean =>
  !dismissed && topId !== undefined && state.boundaryId !== undefined && isOlder(topId, state.boundaryId)
