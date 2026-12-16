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

export const CSS = `
.shiori-button {
  position: fixed;
  z-index: 9999;
  width: 48px;
  height: 48px;
  padding: 0;
  border: none;
  border-radius: 50%;
  background: var(--shiori-accent);
  color: #fff;
  font-size: 22px;
  display: flex;
  align-items: center;
  justify-content: center;
  box-shadow: 0 2px 8px rgba(0, 0, 0, .6);
  cursor: pointer;
}
.shiori-sheet, .shiori-popup, .shiori-pin {
  font-family: TwitterChirp, -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Helvetica, Arial, sans-serif;
  font-size: 15px;
  line-height: 1.35;
}
.shiori-backdrop {
  position: fixed;
  inset: 0;
  z-index: 10000;
  touch-action: none;
}
.shiori-dim {
  background: rgba(91, 112, 131, .4);
}
.shiori-frame {
  position: fixed;
  z-index: 10001;
  pointer-events: none;
  background: color-mix(in srgb, var(--shiori-accent) 6%, transparent);
  box-shadow: inset 3px 0 0 var(--shiori-accent), 0 0 0 100vmax rgba(91, 112, 131, .4);
}
.shiori-pin {
  pointer-events: auto;
  position: absolute;
  right: 12px;
  bottom: 8px;
  display: flex;
  align-items: center;
  gap: 6px;
  padding: 7px 14px;
  border: none;
  border-radius: 9999px;
  background: var(--shiori-accent);
  color: #fff;
  font-weight: 700;
  box-shadow: 0 2px 8px rgba(0, 0, 0, .6);
  cursor: pointer;
}
.shiori-sheet, .shiori-popup {
  position: fixed;
  z-index: 10002;
  display: flex;
  flex-direction: column;
  overflow: hidden;
  background: var(--shiori-bg);
  color: var(--shiori-text);
  box-shadow: 0 -4px 16px rgba(0, 0, 0, .5);
}
.shiori-sheet {
  left: 0;
  right: 0;
  bottom: 0;
  max-height: 75vh;
  padding-top: 8px;
  border-top: 1px solid var(--shiori-line);
  border-radius: 16px 16px 0 0;
}
.shiori-sheet::before {
  content: "";
  flex: none;
  width: 32px;
  height: 4px;
  margin: 0 auto 10px;
  border-radius: 2px;
  background: var(--shiori-sub);
  opacity: .5;
}
.shiori-popup {
  width: 360px;
  max-height: 70vh;
  padding-top: 12px;
  border: 1px solid var(--shiori-line);
  border-radius: 16px;
}
.shiori-history {
  display: flex;
  flex-direction: column;
  min-height: 0;
}
.shiori-heading {
  padding: 2px 16px 8px;
  color: var(--shiori-sub);
  font-size: 13px;
  font-weight: 700;
}
.shiori-list {
  overflow-y: auto;
  overscroll-behavior: contain;
}
.shiori-row {
  all: unset;
  box-sizing: border-box;
  display: flex;
  align-items: center;
  gap: 8px;
  width: 100%;
  padding: 10px 16px;
  border-top: 1px solid var(--shiori-line);
  cursor: pointer;
}
.shiori-row:focus-visible {
  outline: 2px solid var(--shiori-accent);
  outline-offset: -2px;
}
.shiori-history .shiori-row:first-child {
  background: color-mix(in srgb, var(--shiori-text) 4%, transparent);
}
.shiori-row-body {
  flex: 1;
  min-width: 0;
}
.shiori-row-body > span {
  display: block;
  overflow: hidden;
  white-space: nowrap;
  text-overflow: ellipsis;
}
.shiori-sub {
  color: var(--shiori-sub);
}
.shiori-small {
  font-size: 13px;
}
.shiori-chevron {
  font-size: 20px;
}
[data-shiori-start] {
  outline: 2px solid var(--shiori-accent);
  outline-offset: -2px;
}
`
