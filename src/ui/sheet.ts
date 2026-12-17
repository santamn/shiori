import { pickBookmark } from '../reading/jump.ts'
import { pin } from '../reading/save.ts'
import { config, setupCode, setupFirstDevice, setupWithCode, view } from '../store/index.ts'
import { layout, type PostOnScreen, topPost } from '../x.ts'
import { failureMessage } from './format.ts'
import { h } from './h.ts'
import { historyView } from './history.ts'
import { codeEntryForm, codeView, firstDeviceForm } from './setup.ts'

// 投稿の右下には操作ボタンの列があるので、栞をはさむボタンを置く余白を足す
const PIN_ROOM = 48
const POPUP_WIDTH = 360

let close: (() => void) | undefined

export const closeSheet = (): void => close?.()

export const toggleSheet = (anchor: HTMLElement): void => {
  if (close) closeSheet()
  else close = openSheet(anchor)
}

const panelFor = (anchor: HTMLElement): HTMLElement => {
  if (layout().mobile) return h('div', { className: 'shiori-sheet' })
  const rect = anchor.getBoundingClientRect()
  const width = document.documentElement.clientWidth
  const panel = h('div', { className: 'shiori-popup' })
  // 右へ開けるなら、ボタンと同じく列の外に出し、縁取った投稿の「栞をはさむ」を隠さない
  Object.assign(
    panel.style,
    { width: `${POPUP_WIDTH}px`, bottom: `${innerHeight - rect.top + 8}px` },
    rect.left + POPUP_WIDTH <= width - 16 ? { left: `${rect.left}px` } : { right: `${width - rect.right}px` },
  )
  return panel
}

// X の投稿は transform の付いた要素の中にあり、z-index では暗い層より手前に出せないので、投稿に重ねた枠の外側を影で暗くする
const highlight = (post: PostOnScreen): (() => void) => {
  const { el } = post
  const padding = el.style.paddingBottom
  el.style.paddingBottom = `${Number.parseFloat(getComputedStyle(el).paddingBottom) + PIN_ROOM}px`
  const pinButton = h(
    'button',
    {
      className: 'shiori-pin',
      onclick: () => {
        pin(post)
        closeSheet()
      },
    },
    h('span', {}, '🔖'),
    h('span', {}, '栞をはさむ'),
  )
  const frame = h('div', { className: 'shiori-frame' }, pinButton)
  document.body.append(frame)
  let raf = 0
  const follow = (): void => {
    const { top, left, width, height } = el.getBoundingClientRect()
    Object.assign(frame.style, { top: `${top}px`, left: `${left}px`, width: `${width}px`, height: `${height}px` })
    raf = requestAnimationFrame(follow)
  }
  follow()
  return () => {
    cancelAnimationFrame(raf)
    frame.remove()
    el.style.paddingBottom = padding
  }
}

const setupForm = (show: (content: HTMLElement) => void): HTMLElement =>
  firstDeviceForm({
    onStart: async (token, device) => {
      const failure = await setupFirstDevice(token, device)
      if (failure) return failureMessage(failure)
      show(codeView({ code: setupCode() ?? '', onClose: closeSheet }))
      return undefined
    },
    onUseCode: () =>
      show(
        codeEntryForm({
          onStart: async (code, device) => {
            const failure = await setupWithCode(code, device)
            if (failure) return failureMessage(failure)
            closeSheet()
            return undefined
          },
        }),
      ),
  })

const historyContent = (): HTMLElement =>
  historyView({
    bookmarks: view().bookmarks,
    now: Date.now(),
    onPick: bookmark => {
      void pickBookmark(bookmark)
    },
  })

const openSheet = (anchor: HTMLElement): (() => void) => {
  const configured = config() !== undefined
  const post = configured ? topPost() : undefined
  const backdrop = h('div', { className: post ? 'shiori-backdrop' : 'shiori-backdrop shiori-dim', onclick: closeSheet })
  const panel = panelFor(anchor)
  const show = (content: HTMLElement): void => panel.replaceChildren(content)
  show(configured ? historyContent() : setupForm(show))
  const onKey = (event: KeyboardEvent): void => {
    if (event.key === 'Escape') closeSheet()
  }
  const unhighlight = post ? highlight(post) : () => {}
  document.body.append(backdrop, panel)
  document.addEventListener('keydown', onKey)
  return () => {
    close = undefined
    unhighlight()
    backdrop.remove()
    panel.remove()
    document.removeEventListener('keydown', onKey)
  }
}
