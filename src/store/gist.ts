import type { HttpRequest, HttpResponse, Send } from '../platform.ts'

export type Failure =
  | { readonly reason: 'token' | 'notFound' | 'network' }
  | { readonly reason: 'http'; readonly status: number }
export type Result<T> = { readonly ok: true; readonly value: T } | ({ readonly ok: false } & Failure)

export const FILE_NAME = 'shiori.enc'

const API = 'https://api.github.com/gists'

type GistJson = {
  readonly id?: unknown
  readonly files?: Readonly<Record<string, { readonly content?: unknown } | undefined>>
}

const parse = (text: string): GistJson => {
  try {
    return JSON.parse(text) ?? {}
  } catch {
    return {}
  }
}

const request = (
  send: Send,
  token: string,
  method: HttpRequest['method'],
  url: string,
  body?: unknown,
): Promise<HttpResponse> =>
  send({
    method,
    url,
    headers: {
      Authorization: `Bearer ${token}`,
      Accept: 'application/vnd.github+json',
      'X-GitHub-Api-Version': '2022-11-28',
      // 応答のキャッシュで、別の端末が書いた直後に古い中身を読まないようにする
      'Cache-Control': 'no-cache',
      ...(body === undefined ? {} : { 'Content-Type': 'application/json' }),
    },
    ...(body === undefined ? {} : { body: JSON.stringify(body) }),
  })

const succeeded = (status: number): boolean => status === 200 || status === 201

const failure = (status: number): { readonly ok: false } & Failure => {
  switch (status) {
    case 0:
      return { ok: false, reason: 'network' }
    case 401:
      return { ok: false, reason: 'token' }
    case 404:
      return { ok: false, reason: 'notFound' }
    default:
      return { ok: false, reason: 'http', status }
  }
}

const fileBody = (content: string) => ({ files: { [FILE_NAME]: { content } } })

export const createGist = async (send: Send, token: string, content: string): Promise<Result<string>> => {
  const res = await request(send, token, 'POST', API, { description: '栞', public: false, ...fileBody(content) })
  if (!succeeded(res.status)) return failure(res.status)
  const { id } = parse(res.text)
  return typeof id === 'string' ? { ok: true, value: id } : { ok: false, reason: 'http', status: res.status }
}

// raw URL は CDN のキャッシュで古い中身を返すことがあるので、API の応答に含まれる中身を使う
export const readGist = async (send: Send, token: string, gistId: string): Promise<Result<string>> => {
  const res = await request(send, token, 'GET', `${API}/${gistId}`)
  if (!succeeded(res.status)) return failure(res.status)
  const content = parse(res.text).files?.[FILE_NAME]?.content
  return typeof content === 'string' ? { ok: true, value: content } : { ok: false, reason: 'notFound' }
}

export const writeGist = async (send: Send, token: string, gistId: string, content: string): Promise<Result<void>> => {
  const res = await request(send, token, 'PATCH', `${API}/${gistId}`, fileBody(content))
  return succeeded(res.status) ? { ok: true, value: undefined } : failure(res.status)
}
