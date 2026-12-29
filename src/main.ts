import { finishLatest } from './reading/jump.ts'
import { enterPlace, leavePlace, startAutosave } from './reading/save.ts'
import { refresh } from './store/index.ts'
import { startOverlay, updateOverlay } from './ui/overlay.ts'
import { showToast } from './ui/toast.ts'
import { currentPlace, type Place } from './x.ts'

let previous: Place | undefined

const tick = (): void => {
  const place = currentPlace()
  if (place !== undefined && previous === undefined) void enterPlace()
  if (place === undefined && previous !== undefined) leavePlace()
  previous = place
  updateOverlay(place)
}

startOverlay()
startAutosave()
tick()
setInterval(tick, 500)
void finishLatest()?.then(outcome => {
  if (outcome.ok) showToast('新着の範囲を更新しました', { label: '元に戻す', run: outcome.undo })
  else showToast('最新の投稿を読み込めませんでした')
  tick()
})
document.addEventListener('visibilitychange', () => {
  if (document.visibilityState === 'visible' && currentPlace() !== undefined) void refresh()
})
