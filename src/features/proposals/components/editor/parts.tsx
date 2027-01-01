import {
  CHECKBOX_CLASS,
  ERR_CLASS,
  HINT_CLASS,
  INPUT_CLASS,
  INPUT_ERROR_CLASS,
  TEXTAREA_CLASS,
} from "@/features/contracts/components/shared/styles"
import type { ProposalSectionKey } from "@/features/proposals/utils/validate"
import { sectionAnchorId } from "@/features/proposals/utils/editor"
import { cn } from "@/lib/utils"
import type { InputHTMLAttributes, ReactNode } from "react"

/**
 * 시안 `.pe-card` — 머리(번호 = 문서 섹션 번호 · 제목) + 본문.
 */
export function EditorCard(props: {
  section: ProposalSectionKey
  no?: number
  title: string
  children: ReactNode
}) {
  const { section, no, title, children } = props
  return (
    <section
      id={sectionAnchorId(section)}
      className="scroll-mt-4 rounded-[8px] border border-sz-n-200 bg-white"
    >
      <div className="flex items-center rounded-t-[8px] border-b border-sz-n-200 bg-sz-n-50 px-4 py-[11px] text-[13px] font-semibold text-sz-n-900">
        <span className="flex items-center gap-2">
          {no !== undefined && (
            <i className="inline-flex size-5 items-center justify-center rounded-[4px] bg-sz-accent-500 text-[11.5px] font-bold not-italic tabular-nums text-white">
              {no}
            </i>
          )}
          {title}
        </span>
      </div>
      <div className="p-4">{children}</div>
    </section>
  )
}

/** 시안 `.pe-row` — 라벨 140px + 값 */
export function Row(props: {
  label: string
  required?: boolean
  readOnly?: boolean
  children: ReactNode
}) {
  const { label, required, readOnly, children } = props
  return (
    <div className="flex gap-3 border-b border-sz-n-100 py-2.5 text-[12px] first:pt-0 last:border-b-0 last:pb-0">
      <div
        className={cn("w-[140px] shrink-0 text-sz-n-500", !readOnly && "pt-2")}
      >
        {label}
        {required && <span className="ml-0.5 text-sz-danger-text">*</span>}
      </div>
      <div className="min-w-0 flex-1 text-sz-n-900">{children}</div>
    </div>
  )
}

export function Hint(props: { children: ReactNode; className?: string }) {
  return (
    <div
      className={cn(
        HINT_CLASS,
        "[&_b]:font-semibold [&_b]:text-sz-n-700",
        props.className
      )}
    >
      {props.children}
    </div>
  )
}

export function Err(props: { children?: ReactNode }) {
  if (!props.children) return null
  return <div className={ERR_CLASS}>{props.children}</div>
}

/** 글자 수가 붙는 한 줄 입력 — 시안 `.pe-iw` + `.c` */
export function CountInput(
  props: Omit<InputHTMLAttributes<HTMLInputElement>, "value" | "onChange"> & {
    value: string
    onChange: (value: string) => void
    maxLength: number
    isError?: boolean
  }
) {
  const { value, onChange, maxLength, isError, className, ...rest } = props
  return (
    <span className="relative flex items-center">
      <input
        {...rest}
        value={value}
        maxLength={maxLength}
        onChange={event => onChange(event.target.value)}
        className={cn(
          INPUT_CLASS,
          "w-full pr-[72px] disabled:border-sz-n-200 disabled:text-sz-n-400",
          isError && INPUT_ERROR_CLASS,
          className
        )}
      />
      <span className="pointer-events-none absolute right-[11px] text-[11px] tabular-nums text-sz-n-400">
        {value.length} / {maxLength}
      </span>
    </span>
  )
}

/** 글자 수가 붙는 여러 줄 입력 — 시안 `.pe-ta` + `.pe-cnt` */
export function CountTextarea(props: {
  value: string
  onChange: (value: string) => void
  maxLength: number
  placeholder?: string
  hint?: ReactNode
  /** 오류 글 — 칸 바로 아래, 글자 수 위 */
  error?: string
  minHeight?: number
  ariaLabel: string
}) {
  const {
    value,
    onChange,
    maxLength,
    placeholder,
    hint,
    error,
    minHeight,
    ariaLabel,
  } = props
  return (
    <>
      <textarea
        aria-label={ariaLabel}
        value={value}
        maxLength={maxLength}
        placeholder={placeholder}
        onChange={event => onChange(event.target.value)}
        className={cn(TEXTAREA_CLASS, "block", error && INPUT_ERROR_CLASS)}
        style={minHeight ? { minHeight } : undefined}
      />
      <Err>{error}</Err>
      <div className="mt-[5px] flex justify-between gap-3">
        <div className="text-[11px] leading-[1.55] text-sz-n-500">{hint}</div>
        <span className="whitespace-nowrap text-[11px] tabular-nums text-sz-n-400">
          {value.length} / {maxLength}
        </span>
      </div>
    </>
  )
}

/** 시안 `.pe-chk` — 네모 체크 + 글자 */
export function Check(props: {
  checked: boolean
  onChange?: (checked: boolean) => void
  disabled?: boolean
  children: ReactNode
}) {
  const { checked, onChange, disabled, children } = props
  return (
    <label
      className={cn(
        "inline-flex h-8 cursor-pointer items-center gap-1.5 text-[13px] text-sz-n-900",
        disabled && "cursor-default"
      )}
    >
      <input
        type="checkbox"
        className={CHECKBOX_CLASS}
        checked={checked}
        disabled={disabled}
        onChange={event => onChange?.(event.target.checked)}
      />
      {children}
    </label>
  )
}
