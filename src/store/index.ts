import { getValue, setValue } from '../platform.ts'
import { applyOp, EMPTY_STATE, type Op, type State } from '../state.ts'

export const view = (): State => getValue('state', EMPTY_STATE)

export const commit = async (op: Op): Promise<void> => {
  setValue('state', applyOp(view(), op))
}

export const deviceName = (): string => (navigator.userAgent.includes('Android') ? 'スマホ' : 'PC')
