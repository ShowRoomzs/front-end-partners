import type { ReactNode } from "react"

/*
  정산 조정 요청 모달(C1)의 계산 표 부품 — 시안 `.mtab` · `.mnote`.
  상세 화면 카드는 K3 틀(common/components/DetailLayout)로 옮겼다.
*/

/** 시안 `.mnote` — 셀 안 보조 줄 */
export function MNote({ children }: { children: ReactNode }) {
  return (
    <span className="mt-0.5 block text-[11px] font-normal text-sz-n-500 normal-nums">
      {children}
    </span>
  )
}

/** 시안 `.mtab` — 보조 행 · 셀 · 금액 칸 */
export const MTAB_TBODY = "[&>tr:first-child>td]:border-t-0"
export const MTAB_ROW = "text-sz-n-600 [&>td]:border-t [&>td]:border-sz-n-100"
export const MTAB_CELL = "px-3 py-2.5"
export const MTAB_AMOUNT = "px-3 py-2.5 text-right tabular-nums text-sz-n-900"
