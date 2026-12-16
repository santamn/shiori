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
