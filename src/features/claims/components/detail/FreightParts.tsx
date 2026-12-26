import type { ReactNode } from "react"

/** 시안 `.rf-charge` — 폼 아래 금액 줄 묶음 */
export function ChargeLines({ children }: { children: ReactNode }) {
  return (
    <div className="mt-3.5 border-t border-sz-n-100 pt-2.5">{children}</div>
  )
}

/** 금액 한 줄 — 이름 120 · 금액 90 · 근거 한 줄 */
export function ChargeLine(props: {
  label: string
  amount: ReactNode
  note?: ReactNode
  /** 마지막 합계 줄 */
  total?: boolean
}) {
  const { label, amount, note, total = false } = props
  return (
    <div className="grid grid-cols-[120px_minmax(90px,auto)_minmax(0,1fr)] items-baseline gap-2.5 py-[3px] text-[12px]">
      <span className={total ? "font-semibold text-sz-n-900" : "text-sz-n-600"}>
        {label}
      </span>
      <b className="text-right font-semibold tabular-nums text-sz-n-900">
        {amount}
      </b>
      {note ? <span className="text-[11px] text-sz-n-500">{note}</span> : null}
    </div>
  )
}
