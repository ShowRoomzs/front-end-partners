import type { VatReport } from "@/features/settlement/types"
import dayjs from "dayjs"

/** 부가세 신고 자료를 열 때 고르는 기간 — 신고할 차례인, 막 끝난 3개월(2026Q4) */
export function lastClosedQuarter(today = dayjs()) {
  const day = today.subtract(3, "month")
  return `${day.year()}Q${Math.floor(day.month() / 3) + 1}`
}

/** 2027Q1 → 「2027년 1 ~ 3월」 · 2027H1 → 「2027년 1 ~ 6월」 · 2027 → 「2027년 1 ~ 12월」 */
export function vatPeriodLabel(period: string) {
  const [, year, unit, order] = /^(\d{4})(?:([QH])(\d))?$/.exec(period) ?? []
  if (!year) return period
  const length = unit === "Q" ? 3 : unit === "H" ? 6 : 12
  const end = length * Number(order ?? 1)
  return `${year}년 ${end - length + 1} ~ ${end}월`
}

/** 서버는 월 × 결제수단으로 준다 — 화면은 결제수단별로 합친다 */
export function salesByMethod(sales: VatReport["sales"]) {
  const rows = new Map<
    string,
    { label: string; confirmed: number; refunded: number }
  >()
  const total = { confirmed: 0, refunded: 0 }
  for (const sale of sales) {
    const row = rows.get(sale.paymentMethod) ?? {
      label: sale.paymentMethodLabel,
      confirmed: 0,
      refunded: 0,
    }
    row.confirmed += sale.confirmedAmount
    row.refunded += sale.refundedAmount
    rows.set(sale.paymentMethod, row)
    total.confirmed += sale.confirmedAmount
    total.refunded += sale.refundedAmount
  }
  return { rows: [...rows.values()], total }
}
