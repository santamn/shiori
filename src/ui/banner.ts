import { goLatest } from '../reading/jump.ts'
import { shouldShowBanner } from '../state.ts'
import { view } from '../store/index.ts'
import { type Layout, topPost } from '../x.ts'
import { dock, dockedHeight } from './dock.ts'
import { h } from './h.ts'

let dismissed = false

const dismiss = (): void => {
  dismissed = true
  banner.remove()
}

const banner = h(
  'div',
  { className: 'shiori-banner', role: 'status' },
  h('div', { className: 'shiori-banner-title' }, '新着ツイートを読み終わりましたか？'),
  h(
    'div',
    { className: 'shiori-banner-buttons' },
    h('button', { className: 'shiori-outline', onclick: dismiss }, '閉じる'),
    h('button', { className: 'shiori-primary', onclick: () => void goLatest() }, '↑ 最新に戻る'),
  ),
)

export const updateBanner = (layout: Layout | undefined): number => {
  if (layout && shouldShowBanner(view(), topPost()?.id, dismissed)) dock(banner, layout)
  else banner.remove()
  return dockedHeight(banner)
}
