declare function GM_getValue<T>(key: string, fallback: T): T
declare function GM_setValue(key: string, value: unknown): void
declare function GM_addStyle(css: string): HTMLStyleElement

export type StoreKey = 'state'

export const getValue = <T>(key: StoreKey, fallback: T): T => GM_getValue(key, fallback)

export const setValue = (key: StoreKey, value: unknown): void => GM_setValue(key, value)

export const addStyle = (css: string): void => {
  GM_addStyle(css)
}
