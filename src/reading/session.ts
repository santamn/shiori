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
