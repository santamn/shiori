import type { Layout } from '../x.ts'

const GAP = 8

const position = ({ mobile, column, bottomBar }: Layout): Partial<CSSStyleDeclaration> => {
  if (mobile) {
    const nav = bottomBar ? Math.max(0, innerHeight - bottomBar.top) : 0
    return { left: `${GAP}px`, right: `${GAP}px`, bottom: `${nav + GAP}px` }
  }
  const width = document.documentElement.clientWidth
  return {
    left: `${(column?.left ?? 0) + 16}px`,
    right: `${width - (column?.right ?? width) + 16}px`,
    bottom: '16px',
  }
}

export const dock = (el: HTMLElement, layout: Layout): void => {
  if (!el.isConnected) document.body.append(el)
  Object.assign(el.style, position(layout))
}

// 栞ボタンと X の投稿ボタンが、重ならないようによける高さ
export const dockedHeight = (el: HTMLElement): number => (el.isConnected ? el.offsetHeight + GAP : 0)
