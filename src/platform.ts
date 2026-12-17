declare function GM_getValue<T>(key: string, fallback: T): T
declare function GM_setValue(key: string, value: unknown): void
declare function GM_addStyle(css: string): HTMLStyleElement
declare function GM_xmlhttpRequest(details: {
  readonly method: string
  readonly url: string
  readonly headers: Record<string, string>
  readonly data?: string
  readonly timeout: number
  readonly onload: (response: { readonly status: number; readonly responseText: string }) => void
  readonly onerror: () => void
  readonly ontimeout: () => void
  readonly onabort: () => void
}): void

export type StoreKey = 'config' | 'pending' | 'cache'

export const getValue = <T>(key: StoreKey, fallback: T): T => GM_getValue(key, fallback)

export const setValue = (key: StoreKey, value: unknown): void => GM_setValue(key, value)

export const addStyle = (css: string): void => {
  GM_addStyle(css)
}

export type HttpRequest = {
  readonly method: 'GET' | 'POST' | 'PATCH'
  readonly url: string
  readonly headers: Readonly<Record<string, string>>
  readonly body?: string
}
export type HttpResponse = { readonly status: number; readonly text: string }
export type Send = (req: HttpRequest) => Promise<HttpResponse>

// x.com の CSP は fetch で GitHub を呼ぶのを止めるので、GM_xmlhttpRequest を使う
export const httpRequest: Send = req =>
  new Promise(resolve => {
    const unreachable = (): void => resolve({ status: 0, text: '' })
    GM_xmlhttpRequest({
      method: req.method,
      url: req.url,
      headers: { ...req.headers },
      data: req.body,
      timeout: 15_000,
      onload: response => resolve({ status: response.status, text: response.responseText }),
      onerror: unreachable,
      ontimeout: unreachable,
      onabort: unreachable,
    })
  })
