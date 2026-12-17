export type Secrets = { readonly gistId: string; readonly key: string; readonly token: string }
export type Config = Secrets & { readonly device: string }

const SETUP_CODE = /^([0-9a-f]+)\.([A-Za-z0-9_-]{43}):(github_pat_[A-Za-z0-9_]+)$/

export const formatSetupCode = ({ gistId, key, token }: Secrets): string => `${gistId}.${key}:${token}`

// チャットなどからコピーすると、前後や途中に空白や改行が入る
export const parseSetupCode = (code: string): Secrets | undefined => {
  const [, gistId, key, token] = code.replace(/\s/g, '').match(SETUP_CODE) ?? []
  return gistId && key && token ? { gistId, key, token } : undefined
}
