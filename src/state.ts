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
export type Op = Saving & { readonly kind: 'manual' | 'pick' }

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
  }
}
