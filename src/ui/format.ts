import type { SetupFailure } from '../store/index.ts'

const pad = (n: number): string => String(n).padStart(2, '0')

const hourMinute = (date: Date): string => `${pad(date.getHours())}:${pad(date.getMinutes())}`

export const monthDayTime = (ms: number): string => {
  const date = new Date(ms)
  return `${date.getMonth() + 1}/${date.getDate()} ${hourMinute(date)}`
}

export const savedAgo = (savedAt: number, now: number): string => {
  const minutes = Math.floor((now - savedAt) / 60_000)
  if (minutes < 1) return 'たった今'
  if (minutes < 60) return `${minutes} 分前`
  const saved = new Date(savedAt)
  const today = new Date(now)
  if (saved.toDateString() === today.toDateString()) return `今日 ${hourMinute(saved)}`
  today.setDate(today.getDate() - 1)
  if (saved.toDateString() === today.toDateString()) return `昨日 ${hourMinute(saved)}`
  return monthDayTime(savedAt)
}

export const parseDateTimeInput = (value: string): number | undefined => {
  const ms = Date.parse(value)
  return Number.isNaN(ms) ? undefined : ms
}

export const failureMessage = (failure: SetupFailure): string => {
  switch (failure.reason) {
    case 'token':
      return 'トークンが無効か、期限が切れています'
    case 'notFound':
      return 'Gist が見つかりません'
    case 'decrypt':
      return '栞を復号できません。設定コードの鍵が違う可能性があります'
    case 'unexpected':
      return '予期しないエラーが起きました'
    case 'network':
      return 'GitHub に接続できません'
    case 'http':
      return `GitHub がエラーを返しました（HTTP ${failure.status}）`
    case 'badToken':
      return 'github_pat_ で始まるトークンを貼り付けてください'
    case 'badCode':
      return '設定コードが正しくありません'
  }
}
