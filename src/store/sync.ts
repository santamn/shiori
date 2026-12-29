import type { Send } from '../platform.ts'
import { applyOp, type Op, type State } from '../state.ts'
import { decryptState, encryptState } from './crypto.ts'
import { type Failure, readGist, writeGist } from './gist.ts'
import type { Config } from './setup-code.ts'

export type SyncFailure = Failure | { readonly reason: 'decrypt' | 'unexpected' }
export type SyncOutcome = { readonly ok: true; readonly wrote: boolean } | ({ readonly ok: false } & SyncFailure)
export type SyncDeps = {
  readonly send: Send
  readonly config: Config
  readonly loadPending: () => readonly Op[]
  readonly savePending: (ops: readonly Op[]) => void
  readonly saveCache: (state: State) => void
}

export const syncOnce = async ({
  send,
  config,
  loadPending,
  savePending,
  saveCache,
}: SyncDeps): Promise<SyncOutcome> => {
  const read = await readGist(send, config.token, config.gistId)
  if (!read.ok) return read
  const remote = await decryptState(read.value, config.key)
  if (remote === undefined) return { ok: false, reason: 'decrypt' }
  const ops = loadPending()
  const next = ops.reduce(applyOp, remote)
  const wrote = next !== remote
  if (wrote) {
    const written = await writeGist(send, config.token, config.gistId, await encryptState(next, config.key))
    if (!written.ok) return written
  }
  // 書いている間に足された op は、控えた ops の後ろに並んでいるので残る
  savePending(loadPending().slice(ops.length))
  saveCache(next)
  return { ok: true, wrote }
}
