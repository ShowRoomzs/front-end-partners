import { ModalShell } from "@/common/components/ModalShell/ModalShell"
import Btn from "@/features/contracts/components/shared/Btn"
import { INPUT_CLASS } from "@/features/contracts/components/shared/styles"
import { cn } from "@/lib/utils"
import { useState, type FormEvent } from "react"

const FORM_ID = "password-confirm-form"

interface PasswordConfirmModalProps {
  /** 왜 묻는지 — 「영수증에 인플루언서의 주민등록번호가 들어 있어요」 */
  description: string
  submitLabel: string
  onClose: () => void
  /** 틀렸으면 칸 아래에 적을 문장, 맞으면 null */
  onSubmit: (password: string) => Promise<string | null>
}

/** 로그인 비밀번호를 다시 확인하는 창(ui-partner-13 D1a) — 주민등록번호가 든 파일을 받기 전에 연다 */
export default function PasswordConfirmModal(props: PasswordConfirmModalProps) {
  const { description, submitLabel, onClose, onSubmit } = props
  const [password, setPassword] = useState("")
  const [error, setError] = useState<string | null>(null)
  const [isPending, setIsPending] = useState(false)

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault()
    if (password === "" || isPending) return
    setIsPending(true)
    setError(await onSubmit(password))
    setIsPending(false)
  }

  return (
    <ModalShell
      isOpen
      title="비밀번호 확인"
      width={420}
      onClose={onClose}
      footer={
        <>
          <Btn variant="secondary" onClick={onClose}>
            닫기
          </Btn>
          <Btn
            variant="primary"
            type="submit"
            form={FORM_ID}
            disabled={password === "" || isPending}
          >
            {submitLabel}
          </Btn>
        </>
      }
    >
      <form id={FORM_ID} onSubmit={handleSubmit}>
        <p className="m-0 mb-3.5 text-[11px] leading-[1.6] text-sz-n-600">
          {description}
        </p>
        <div className="mb-1.5 text-[12px] font-medium text-sz-n-700">
          로그인 비밀번호<span className="text-sz-danger-text">*</span>
        </div>
        <input
          type="password"
          autoComplete="off"
          autoFocus
          aria-label="로그인 비밀번호"
          aria-invalid={error !== null}
          value={password}
          onChange={event => {
            setPassword(event.target.value)
            setError(null)
          }}
          className={cn(
            INPUT_CLASS,
            "w-full",
            error !== null && "border-sz-danger-text"
          )}
        />
        {error !== null && (
          <p
            role="alert"
            className="m-0 mt-1.5 text-[12px] text-sz-danger-text"
          >
            {error}
          </p>
        )}
      </form>
    </ModalShell>
  )
}
