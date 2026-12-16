const DEFAULT_ACCENT = '#1d9bf0'

const channels = (color: string): number[] => (color.match(/[\d.]+/g) ?? []).map(Number)

const isDark = (background: string): boolean => {
  const [r = 255, g = 255, b = 255] = channels(background)
  return 0.299 * r + 0.587 * g + 0.114 * b < 128
}

const readableAccent = (accent: string): string => {
  const [, , b, alpha] = channels(accent)
  return b === undefined || alpha === 0 ? DEFAULT_ACCENT : accent
}

export const palette = (background: string, accent: string): Readonly<Record<string, string>> => ({
  '--shiori-bg': background,
  ...(isDark(background)
    ? { '--shiori-text': '#e7e9ea', '--shiori-sub': '#71767b', '--shiori-line': '#2f3336' }
    : { '--shiori-text': '#0f1419', '--shiori-sub': '#536471', '--shiori-line': '#eff3f4' }),
  '--shiori-accent': readableAccent(accent),
})
