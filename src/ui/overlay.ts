import { addStyle } from '../platform.ts'
import { searchedId } from '../search.ts'
import { findPost, layout, liftCompose, type Place, readColors } from '../x.ts'
import { updateBanner } from './banner.ts'
import { createButton, placeButton } from './button.ts'
import { updateCard } from './card.ts'
import { closeSheet, toggleSheet } from './sheet.ts'
import { CSS, palette } from './style.ts'
import { toastHeight } from './toast.ts'

const START = 'data-shiori-start'

const button = createButton(() => toggleSheet(button))

// X は再描画で属性を消し、投稿の要素を別の投稿に使い回すので、毎回付け直す
const markStart = (): void => {
  const id = searchedId(location.href)
  const start = id === undefined ? undefined : findPost(id)
  for (const el of document.querySelectorAll(`[${START}]`)) {
    if (el !== start) el.removeAttribute(START)
  }
  start?.setAttribute(START, '')
}

export const startOverlay = (): void => {
  addStyle(CSS)
}

export const updateOverlay = (place: Place | undefined): void => {
  updateCard(place)
  if (place === undefined) {
    closeSheet()
    updateBanner(undefined)
    liftCompose(0)
    button.remove()
    return
  }
  const { background, accent } = readColors()
  for (const [name, value] of Object.entries(palette(background, accent))) {
    document.documentElement.style.setProperty(name, value)
  }
  const current = layout()
  // 帯と通知は同じ場所に出るので、通知が消えるまで帯は出さない
  const toast = toastHeight()
  const lift = toast + updateBanner(toast > 0 ? undefined : current)
  liftCompose(current.mobile ? lift : 0)
  placeButton(button, layout(), lift)
  markStart()
}
