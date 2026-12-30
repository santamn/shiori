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
.shiori-badge {
  position: absolute;
  top: -2px;
  right: -2px;
  display: flex;
  align-items: center;
  justify-content: center;
  width: 18px;
  height: 18px;
  border: 2px solid var(--shiori-bg);
  border-radius: 50%;
  color: #fff;
  font-size: 11px;
  font-weight: 800;
}
.shiori-badge-idle {
  display: none;
}
.shiori-badge-saved {
  background: #00ba7c;
}
.shiori-badge-saved::after {
  content: "";
  width: 3px;
  height: 7px;
  margin-top: -2px;
  border: solid #fff;
  border-width: 0 2px 2px 0;
  transform: rotate(45deg);
}
.shiori-badge-error {
  background: #f4212e;
}
.shiori-sheet, .shiori-popup, .shiori-pin, .shiori-card, .shiori-toast, .shiori-banner {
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
.shiori-history > .shiori-error {
  padding: 0 16px 8px;
}
.shiori-foot {
  display: flex;
  flex: none;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  padding: 8px 12px;
  border-top: 1px solid var(--shiori-line);
  background: color-mix(in srgb, var(--shiori-text) 6%, var(--shiori-bg));
  font-size: 13px;
}
.shiori-latest, .shiori-range {
  padding: 4px 0;
  border: none;
  background: transparent;
  color: var(--shiori-sub);
  font: inherit;
  white-space: nowrap;
  cursor: pointer;
}
.shiori-latest {
  color: var(--shiori-accent);
  font-weight: 700;
}
.shiori-range-form {
  display: flex;
  flex: 1;
  gap: 8px;
  min-width: 0;
}
.shiori-range-form button {
  flex: none;
  padding: 8px 14px;
}
.shiori-gear {
  margin-left: auto;
  padding: 4px 6px;
  border: none;
  background: transparent;
  color: var(--shiori-sub);
  font-size: 18px;
  cursor: pointer;
}
.shiori-menu-item {
  padding: 10px 0;
  border: none;
  border-bottom: 1px solid var(--shiori-line);
  background: transparent;
  color: var(--shiori-text);
  font: inherit;
  text-align: left;
  cursor: pointer;
}
.shiori-danger {
  color: #f4212e;
}
.shiori-rename {
  display: flex;
  gap: 8px;
}
.shiori-rename .shiori-primary {
  flex: none;
  white-space: nowrap;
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
.shiori-card {
  padding: 12px;
  border-bottom: 1px solid var(--shiori-line);
  background: color-mix(in srgb, var(--shiori-text) 6%, var(--shiori-bg));
}
.shiori-card-box {
  border: 1px solid var(--shiori-accent);
  border-radius: 16px;
  overflow: hidden;
  background: var(--shiori-bg);
  color: var(--shiori-text);
}
.shiori-card-top {
  position: relative;
  background: color-mix(in srgb, var(--shiori-accent) 12%, transparent);
}
.shiori-card-main {
  all: unset;
  box-sizing: border-box;
  display: block;
  width: 100%;
  padding: 12px 16px;
  cursor: pointer;
}
.shiori-card-main:focus-visible, .shiori-card-more:focus-visible {
  outline: 2px solid var(--shiori-accent);
  outline-offset: -2px;
  border-radius: 16px;
}
.shiori-card-go {
  display: block;
  margin-bottom: 6px;
  color: var(--shiori-accent);
  font-weight: 800;
}
.shiori-card-main .shiori-small {
  padding-right: 96px;
}
.shiori-card-more {
  position: absolute;
  right: 8px;
  bottom: 6px;
  padding: 6px 8px;
  border: none;
  background: transparent;
  color: var(--shiori-accent);
  font: inherit;
  font-size: 13px;
  font-weight: 700;
  cursor: pointer;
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
.shiori-setup {
  display: flex;
  flex-direction: column;
  gap: 10px;
  min-height: 0;
  padding: 2px 16px 16px;
  overflow-y: auto;
  overscroll-behavior: contain;
}
.shiori-setup p {
  margin: 0;
  font-size: 13px;
  line-height: 1.55;
}
.shiori-title {
  font-size: 17px;
  font-weight: 800;
}
.shiori-step {
  display: flex;
  gap: 10px;
}
.shiori-num {
  flex: none;
  display: flex;
  align-items: center;
  justify-content: center;
  width: 22px;
  height: 22px;
  border-radius: 50%;
  background: var(--shiori-accent);
  color: #fff;
  font-size: 13px;
  font-weight: 800;
}
.shiori-step-body {
  display: flex;
  flex: 1;
  flex-direction: column;
  gap: 6px;
  min-width: 0;
}
.shiori-step-title {
  font-weight: 700;
}
.shiori-input {
  box-sizing: border-box;
  width: 100%;
  padding: 8px 10px;
  border: 1px solid var(--shiori-sub);
  border-radius: 6px;
  background: transparent;
  color: var(--shiori-text);
  font: inherit;
}
.shiori-input:focus {
  outline: 2px solid var(--shiori-accent);
  outline-offset: -1px;
}
.shiori-field {
  display: flex;
  align-items: center;
  gap: 8px;
  font-size: 13px;
  white-space: nowrap;
}
.shiori-code {
  font-family: ui-monospace, monospace;
  font-size: 13px;
  word-break: break-all;
  resize: none;
}
.shiori-code-box {
  padding: 8px 10px;
  border: 1px solid var(--shiori-line);
  border-radius: 6px;
  background: color-mix(in srgb, var(--shiori-text) 6%, var(--shiori-bg));
  user-select: all;
}
.shiori-primary, .shiori-outline, .shiori-link {
  padding: 8px 16px;
  text-align: center;
  border-radius: 9999px;
  font: inherit;
  font-weight: 700;
  cursor: pointer;
}
.shiori-primary {
  border: none;
  background: var(--shiori-accent);
  color: #fff;
}
.shiori-primary:disabled {
  opacity: .5;
  cursor: default;
}
.shiori-outline {
  border: 1px solid var(--shiori-sub);
  background: transparent;
  color: var(--shiori-text);
}
.shiori-link {
  border: none;
  background: transparent;
  color: var(--shiori-accent);
  font-size: 13px;
  font-weight: 400;
}
.shiori-error:not(:empty) {
  color: #f4212e;
  font-size: 13px;
}
.shiori-banner {
  position: fixed;
  z-index: 9998;
  box-sizing: border-box;
  padding: 12px 16px;
  border: 1px solid var(--shiori-line);
  border-radius: 16px;
  background: color-mix(in srgb, var(--shiori-text) 6%, var(--shiori-bg));
  color: var(--shiori-text);
  box-shadow: 0 4px 14px rgba(0, 0, 0, .4);
}
.shiori-banner-title {
  font-weight: 700;
}
.shiori-banner-buttons {
  display: flex;
  justify-content: flex-end;
  gap: 8px;
  margin-top: 10px;
}
.shiori-banner-buttons button {
  min-width: 88px;
}
.shiori-toast {
  position: fixed;
  z-index: 9999;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  padding: 12px 16px;
  border-radius: 8px;
  background: var(--shiori-accent, ${DEFAULT_ACCENT});
  color: #fff;
  box-shadow: 0 2px 8px rgba(0, 0, 0, .4);
}
.shiori-toast button {
  flex: none;
  padding: 0;
  border: none;
  background: transparent;
  color: inherit;
  font: inherit;
  font-weight: 700;
  text-decoration: underline;
  cursor: pointer;
}
[data-shiori-start] {
  outline: 2px solid var(--shiori-accent);
  outline-offset: -2px;
}
`
