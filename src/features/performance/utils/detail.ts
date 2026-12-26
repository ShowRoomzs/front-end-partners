import type {
  PerformanceDetail,
  PerformanceFigure,
} from "@/features/performance/types"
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

/**
 * 패널 문장 · 단계에 쓰는 세부 단계 — 화면 상태 3종은 서버 `stage`, 그 안의 구분은 정산 연결 값으로 읽는다
 * (옛 `status` 6종은 서버가 한 배포 동안만 남겨 쓰지 않는다).
 * - 집계 중: 정산이 아직 없으면 주문 처리(COLLECTING) · 있으면 정산 확인 기간(REVIEWING)
 * - 정산 완료: 지급 완료(PAID · 지급 시각 있음) · 지급 예정(SCHEDULED) · 그 밖(지급 실패 등 — 지급 여부는 정산 관리에서)
 */
export type PerformancePhase =
  | "COLLECTING"
  | "REVIEWING"
  | "ADJUSTING"
  | "SCHEDULED"
  | "PAID"
  | "SETTLED"

export function phaseOf(detail: PerformanceDetail): PerformancePhase {
  const settlement = detail.settlement
  switch (detail.stage) {
    case "AGGREGATING":
      return settlement ? "REVIEWING" : "COLLECTING"
    case "ADJUSTING":
      return "ADJUSTING"
    default:
      if (settlement?.status === "PAID" && settlement.paidAt) return "PAID"
      if (settlement?.status === "PAYOUT_SCHEDULED") return "SCHEDULED"
      return "SETTLED"
  }
}
