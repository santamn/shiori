import type { State } from '../state.ts'

const BASE64URL = { alphabet: 'base64url', omitPadding: true } as const

const fromBase64 = (text: string): Uint8Array<ArrayBuffer> => Uint8Array.fromBase64(text, BASE64URL)

const importKey = (key: string): Promise<CryptoKey> =>
  crypto.subtle.importKey('raw', fromBase64(key), 'AES-GCM', false, ['encrypt', 'decrypt'])

export const newKey = (): string => crypto.getRandomValues(new Uint8Array(32)).toBase64(BASE64URL)

export const encryptState = async (state: State, key: string): Promise<string> => {
  const iv = crypto.getRandomValues(new Uint8Array(12))
  const plain = new TextEncoder().encode(JSON.stringify(state))
  const cipher = new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, await importKey(key), plain))
  return `${iv.toBase64(BASE64URL)}.${cipher.toBase64(BASE64URL)}`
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
