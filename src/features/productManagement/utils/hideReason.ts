import type {
  ProductDetailResponse,
  ProductHideReasonType,
} from "@/features/productManagement/services/productService"

/**
 * 처리한 사람 표시 — 운영팀 담당자 이름 · 이메일은 보이지 않고 「운영팀」으로(04 rev.34 ②).
 * 서버는 미진열(HIDDEN)엔 운영자 이메일, 그 밖엔 「{이름} 운영자」를 준다. 브랜드 쪽 이름은 그대로 둔다.
 */
export function displayActor(name: string | null, isAdminAction: boolean) {
  if (!name) return isAdminAction ? "운영팀" : null
  if (isAdminAction || name.includes("@") || name.endsWith("운영자")) {
    return "운영팀"
  }
  return name
}

export interface HideReasonView {
  reasonType: ProductHideReasonType
  detail: string | null
  at: string | null
  actor: string | null
}

/**
 * 미진열 사유를 뽑아낸다.
 *
 * ⚠️ 서버의 `latestHideInfo`는 **displayStatus가 HIDDEN일 때만** 채워진다
 * (ProductProcessingHistoryService.getLatestHideInfo). 브랜드 요청으로 내려간
 * HIDE_REQUEST 상태에서는 항상 null이라, 그 경우엔 처리 이력에서 직접 찾아야 한다.
 */
export function resolveHideReason(
  detail: ProductDetailResponse
): HideReasonView | null {
  if (
    detail.displayStatus !== "HIDDEN" &&
    detail.displayStatus !== "HIDE_REQUEST"
  ) {
    // 재검토 대기는 "브랜드의 정보 수정"이 트리거라 새로 지적된 사유가 없다(§11-11)
    return null
  }

  if (detail.latestHideInfo) {
    const info = detail.latestHideInfo
    return {
      reasonType: info.hideReasonType,
      detail: info.hideDetail,
      at: info.hiddenAt,
      actor: displayActor(
        info.processorName,
        info.hideReasonType !== "BRAND_REQUEST"
      ),
    }
  }

  const fromHistory = (detail.processingHistory ?? []).find(
    item =>
      item.historyType === "HIDE_REQUESTED" || item.historyType === "HIDDEN"
  )
  if (!fromHistory) {
    return null
  }

  return {
    reasonType: fromHistory.hideReason?.reasonType ?? "BRAND_REQUEST",
    detail: fromHistory.hideReason?.detail ?? null,
    at: fromHistory.createdAt,
    actor: displayActor(
      fromHistory.processorName,
      fromHistory.historyType === "HIDDEN"
    ),
  }
}
