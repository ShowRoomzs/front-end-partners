import {
  INPUT_CLASS,
  INPUT_ERROR_CLASS,
} from "@/features/contracts/components/shared/styles"
import { cn } from "@/lib/utils"
import { useLayoutEffect, useRef, type InputHTMLAttributes } from "react"

interface SuffixInputProps extends Omit<
  InputHTMLAttributes<HTMLInputElement>,
  "value" | "onChange"
> {
  /** 표시 문자열 — 숫자 포맷은 호출부가 한다(천 단위 콤마 등) */
  value: string
  onChange: (raw: string) => void
  /** 시안 `.sfx-u` — %, 원, 개, 개월 */
  suffix: string
  isError?: boolean
  /** 래퍼 폭 — 기본은 부모 폭을 채운다(`.iw.w-full`) */
  wrapperClassName?: string
}

/** 시안 `.iw` — 입력 오른쪽 안에 단위가 붙은 숫자 입력 */
export default function SuffixInput(props: SuffixInputProps) {
  const {
    value,
    onChange,
    suffix,
    isError = false,
    wrapperClassName,
    className,
    ...rest
  } = props

  const inputRef = useRef<HTMLInputElement>(null)
  // 쉼표가 붙거나 빠져도 커서는 적던 자리에 — 커서 뒤 글자 수를 그대로 지킨다
  const charsAfterCaret = useRef<number | null>(null)
  useLayoutEffect(() => {
    const input = inputRef.current
    if (charsAfterCaret.current === null || !input) return
    const caret = Math.max(0, value.length - charsAfterCaret.current)
    charsAfterCaret.current = null
    if (document.activeElement === input) input.setSelectionRange(caret, caret)
  }, [value])

  return (
    <span className={cn("relative flex items-center", wrapperClassName)}>
      <input
        {...rest}
        ref={inputRef}
        value={value}
        onChange={event => {
          const { value: raw, selectionEnd } = event.target
          charsAfterCaret.current = raw.length - (selectionEnd ?? raw.length)
          onChange(raw)
        }}
        className={cn(
          INPUT_CLASS,
          "w-full pr-[26px]",
          isError && INPUT_ERROR_CLASS,
          className
        )}
      />
      <span className="pointer-events-none absolute right-[9px] text-[12px] text-sz-n-500">
        {suffix}
      </span>
    </span>
  )
}
