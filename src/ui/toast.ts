import { layout } from '../x.ts'
import { dock, dockedHeight } from './dock.ts'
import { h } from './h.ts'

const SHOW_MS = 10_000

const toast = h('div', { className: 'shiori-toast', role: 'status' })
let timer: ReturnType<typeof setTimeout> | undefined

const hideLater = (): void => {
  clearTimeout(timer)
  timer = setTimeout(() => {
    if (toast.matches(':focus-within')) hideLater()
    else toast.remove()
  }, SHOW_MS)
}

export const showToast = (message: string, action?: { readonly label: string; readonly run: () => void }): void => {
  const button =
    action &&
    h(
      'button',
      {
        onclick: () => {
          toast.remove()
          action.run()
        },
      },
      action.label,
    )
  toast.replaceChildren(h('span', {}, message), ...(button ? [button] : []))
  dock(toast, layout())
  hideLater()
}

export const toastHeight = (): number => dockedHeight(toast)
