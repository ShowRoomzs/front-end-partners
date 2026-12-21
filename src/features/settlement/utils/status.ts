import type { StatusBadgeVariant } from "@/common/components/StatusBadge/StatusBadge"
import type {
  SettlementDetail,
  SettlementListItem,
  SettlementPayout,
} from "@/features/settlement/types"

/**
 * 브랜드 화면에 보이는 정산 상태(Y-14 · Y-17 · 시안 13 rev.16).
 *
 * - 상태 이름은 목록과 상세가 같다: 정산 확인 중 · 조정 협의 · 지급 예정 · 지급 실패 · 지급 완료
 * - 「지급 예정」은 정보색(파랑) — 서버 톤 NEUTRAL을 화면이 바꾼다(DS v1.4 상태 배지 사전 · 정상 대기 = 정보)
 * - 「지급 실패」만 위험색이고 **브랜드 몫이 실패했을 때만** 쓴다. 서버는 인플루언서 몫만 실패해도
 *   정산 전체를 PAYOUT_FAILED(「분배 실패」)로 내리므로, 브랜드 몫 결과로 다시 고른다:
 *   브랜드 몫이 나갔으면 「지급 완료」 · 아직 예정이면 「지급 예정」 · 실패면 「지급 실패」
 */
export type SettlementView =
  | "REVIEWING"
  | "ADJUSTING"
  | "SCHEDULED"
  | "PAID"
  | "FAILED"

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

function viewOfBrandPayout(payout: SettlementPayout | null): SettlementView {
  if (!payout) return "FAILED"
  if (payout.status === "FAILED") return "FAILED"
  if (payout.status === "PAID") return "PAID"
  return "SCHEDULED"
}

export function detailView(detail: SettlementDetail): SettlementView {
  switch (detail.status) {
    case "REVIEWING":
      return "REVIEWING"
    case "ADJUSTING":
      return "ADJUSTING"
    case "PAYOUT_SCHEDULED":
      return "SCHEDULED"
    case "PAID":
      return "PAID"
    case "PAYOUT_FAILED":
      return viewOfBrandPayout(brandPayoutOf(detail))
  }
}

/** 목록 행 — 분배 실패라도 브랜드 몫 지급일(`schedule`)이 있으면 그 결과로 보인다 */
export function listView(row: SettlementListItem): SettlementView {
  switch (row.status) {
    case "REVIEWING":
      return "REVIEWING"
    case "ADJUSTING":
      return "ADJUSTING"
    case "PAYOUT_SCHEDULED":
      return "SCHEDULED"
    case "PAID":
      return "PAID"
    case "PAYOUT_FAILED":
      if (row.schedule.kind === "PAID") return "PAID"
      if (row.schedule.kind === "PAYOUT_DUE") return "SCHEDULED"
      return "FAILED"
  }
}

export function viewLabel(view: SettlementView) {
  return VIEW_LABEL[view]
}

export function viewVariant(view: SettlementView) {
  return VIEW_VARIANT[view]
}
