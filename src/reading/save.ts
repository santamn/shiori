import { markOf, type PostView } from '../post.ts'
import { applyOp, type Op, reachesLatest } from '../state.ts'
import { commit, config, deviceName, refresh, view } from '../store/index.ts'
import { currentPlace, topPost } from '../x.ts'
import { continueRow, endJump, endRow, isJumping, joinRound, pageRound, rowContinues } from './session.ts'

export const pin = (post: PostView): void => {
  void commit({ kind: 'manual', mark: markOf(post), at: Date.now(), device: deviceName() })
  joinRound(view().round)
  continueRow()
}

const recordCandidate = (when: 'now' | 'soon'): void => {
  if (isJumping() || currentPlace() === undefined || config() === undefined) return
  const state = view()
  const post = topPost()
  if (post && reachesLatest(state, post.id)) joinRound(state.round)
  const op: Op | undefined = post && {
    kind: 'auto',
    mark: markOf(post),
    at: Date.now(),
    device: deviceName(),
    round: pageRound() ?? state.round,
    continueRow: rowContinues(),
  }
  if (op && applyOp(state, op) !== state) {
    void commit(op, when)
    continueRow()
  } else if (when === 'now') {
    void refresh()
  }
}

const leavePage = (when: 'now' | 'soon'): void => {
  recordCandidate(when)
  endRow()
}

export const startAutosave = (): void => {
  let unloading = false
  document.addEventListener('scrollend', () => recordCandidate('soon'))
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'hidden' && !unloading) leavePage('now')
  })
  // ページを離れる瞬間に通信すると、Violentmonkey 2.50.0 が次のページにスクリプトを入れ損ねることがある。
  // 控えた op は次に開いたページが書き込むので、ここでは通信しない
  window.addEventListener('pagehide', () => {
    unloading = true
    leavePage('soon')
  })
  window.addEventListener('pageshow', event => {
    unloading = false
    // 検索へ移ったあと「戻る」で前のページがそのまま復元されると、移動の印も残っている
    if (event.persisted) endJump()
  })
}

export const enterPlace = async (): Promise<void> => {
  await refresh()
  if (config() !== undefined && pageRound() === undefined) joinRound(view().round)
}

export const leavePlace = (): void => {
  void refresh()
  endRow()
}
