import { getValue, httpRequest, setValue } from '../platform.ts'
import { applyOp, EMPTY_STATE, enqueue, type Op, type State } from '../state.ts'
import { decryptState, encryptState, newKey } from './crypto.ts'
import { createGist, readGist } from './gist.ts'
import { type Config, formatSetupCode, parseSetupCode } from './setup-code.ts'
import { type SyncFailure, syncOnce } from './sync.ts'

export type { SyncFailure } from './sync.ts'
export type Status = { readonly kind: 'idle' | 'saved' } | ({ readonly kind: 'error' } & SyncFailure)
export type SetupFailure = SyncFailure | { readonly reason: 'badToken' | 'badCode' }

const SAVED_MS = 2000
const SOON_MS = 3000

const listeners = new Set<() => void>()
const notify = (): void => {
  for (const listener of listeners) listener()
}

export const subscribe = (listener: () => void): (() => void) => {
  listeners.add(listener)
  return () => {
    listeners.delete(listener)
  }
}

const loadPending = (): readonly Op[] => getValue<readonly Op[]>('pending', [])
const savePending = (ops: readonly Op[]): void => {
  setValue('pending', ops)
  notify()
}
const loadCache = (): State => getValue('cache', EMPTY_STATE)
const saveCache = (state: State): void => {
  setValue('cache', state)
  notify()
}

export const config = (): Config | undefined => getValue<Config | null>('config', null) ?? undefined

export const saveConfig = (next: Config | undefined): void => {
  setValue('config', next ?? null)
  if (next === undefined) {
    setValue('pending', [])
    setValue('cache', EMPTY_STATE)
  }
  notify()
}

export const deviceName = (): string => config()?.device ?? (navigator.userAgent.includes('Android') ? 'スマホ' : 'PC')

export const view = (): State => loadPending().reduce(applyOp, loadCache())

let current: Status = { kind: 'idle' }
let savedTimer: ReturnType<typeof setTimeout> | undefined

export const status = (): Status => current

const setStatus = (next: Status): void => {
  current = next
  notify()
}

const showSaved = (): void => {
  clearTimeout(savedTimer)
  setStatus({ kind: 'saved' })
  savedTimer = setTimeout(() => {
    if (current.kind === 'saved') setStatus({ kind: 'idle' })
  }, SAVED_MS)
}

const syncNow = async (): Promise<void> => {
  const saved = config()
  if (saved === undefined) return
  const outcome = await syncOnce({ send: httpRequest, config: saved, loadPending, savePending, saveCache }).catch(
    (error: unknown) => {
      console.error(error)
      return { ok: false, reason: 'unexpected' } as const
    },
  )
  if (!outcome.ok) {
    setStatus({ kind: 'error', ...outcome })
  } else if (outcome.wrote) {
    showSaved()
  } else if (current.kind === 'error') {
    setStatus({ kind: 'idle' })
  }
}

// 同じ端末で x.com のタブを 2 つ開いて同時に同期すると、同じ op が 2 回当たることがある。利用者は 1 人なので許容する
let running: Promise<void> | undefined
let rerun: Promise<void> | undefined

export const refresh = (): Promise<void> => {
  if (running === undefined) {
    running = syncNow().finally(() => {
      running = undefined
    })
    return running
  }
  rerun ??= running.then(() => {
    rerun = undefined
    return refresh()
  })
  return rerun
}

let scheduled: ReturnType<typeof setTimeout> | undefined

export const commit = (op: Op, when: 'now' | 'soon' = 'now'): Promise<void> => {
  const pending = loadPending()
  // 同期の間は控えた op を件数で取り除くので、まとめると新しい op まで消える
  savePending(running === undefined ? enqueue(pending, op) : [...pending, op])
  if (when === 'now') return refresh()
  scheduled ??= setTimeout(() => {
    scheduled = undefined
    void refresh()
  }, SOON_MS)
  return Promise.resolve()
}

// 通信を始める瞬間にページを移ると、Violentmonkey 2.50.0 が移った先にスクリプトを入れ損ねる。
// 取り消した同期の op は端末内に残っているので、移った先のページが書き込む
export const settle = (): Promise<void> => {
  clearTimeout(scheduled)
  scheduled = undefined
  return rerun ?? running ?? Promise.resolve()
}

const deviceOr = (device: string): string => device.trim() || deviceName()

export const setupFirstDevice = async (token: string, device: string): Promise<SetupFailure | undefined> => {
  const trimmed = token.trim()
  if (!trimmed.startsWith('github_pat_')) return { reason: 'badToken' }
  const key = newKey()
  const created = await createGist(httpRequest, trimmed, await encryptState(EMPTY_STATE, key))
  if (!created.ok) return created
  saveConfig({ gistId: created.value, key, token: trimmed, device: deviceOr(device) })
  return undefined
}

// トークンだけでは暗号化された中身を読めないので、2 台目以降は鍵を含む設定コードで始める
export const setupWithCode = async (code: string, device: string): Promise<SetupFailure | undefined> => {
  const secrets = parseSetupCode(code)
  if (secrets === undefined) return { reason: 'badCode' }
  const read = await readGist(httpRequest, secrets.token, secrets.gistId)
  if (!read.ok) return read
  if ((await decryptState(read.value, secrets.key)) === undefined) return { reason: 'decrypt' }
  saveConfig({ ...secrets, device: deviceOr(device) })
  void refresh()
  return undefined
}

export const setupCode = (): string | undefined => {
  const saved = config()
  return saved && formatSetupCode(saved)
}
