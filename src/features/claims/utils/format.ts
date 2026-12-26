import type { StatusBadgeVariant } from "@/common/components/StatusBadge/StatusBadge"
import { parseServerDateTime } from "@/common/utils/formatDate"
import type { BadgeTone, ClaimListItem } from "@/features/claims/types"

/** 목록 셀용 「08.22 14:10」 */
export function formatMonthDayTime(date: string | null) {
  return date ? parseServerDateTime(date).format("MM.DD HH:mm") : "—"
}

/** 「08.22」 */
export function formatMonthDay(date: string | null) {
  return date ? parseServerDateTime(date).format("MM.DD") : "—"
}

/** 상세용 「2026.08.22 14:10」 */
export function formatFullDateTime(date: string | null) {
  return date ? parseServerDateTime(date).format("YYYY.MM.DD HH:mm") : "—"
}

/** 「17,800원」 */
export function formatWon(amount: number) {
  return `${amount.toLocaleString("ko-KR")}원`
}

/** 송장번호는 숫자만 받는다 — 공백·하이픈은 서버도 지우지만 입력 중에 미리 걷어 대조를 쉽게 한다 */
export function digitsOnly(value: string) {
  return value.replace(/[^0-9]/g, "")
}

const TONE_VARIANT: Record<BadgeTone, StatusBadgeVariant> = {
  NEUTRAL: "neutral",
  INFO: "info",
  WARNING: "warning",
  SUCCESS: "success",
  DANGER: "danger",
}

/**
 * 반품·교환 단계 배지 색 — 서버 `statusTone`(지금은 전부 NEUTRAL · DS v1.4 「반품·교환 진행 상태는 중립」 예외)을
 * 따르고, 시안 11 rev.6에서 색이 정해진 둘만 덧붙인다: 재발송 대기 = 정보 · 환불 완료 · 교환 완료 = 성공.
 */
export function claimStageVariant(
  row: Pick<ClaimListItem, "statusTone" | "status" | "outcome">
): StatusBadgeVariant {
  if (row.outcome?.code === "REFUNDED" || row.outcome?.code === "EXCHANGED") {
    return "success"
  }
  if (row.outcome) return "neutral"
  if (row.status === "RESHIP_READY") return "info"
  return TONE_VARIANT[row.statusTone] ?? "neutral"
}

/** 배송비 금액 — 빠지는 값은 앞에 −. 0원은 부호 없이 */
export function minusWon(amount: number) {
  return amount > 0
    ? `−${amount.toLocaleString("ko-KR")}원`
    : `${amount.toLocaleString("ko-KR")}원`
}
