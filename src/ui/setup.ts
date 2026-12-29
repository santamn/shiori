import { deviceName } from '../store/index.ts'
import { failureMessage, monthDayTime } from './format.ts'
import { h } from './h.ts'

// 期限なしで Gist の書き込み権限だけを選んだ状態で作成画面を開く。トークンの名前は重複できないので、作る日時を付ける
const tokenUrl = (now: number): string =>
  `https://github.com/settings/personal-access-tokens/new?${new URLSearchParams({
    name: `shiori ${monthDayTime(now)}`,
    expires_in: 'none',
    gists: 'write',
  })}`

type Start = () => Promise<string | undefined>

// 押している間は押せなくし、Gist を二重に作らない
const startButton = (start: Start): HTMLElement[] => {
  const error = h('div', { className: 'shiori-error', role: 'alert' })
  const button = h('button', { className: 'shiori-primary' }, 'はじめる')
  button.onclick = async () => {
    button.disabled = true
    try {
      error.textContent = (await start()) ?? ''
    } catch (cause) {
      error.textContent = failureMessage({ reason: 'unexpected' })
      throw cause
    } finally {
      button.disabled = false
    }
  }
  return [error, button]
}

const deviceField = (): [HTMLLabelElement, HTMLInputElement] => {
  const input = h('input', { className: 'shiori-input', value: deviceName() })
  return [
    h('label', { className: 'shiori-field' }, h('span', { className: 'shiori-sub' }, 'この端末の名前'), input),
    input,
  ]
}

const step = (n: number, title: string, ...body: Node[]): HTMLElement =>
  h(
    'div',
    { className: 'shiori-step' },
    h('span', { className: 'shiori-num', ariaHidden: 'true' }, String(n)),
    h('div', { className: 'shiori-step-body' }, h('div', { className: 'shiori-step-title' }, title), ...body),
  )

export const firstDeviceForm = (props: {
  readonly onStart: (token: string, device: string) => Promise<string | undefined>
  readonly onUseCode: () => void
}): HTMLElement => {
  const token = h('input', {
    className: 'shiori-input',
    placeholder: 'github_pat_ で始まる文字列',
    ariaLabel: 'トークン',
    autocomplete: 'off',
    spellcheck: false,
  })
  const [field, device] = deviceField()
  return h(
    'div',
    { className: 'shiori-setup' },
    h('div', { className: 'shiori-title' }, '栞の保存場所を用意する'),
    h(
      'p',
      { className: 'shiori-sub' },
      '栞の位置は、あなたの GitHub アカウントの Gist に暗号化して保存します。異なる端末で同じ Gist を読み書きすることで栞を共有します。',
    ),
    step(
      1,
      'GitHub でトークンを作る',
      h(
        'p',
        { className: 'shiori-sub' },
        '開いたページの一番下にある「Generate token」を押し、表示された文字列をコピーしてください。',
      ),
      h(
        'button',
        {
          className: 'shiori-outline',
          onclick: () => {
            window.open(tokenUrl(Date.now()), '_blank', 'noopener')
          },
        },
        'GitHub を開く ↗',
      ),
    ),
    step(2, 'トークンを貼り付ける', token),
    field,
    ...startButton(() => props.onStart(token.value, device.value)),
    h(
      'button',
      { className: 'shiori-link', onclick: props.onUseCode },
      'ほかの端末で設定済みの場合（設定コードで始める）',
    ),
  )
}

export const codeEntryForm = (props: {
  readonly onStart: (code: string, device: string) => Promise<string | undefined>
}): HTMLElement => {
  const code = h('textarea', {
    className: 'shiori-input shiori-code',
    rows: 3,
    ariaLabel: '設定コード',
    autocomplete: 'off',
    spellcheck: false,
  })
  const [field, device] = deviceField()
  return h(
    'div',
    { className: 'shiori-setup' },
    h('div', { className: 'shiori-title' }, '設定コードで始める'),
    code,
    field,
    ...startButton(() => props.onStart(code.value, device.value)),
  )
}

const COPY_LABEL = '設定コードをコピー'

export const codeView = (props: { readonly code: string; readonly onClose: () => void }): HTMLElement => {
  const copy = h('button', { className: 'shiori-primary' }, COPY_LABEL)
  const showResult = (label: string): void => {
    copy.textContent = label
    setTimeout(() => {
      copy.textContent = COPY_LABEL
    }, 2000)
  }
  copy.onclick = () =>
    navigator.clipboard.writeText(props.code).then(
      () => showResult('コピーしました'),
      () => showResult('コピーできませんでした'),
    )
  return h(
    'div',
    { className: 'shiori-setup' },
    h('div', { className: 'shiori-title' }, '他の端末と栞を共有する'),
    h('div', { className: 'shiori-code shiori-code-box' }, props.code),
    copy,
    h('button', { className: 'shiori-outline', onclick: props.onClose }, '閉じる'),
  )
}

export const settingsView = (props: {
  readonly device: string
  readonly onShowCode: () => void
  readonly onRename: (device: string) => void
  readonly onReset: () => void
}): HTMLElement => {
  const rename = h('button', { className: 'shiori-menu-item' }, '端末の名前を変える')
  rename.onclick = () => {
    const input = h('input', { className: 'shiori-input', value: props.device, ariaLabel: 'この端末の名前' })
    rename.replaceWith(
      h(
        'div',
        { className: 'shiori-rename' },
        input,
        h('button', { className: 'shiori-primary', onclick: () => props.onRename(input.value) }, '保存'),
      ),
    )
    input.focus()
  }
  return h(
    'div',
    { className: 'shiori-setup' },
    h('button', { className: 'shiori-menu-item', onclick: props.onShowCode }, '設定コードを表示する'),
    rename,
    h(
      'button',
      {
        className: 'shiori-menu-item shiori-danger',
        onclick: () => {
          if (confirm('この端末の設定を消しますか？')) props.onReset()
        },
      },
      'この端末の設定を消す',
    ),
  )
}
