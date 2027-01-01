import {
  SELECT_SM_CHEVRON_STYLE,
  SELECT_SM_CLASS,
} from "@/common/constants/selectStyle"
import { FORM_SELECT_CHEVRON_STYLE } from "@/features/contracts/constants/params"
import StatusBadge from "@/common/components/StatusBadge/StatusBadge"
import { toneToVariant } from "@/features/orders/utils/view"
import type { OrderBadgeTone } from "@/features/orders/types"
import { cn } from "@/lib/utils"
import type {
  ButtonHTMLAttributes,
  ReactNode,
  SelectHTMLAttributes,
} from "react"

/*
  시안 ui-partner-10a~10e의 원자 조각 — 주문 관리 안에서만 쓴다.
  모달·요약 박스(.modal · .msum · .mlabel …)는 공구 관리와 같은 규격이라 GbParts를 가져다 쓰고,
  주문에만 있는 조각(.cb · .act-btn · .sel-sm · .mbox …)을 여기 둔다.
*/

export function OrderBadge(props: {
  tone: OrderBadgeTone
  children: ReactNode
}) {
  return (
    <StatusBadge variant={toneToVariant(props.tone)}>
      {props.children}
    </StatusBadge>
  )
}

/** 시안 `.cb` — 15px · 1.5px 테두리. 공용 Checkbox(16px · 다른 색)와 규격이 달라 따로 둔다 */
export function Cb(props: {
  checked: boolean
  onChange: (checked: boolean) => void
  label: string
  disabled?: boolean
}) {
  const { checked, onChange, label, disabled = false } = props
  return (
    <button
      type="button"
      role="checkbox"
      aria-checked={checked}
      aria-label={label}
      disabled={disabled}
      onClick={event => {
        event.stopPropagation()
        onChange(!checked)
      }}
      className={cn(
        "inline-flex size-[15px] shrink-0 cursor-pointer items-center justify-center rounded-[4px] border-[1.5px] align-middle disabled:cursor-not-allowed disabled:opacity-50",
        checked
          ? "border-sz-accent-500 bg-sz-accent-500"
          : "border-sz-n-300 bg-white"
      )}
    >
      {checked && (
        <svg viewBox="0 0 9 9" className="size-[9px]" aria-hidden>
          <path
            d="M1 4.5L3.3 7L8 1.5"
            stroke="#fff"
            strokeWidth="1.6"
            fill="none"
          />
        </svg>
      )}
    </button>
  )
}

/** 시안 `.act-btn` — 목록 관리 열의 26px 버튼(11px/500 · 좌우 11) */
export function ActBtn(
  props: ButtonHTMLAttributes<HTMLButtonElement> & { primary?: boolean }
) {
  const { primary = false, className, type = "button", ...rest } = props
  return (
    <button
      type={type}
      {...rest}
      className={cn(
        "inline-flex h-[26px] cursor-pointer items-center justify-center whitespace-nowrap rounded-[6px] border px-[11px] text-[11px] font-medium",
        "disabled:cursor-not-allowed disabled:border-sz-n-200 disabled:bg-sz-n-100 disabled:text-sz-n-400",
        primary
          ? "border-sz-accent-500 bg-sz-accent-500 text-white hover:border-sz-accent-600 hover:bg-sz-accent-600"
          : "border-sz-n-300 bg-white text-sz-n-700 hover:border-sz-n-400 hover:bg-sz-n-100",
        className
      )}
    />
  )
}

/** 목록 · 표 안 셀렉트 — 시안 `.sel-sm` */
export function SelectSm(props: SelectHTMLAttributes<HTMLSelectElement>) {
  const { className, style, ...rest } = props
  return (
    <select
      {...rest}
      style={{ ...SELECT_SM_CHEVRON_STYLE, ...style }}
      className={cn(SELECT_SM_CLASS, className)}
    />
  )
}

/** 표 안 입력 셀렉트 — 시안 `.gsel`(30px · 갈매기표 · 꺼지면 화살표 없음) */
export function GridSelect(props: SelectHTMLAttributes<HTMLSelectElement>) {
  const { className, style, disabled, ...rest } = props
  return (
    <select
      {...rest}
      disabled={disabled}
      style={{
        ...(!disabled && {
          ...FORM_SELECT_CHEVRON_STYLE,
          backgroundPosition: "right 8px center",
        }),
        ...style,
      }}
      className={cn(
        "h-[30px] w-full cursor-pointer appearance-none rounded-[6px] border border-sz-n-300 bg-white pl-2 pr-6 text-[12px] text-sz-n-900 outline-none focus:border-sz-accent-500 focus:ring-[3px] focus:ring-sz-accent-50 disabled:cursor-not-allowed disabled:border-sz-n-200 disabled:bg-sz-n-100 disabled:text-sz-n-500 disabled:opacity-100",
        className
      )}
    />
  )
}

/** 시안 `.sort` — 정렬 표시 ▼(켜지면 액센트) */
export function SortMark(props: { active?: boolean }) {
  return (
    <span
      aria-hidden
      className={cn(
        "ml-[3px] text-[8px]",
        props.active ? "text-sz-accent-600" : "text-sz-n-400"
      )}
    >
      ▼
    </span>
  )
}

/** 시안 `.t-note` — 셀 안 보조 줄 */
export function TNote(props: { children: ReactNode; className?: string }) {
  return (
    <span
      className={cn(
        "mt-[3px] block text-[11px] text-sz-n-600",
        props.className
      )}
    >
      {props.children}
    </span>
  )
}

/** 시안 `.dcount` — 구매확정 D-N */
export function DCount(props: {
  days: number
  label?: string
  small?: boolean
}) {
  const { days, label, small = false } = props
  return (
    <span className="inline-flex items-baseline gap-1.5">
      <span
        className={cn(
          "font-semibold tabular-nums text-sz-accent-600",
          small ? "text-[15px]" : "text-[19px]"
        )}
      >
        D-{days}
      </span>
      {label && <span className="text-[11px] text-sz-n-500">{label}</span>}
    </span>
  )
}
