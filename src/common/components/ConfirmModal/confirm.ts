import type { ReactNode } from "react"
import type { ConfirmType } from "./ConfirmModal"

export interface ConfirmOptions {
  title: string
  content: ReactNode
  type?: ConfirmType
  cancelText?: string
  confirmText?: string
  /** 머리 · 바닥 줄이 있는 창(시안 `.modal.sm` 420px) — 기본은 줄 없는 작은 확인창 */
  framed?: boolean
}

export interface ConfirmState extends Required<ConfirmOptions> {
  isOpen: boolean
  resolve: ((value: boolean) => void) | null
}

export let setConfirmState: ((state: ConfirmState) => void) | null = null

export const registerConfirmHandler = (
  handler: (state: ConfirmState) => void
) => {
  setConfirmState = handler
}

export const confirm = (options: ConfirmOptions): Promise<boolean> => {
  return new Promise(resolve => {
    if (!setConfirmState) {
      console.error("ConfirmProvider not found")
      resolve(false)
      return
    }

    setConfirmState({
      isOpen: true,
      title: options.title,
      content: options.content,
      type: options.type ?? "default",
      cancelText: options.cancelText ?? "닫기",
      confirmText: options.confirmText ?? "확인",
      framed: options.framed ?? false,
      resolve,
    })
  })
}
