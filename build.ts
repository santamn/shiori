import pkg from './package.json'

const SCRIPT_URL = 'https://raw.githubusercontent.com/santamn/shiori/main/dist/shiori.user.js'

const banner = `// ==UserScript==
// @name         栞
// @namespace    https://github.com/santamn/shiori
// @version      ${pkg.version}
// @match        https://x.com/*
// @grant        GM_getValue
// @grant        GM_setValue
// @grant        GM_addStyle
// @grant        GM_xmlhttpRequest
// @connect      api.github.com
// @noframes
// @downloadURL  ${SCRIPT_URL}
// @updateURL    ${SCRIPT_URL}
// ==/UserScript==
`

const result = await Bun.build({
  entrypoints: ['src/main.ts'],
  outdir: 'dist',
  naming: 'shiori.user.js',
  format: 'iife',
  target: 'browser',
  banner,
})
if (!result.success) throw new AggregateError(result.logs, 'ビルドに失敗しました')
