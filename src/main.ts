import { startOverlay, updateOverlay } from './ui/overlay.ts'
import { currentPlace } from './x.ts'

const tick = (): void => updateOverlay(currentPlace())

startOverlay()
tick()
setInterval(tick, 500)
