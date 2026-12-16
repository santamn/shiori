import { addStyle } from '../platform.ts'
import { layout, type Place, readColors } from '../x.ts'
import { createButton, placeButton } from './button.ts'
import { CSS, palette } from './style.ts'

const button = createButton(() => {})

export const startOverlay = (): void => {
  addStyle(CSS)
}

export const updateOverlay = (place: Place | undefined): void => {
  if (place === undefined) {
    button.remove()
    return
  }
  const { background, accent } = readColors()
  for (const [name, value] of Object.entries(palette(background, accent))) {
    document.documentElement.style.setProperty(name, value)
  }
  placeButton(button, layout())
}
