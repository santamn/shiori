import type { State } from '../state.ts'

// CSP のためにページの外側で動くと、Firefox では Uint8Array がページのものになり、base64url を指定するオプションを渡しても読めずに例外になる
const toBase64 = (bytes: Uint8Array): string =>
  bytes.toBase64().replaceAll('+', '-').replaceAll('/', '_').replaceAll('=', '')
const fromBase64 = (text: string): Uint8Array<ArrayBuffer> =>
  Uint8Array.fromBase64(text.replaceAll('-', '+').replaceAll('_', '/'))

const importKey = (key: string): Promise<CryptoKey> =>
  crypto.subtle.importKey('raw', fromBase64(key), 'AES-GCM', false, ['encrypt', 'decrypt'])

export const newKey = (): string => toBase64(crypto.getRandomValues(new Uint8Array(32)))

export const encryptState = async (state: State, key: string): Promise<string> => {
  const iv = crypto.getRandomValues(new Uint8Array(12))
  const plain = new TextEncoder().encode(JSON.stringify(state))
  const cipher = new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, await importKey(key), plain))
  return `${toBase64(iv)}.${toBase64(cipher)}`
}

export const decryptState = async (payload: string, key: string): Promise<State | undefined> => {
  const [iv, cipher] = payload.split('.')
  if (iv === undefined || cipher === undefined) return undefined
  try {
    const plain = await crypto.subtle.decrypt(
      { name: 'AES-GCM', iv: fromBase64(iv) },
      await importKey(key),
      fromBase64(cipher),
    )
    return JSON.parse(new TextDecoder().decode(plain))
  } catch {
    return undefined
  }
}
