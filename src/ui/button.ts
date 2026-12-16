import type { Layout } from '../x.ts'
import { h } from './h.ts'

export const createButton = (onClick: () => void): HTMLButtonElement =>
  h('button', { className: 'shiori-button', ariaLabel: '栞', onclick: onClick }, '🔖')

const position = ({ mobile, compose, column }: Layout): Partial<CSSStyleDeclaration> => {
  if (mobile) {
    return {
      left: `${compose ? innerWidth - compose.right : 16}px`,
      right: 'auto',
      bottom: `${compose ? innerHeight - compose.bottom : 72}px`,
    }
  }
  const width = document.documentElement.clientWidth
  return { left: 'auto', right: `${column ? width - column.right + 16 : 24}px`, bottom: '24px' }
}

export const placeButton = (button: HTMLButtonElement, layout: Layout): void => {
  if (!button.isConnected) document.body.append(button)
  Object.assign(button.style, position(layout))
}
