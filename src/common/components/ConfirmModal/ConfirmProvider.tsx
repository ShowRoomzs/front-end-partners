import { useState, useCallback, useEffect, type ReactNode } from "react"
import ConfirmModal from "./ConfirmModal"
import { registerConfirmHandler, type ConfirmState } from "./confirm"

const ConfirmProvider = (props: { children: ReactNode }) => {
  const { children } = props

  const [state, setState] = useState<ConfirmState>({
    isOpen: false,
    title: "",
    content: "",
    type: "default",
    cancelText: "닫기",
    confirmText: "확인",
    framed: false,
    resolve: null,
  })

  useEffect(() => {
    registerConfirmHandler(setState)
  }, [])

  const handleCancel = useCallback(() => {
    setState(prev => {
      prev.resolve?.(false)
      return { ...prev, isOpen: false, resolve: null }
    })
  }, [])

  const handleConfirm = useCallback(() => {
    setState(prev => {
      prev.resolve?.(true)
      return { ...prev, isOpen: false, resolve: null }
    })
  }, [])

  return (
    <>
      {children}
      <ConfirmModal
        isOpen={state.isOpen}
        type={state.type}
        title={state.title}
        content={state.content}
        cancelText={state.cancelText}
        confirmText={state.confirmText}
        framed={state.framed}
        onCancel={handleCancel}
        onConfirm={handleConfirm}
      />
    </>
  )
}

export default ConfirmProvider
