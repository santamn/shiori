const CONTINUE_ROW = 'shiori:continueRow'

let continues = sessionStorage.getItem(CONTINUE_ROW) === '1'
sessionStorage.removeItem(CONTINUE_ROW)
let jumping = false

export const rowContinues = (): boolean => continues
export const continueRow = (): void => {
  continues = true
}
export const endRow = (): void => {
  continues = false
}

export const isJumping = (): boolean => jumping
export const beginJump = ({ keepRow = false }: { readonly keepRow?: boolean } = {}): void => {
  jumping = true
  if (keepRow) sessionStorage.setItem(CONTINUE_ROW, '1')
}
export const endJump = (): void => {
  jumping = false
}

// この画面の一覧で読み始めたときの周番号。別の端末が「最新に戻る」を押すと、一覧の位置は古い周のものになる
let round: number | undefined

export const pageRound = (): number | undefined => round
export const joinRound = (next: number): void => {
  round = next
}
