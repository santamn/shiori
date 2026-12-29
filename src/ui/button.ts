import { status, subscribe } from '../store/index.ts'
import type { Layout } from '../x.ts'
import { h } from './h.ts'

export const createButton = (onClick: () => void): HTMLButtonElement => {
  const badge = h('span', { ariaHidden: 'true' })
  const showStatus = (): void => {
    const { kind } = status()
    badge.className = `shiori-badge shiori-badge-${kind}`
    badge.textContent = kind === 'error' ? '!' : ''
  }
  showStatus()
  subscribe(showStatus)
  return h('button', { className: 'shiori-button', ariaLabel: '栞', onclick: onClick }, '🔖', badge)
}

const position = ({ mobile, compose, column }: Layout, lift: number): Partial<CSSStyleDeclaration> => {
  if (mobile) {
    return {
      left: `${compose ? innerWidth - compose.right : 16}px`,
      right: 'auto',
      // 投稿ボタンはもう lift だけ上がっている
      bottom: `${compose ? innerHeight - compose.bottom : 72 + lift}px`,
    }
  }
  if (!column) return { left: 'auto', right: '24px', bottom: '24px' }
  const width = document.documentElement.clientWidth
  // 列の右に余白があれば、投稿に重ならないよう列の外に置く
  return width - column.right >= 48 + 2 * 16
    ? { left: `${column.right + 16}px`, right: 'auto', bottom: '24px' }
    : { left: 'auto', right: `${width - column.right + 16}px`, bottom: `${24 + lift}px` }
}

export const placeButton = (button: HTMLButtonElement, layout: Layout, lift: number): void => {
  if (!button.isConnected) document.body.append(button)
  Object.assign(button.style, position(layout, lift))
}
