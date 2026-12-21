import type { PerformanceFigure } from "@/features/performance/types"
import { formatNumber } from "@/features/performance/utils/format"

/** 숫자 대신 글자로 보이는 상태 — 정산 후 확정 · 협의 중 · 집계 준비 중 */
export function figureOffText(figure: PerformanceFigure | null | undefined) {
  switch (figure?.state) {
    case "PENDING_SETTLEMENT":
      return "정산 후 확정"
    case "NEGOTIATING":
      return "협의 중"
    case "NOT_AVAILABLE":
      return "집계 준비 중"
    default:
      return null
  }
}

/** 0 < n < 5 는 「5명 미만」(시안 소비자 카드) */
export function headCount(value: number) {
  return value > 0 && value < 5 ? "5명 미만" : formatNumber(value)
}

/** 부분 ÷ 전체 % (전체 0이면 0) */
export function ratio(part: number, whole: number) {
  return whole > 0 ? (part / whole) * 100 : 0
}

/** 받침이 있으면 「이」, 없으면 「가」 — 한글이 아니면 「이」 */
export function subjectJosa(word: string) {
  const code = word.charCodeAt(word.length - 1) - 0xac00
  if (code < 0 || code > 11171) return "이"
  return code % 28 === 0 ? "가" : "이"
}
