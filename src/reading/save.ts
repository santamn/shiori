import { markOf, type PostView } from '../post.ts'
import { applyOp, type Op } from '../state.ts'
import { commit, config, deviceName, refresh, view } from '../store/index.ts'
import { currentPlace, topPost } from '../x.ts'
import { continueRow, endJump, endRow, isJumping, rowContinues } from './session.ts'

export const pin = (post: PostView): void => {
  void commit({ kind: 'manual', mark: markOf(post), at: Date.now(), device: deviceName() })
  continueRow()
}

const recordCandidate = (when: 'now' | 'soon'): void => {
  if (isJumping() || currentPlace() === undefined || config() === undefined) return
  const state = view()
  const post = topPost()
  const op: Op | undefined = post && {
    kind: 'auto',
    mark: markOf(post),
    at: Date.now(),
    device: deviceName(),
    round: state.round,
    continueRow: rowContinues(),
  }
  if (op && applyOp(state, op) !== state) {
    void commit(op, when)
    continueRow()
  } else if (when === 'now') {
    void refresh()
  }
}

const leavePage = (): void => {
  recordCandidate('now')
  endRow()
}

export const startAutosave = (): void => {
  document.addEventListener('scrollend', () => recordCandidate('soon'))
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'hidden') leavePage()
  })
  window.addEventListener('pagehide', leavePage)
  // 検索へ移ったあと「戻る」で前のページがそのまま復元されると、移動の印も残っている
  window.addEventListener('pageshow', event => {
    if (event.persisted) endJump()
  })
}

export const leavePlace = (): void => {
  void refresh()
  endRow()
}
