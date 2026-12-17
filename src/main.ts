import { refresh } from './store/index.ts'
import { startOverlay, updateOverlay } from './ui/overlay.ts'
import { currentPlace, type Place } from './x.ts'

let previous: Place | undefined

const tick = (): void => {
  const place = currentPlace()
  if (place !== undefined && previous === undefined) void refresh()
  previous = place
  updateOverlay(place)
}

startOverlay()
tick()
setInterval(tick, 500)
document.addEventListener('visibilitychange', () => {
  if (document.visibilityState === 'visible' && currentPlace() !== undefined) void refresh()
})
