import { getValue, httpRequest, setValue } from '../platform.ts'
import { applyOp, EMPTY_STATE, type Op, type State } from '../state.ts'
import type { Config } from './setup-code.ts'
import { type SyncFailure, syncOnce } from './sync.ts'

export type { SyncFailure } from './sync.ts'
export type Status = { readonly kind: 'idle' | 'saved' } | ({ readonly kind: 'error' } & SyncFailure)

const SAVED_MS = 2000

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
    () => ({ ok: false, reason: 'network' }) as const,
  )
  if (!outcome.ok) {
    const { ok: _, ...failure } = outcome
    setStatus({ kind: 'error', ...failure })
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

export const commit = (op: Op): Promise<void> => {
  savePending([...loadPending(), op])
  return refresh()
}
