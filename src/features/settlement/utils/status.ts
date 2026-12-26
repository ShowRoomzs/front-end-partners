import type { StatusBadgeVariant } from "@/common/components/StatusBadge/StatusBadge"
import type {
  SettlementDetail,
  SettlementListItem,
  SettlementStatus,
} from "@/features/settlement/types"

/**
 * 브랜드 화면에 보이는 정산 상태(Y-14 · Y-17 · 시안 13 rev.17).
 *
 * - 상태 이름은 목록과 상세가 같다: 정산 확인 중 · 조정 협의 · 지급 예정 · 지급 실패 · 지급 완료
 * - 서버 `status`가 이미 **브랜드 몫 지급 결과** 기준이다(1220 1단계 `SettlementPartyViews.viewerStatus`) —
 *   인플루언서 몫만 실패하면 `PAID`라 화면은 다시 고르지 않는다
 * - 「지급 예정」은 정보색(파랑) — 서버 톤 NEUTRAL을 화면이 바꾼다(DS v1.4 상태 배지 사전 · 정상 대기 = 정보)
 * - 「지급 실패」만 위험색
 */
export type SettlementView =
  | "REVIEWING"
  | "ADJUSTING"
  | "SCHEDULED"
  | "PAID"
  | "FAILED"

const VIEW_OF_STATUS: Record<SettlementStatus, SettlementView> = {
  REVIEWING: "REVIEWING",
  ADJUSTING: "ADJUSTING",
  PAYOUT_SCHEDULED: "SCHEDULED",
  PAID: "PAID",
  PAYOUT_FAILED: "FAILED",
}

const VIEW_LABEL: Record<SettlementView, string> = {
  REVIEWING: "정산 확인 중",
  ADJUSTING: "조정 협의",
  SCHEDULED: "지급 예정",
  PAID: "지급 완료",
  FAILED: "지급 실패",
}

const VIEW_VARIANT: Record<SettlementView, StatusBadgeVariant> = {
  REVIEWING: "info",
  ADJUSTING: "warning",
  SCHEDULED: "info",
  PAID: "success",
  FAILED: "danger",
}

export function brandPayoutOf(detail: SettlementDetail) {
  return detail.payouts?.find(payout => payout.payee === "BRAND") ?? null
}

export function creatorPayoutOf(detail: SettlementDetail) {
  return detail.payouts?.find(payout => payout.payee === "CREATOR") ?? null
}

export function detailView(detail: SettlementDetail): SettlementView {
  return VIEW_OF_STATUS[detail.status]
}

export function listView(row: SettlementListItem): SettlementView {
  return VIEW_OF_STATUS[row.status]
}

export function viewLabel(view: SettlementView) {
  return VIEW_LABEL[view]
}

export function viewVariant(view: SettlementView) {
  return VIEW_VARIANT[view]
}
