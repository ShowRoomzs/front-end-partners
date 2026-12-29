import type { ReactNode } from "react"

type FormFieldProps = {
  /** 문자열 외에 필수(*)·선택 표기를 섞은 노드도 받는다 */
  label: ReactNode
  htmlFor?: string
  /** RHF 등에서 온 에러 메시지 */
  error?: string
  /** blur/조작 전에는 에러를 감추기 위해 호출부가 제어 (기본 true) */
  showError?: boolean
  /** 라벨과 컨트롤 사이 도움말(placeholder 보조 설명 등) */
  help?: string
  children: ReactNode
}

// label + 컨트롤(children) + 인라인 에러 1세트. 세로 배치(스펙 auth 카드 레이아웃).
export function FormField({
  label,
  htmlFor,
  error,
  showError = true,
  help,
  children,
}: FormFieldProps) {
  const visible = showError && !!error
  return (
    <div className="mb-[18px]">
      <label
        htmlFor={htmlFor}
        className="mb-[7px] block text-[13px] font-medium text-sz-n-700"
      >
        {label}
      </label>
      <div className="relative flex items-center">{children}</div>
      {help && !visible && (
        <p className="mt-1.5 break-keep text-[12px] leading-[1.6] text-sz-n-500">
          {help}
        </p>
      )}
      {visible && (
        <p
          role="alert"
          className="mt-1.5 break-keep text-[12px] leading-[1.6] text-sz-danger-text"
        >
          {error}
        </p>
      )}
    </div>
  )
}
