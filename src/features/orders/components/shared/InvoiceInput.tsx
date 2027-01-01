import {
  formatTrackingNumber,
  sanitizeTrackingNumber,
} from "@/features/orders/utils/view"
import { cn } from "@/lib/utils"

/**
 * 시안 `.gfield` · `.ginp` — 표 안 송장번호 칸. 네 자리씩 띄워 보여주고 값은 숫자만 넘긴다.
 * 오류는 칸 안 「!」에 마우스를 올리면 읽는다 — 줄 높이가 늘지 않는다(10b A2c).
 */
export default function InvoiceInput(props: {
  label: string
  value: string
  onChange?: (value: string) => void
  onBlur?: () => void
  placeholder?: string
  /** 칸 안 「!」 말풍선으로 읽는 오류 */
  error?: string | null
  /** 오류 글을 칸 밖에 적을 때 테두리만 바꾼다 */
  invalid?: boolean
  onEnter?: () => void
  disabled?: boolean
  className?: string
}) {
  const {
    label,
    value,
    onChange,
    onBlur,
    placeholder,
    error,
    invalid = Boolean(error),
    onEnter,
    disabled = false,
    className,
  } = props

  return (
    <span className="relative block">
      <input
        aria-label={label}
        aria-invalid={invalid}
        inputMode="numeric"
        placeholder={placeholder}
        value={value ? formatTrackingNumber(value) : ""}
        disabled={disabled}
        onClick={event => event.stopPropagation()}
        onChange={event => {
          const input = event.target
          const digits = sanitizeTrackingNumber(input.value)
          // 가운데를 고칠 때 띄어쓰기 때문에 커서가 끝으로 튀지 않게 숫자 기준 자리를 되돌린다
          const before = sanitizeTrackingNumber(
            input.value.slice(0, input.selectionStart ?? input.value.length)
          ).length
          onChange?.(digits)
          requestAnimationFrame(() => {
            const caret =
              before + (before > 0 ? Math.floor((before - 1) / 4) : 0)
            input.setSelectionRange(caret, caret)
          })
        }}
        onBlur={onBlur}
        onKeyDown={event => {
          if (event.key === "Enter") {
            onEnter?.()
          }
        }}
        className={cn(
          "h-[30px] w-full rounded-[6px] border bg-white px-[9px] text-[12px] tabular-nums text-sz-n-900 outline-none placeholder:text-sz-n-400 focus:ring-[3px] focus:ring-sz-accent-50 disabled:cursor-not-allowed disabled:border-sz-n-200 disabled:bg-sz-n-100 disabled:text-sz-n-500",
          invalid
            ? "border-sz-danger-text"
            : "border-sz-n-300 focus:border-sz-accent-500",
          error && "pr-7",
          className
        )}
      />
      {error && (
        <span
          role="alert"
          tabIndex={0}
          aria-label={error}
          onClick={event => event.stopPropagation()}
          className="group/tip absolute right-[7px] top-1/2 flex size-[15px] -translate-y-1/2 cursor-help items-center justify-center rounded-full bg-sz-danger-text text-[10px] font-bold text-white outline-none"
        >
          !
          <span className="pointer-events-none absolute -right-1 bottom-[calc(100%+6px)] z-10 hidden w-max max-w-[320px] whitespace-normal rounded-[6px] bg-sz-n-900 px-2 py-[5px] text-[11px] font-normal text-white group-hover/tip:block group-focus/tip:block">
            {error}
          </span>
        </span>
      )}
    </span>
  )
}
