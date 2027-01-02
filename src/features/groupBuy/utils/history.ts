import type {
  GroupBuyActorType,
  GroupBuyEventType,
  GroupBuyHistoryEntry,
} from "@/features/groupBuy/types"
import { type Detail, md } from "@/features/groupBuy/utils/view"
import type { SettlementDetail } from "@/features/settlement/types"

/*
  이력 문구 — 서버는 이벤트 코드와 부가 문구(detail)만 내리고 문장은 FE가 짓는다.
  시안 09 B1~B7a의 이력 문장을 따른다.
*/
const EVENT_LABEL: Record<GroupBuyEventType, string> = {
  CREATED: "공구 생성 · 계약 조건 상속",
  STOCK_CONFIRMED: "최소 준비 물량 확보 확인",
  POST_SUBMITTED: "인플루언서 게시물 등록 · 오픈 승인 요청",
  OPEN_APPROVED: "운영팀 오픈 승인 · 준비 완료",
  OPEN_REJECTED: "오픈 승인 반려",
  READY: "준비 조건 충족 · 준비 완료",
  OPENED: "공구 시작 · 게시물 노출",
  POST_HIDDEN: "운영팀 게시물 노출 중지",
  POST_UNHIDDEN: "게시물 노출 재개",
  EXTENSION_REQUESTED: "기간 연장 요청 발송",
  EXTENSION_ACCEPTED: "연장 수락",
  EXTENSION_REJECTED: "연장 거절 · 결과 알림 수신",
  EXTENSION_EXPIRED: "연장 요청 기간 만료 자동 거절",
  EARLY_CLOSE_REQUESTED: "공구 조기 마감 요청",
  EARLY_CLOSE_REJECTED: "조기 마감 요청 반려 · 결과 알림 수신",
  EARLY_CLOSED: "조기 마감 승인 · 공구 종료",
  SUSPENSION_REQUESTED: "공구 중단 요청",
  SUSPENSION_REJECTED: "중단 요청 반려 · 결과 알림 수신",
  SUSPENDED: "운영팀 중단 승인 · 게시물 내려감",
  SUSPENSION_NOTICED: "중단 예고 수신",
  APPEAL_SUBMITTED: "의견 제출",
  SUSPENSION_WITHDRAWN: "중단 예고 철회",
  SUSPENDED_BY_ADMIN: "운영팀 중단 · 게시물 내려감",
  // 시안 B7a(제17조③ 긴급 집행)도 사전통지 집행과 같은 문구다
  SUSPENDED_EMERGENCY: "운영팀 중단 · 게시물 내려감",
  // 계약 해지로 오픈 전 종결(기-05) — 해지 요청 · 철회는 계약 이력이라 여기 오지 않는다
  TERMINATED_BY_CONTRACT: "계약 해지 · 공구 종료 · 게시물 비공개",
  ENDED: "공구 종료 · 게시물 노출 종료",
  // rev.5(10-06)에 이슈 개설 · 이행 확인은 폐기됐다 — 그 전에 남은 이력을 읽을 때만 쓴다
  ISSUE_OPENED: "이슈 개설",
  FULFILLMENT_CONFIRMED: "계약 이행 확인 — 이행",
  FULFILLMENT_DISPUTED: "계약 이행 확인 — 미이행 · 정산 보류",
  FULFILLMENT_AUTO_CONFIRMED: "계약 이행 확인 — 무응답 자동 이행",
  FULFILLMENT_AGREED: "이행 이슈 합의 종료",
  FULFILLMENT_RESOLVED: "정산 보류 해제",
  SALES_FINALIZED: "정산 확정 · 실적 확정",
  SETTLED: "이체 완료 · 지급",
}

/** 공구가 열리기 전에만 보이는 이력 */
const PREPARING_EVENTS = new Set<GroupBuyEventType>([
  "STOCK_CONFIRMED",
  "POST_SUBMITTED",
])

/** 운영자·시스템은 이름 스냅샷이 없다 — 호칭은 FE가 고른다 */
function actorName(entry: GroupBuyHistoryEntry): string {
  const fallback: Record<GroupBuyActorType, string> = {
    SELLER: "브랜드",
    CREATOR: "인플루언서",
    ADMIN: "운영팀",
    SYSTEM: "시스템",
  }
  if (entry.actorType === "ADMIN" || entry.actorType === "SYSTEM") {
    return fallback[entry.actorType]
  }
  return entry.actorDisplayName ?? fallback[entry.actorType]
}

/**
 * 패널 이력(최신이 위 · 시안 `.ck-hist`) — 「08.16 17:40 · 글로우 지민」.
 * 해지 요청은 계약 이력이라 공구 이력에 없다 — 검토 중(B3r)이면 요청 정보로 한 줄을 더한다.
 * 주문 완료 · 정산 생성 · 조정 요청도 정산 쪽 일이라 정산 상세의 시각으로 더한다(B5a · B5f · B6).
 */
export function toPanelHistory(
  detail: Detail,
  brandName: string,
  settlement: SettlementDetail | null
) {
  // 공구가 열린 뒤에는 준비 과정 두 줄을 접는다(B4 ~ B7 — 준비 중 · 준비 완료 B2 · B3에는 보인다)
  const isOpened = detail.history.some(entry => entry.eventType === "OPENED")
  const history = isOpened
    ? detail.history.filter(entry => !PREPARING_EVENTS.has(entry.eventType))
    : detail.history
  const items: Array<{ label: string; at: string; actor: string | null }> =
    history.map(entry => ({
      label: entryLabel(entry),
      at: entry.occurredAt,
      actor: actorName(entry),
    }))
  // 아직 아무것도 하지 않은 공구에는 계약이 성립한 때도 함께 보인다(B1)
  if (
    detail.contract.concludedAt &&
    history.every(entry => entry.eventType === "CREATED")
  ) {
    items.push({
      label: "계약 성립",
      at: detail.contract.concludedAt,
      actor: null,
    })
  }
  const termination = detail.terminationRequest
  if (termination?.status === "PENDING") {
    items.push({
      label: `공구 해지 요청 · ${termination.reasonLabel}`,
      at: termination.requestedAt,
      actor: brandName,
    })
  }
  if (settlement) {
    items.push(...settlementEvents(detail, brandName, settlement))
  }
  return items
    .sort((a, b) => b.at.localeCompare(a.at))
    .map(item => ({
      label: item.label,
      at: item.actor ? `${md(item.at)} · ${item.actor}` : md(item.at),
    }))
}

function settlementEvents(
  detail: Detail,
  brandName: string,
  { dates, adjustment }: SettlementDetail
) {
  const actor = "시스템"
  const events =
    detail.groupBuy.status === "SETTLED"
      ? [{ label: "모든 주문 완료 · 정산 생성", at: dates.createdAt, actor }]
      : [
          { label: "정산 생성 · 확인 기간 시작", at: dates.createdAt, actor },
          { label: "모든 주문 완료", at: dates.ordersClosedAt, actor },
        ]
  if (adjustment) {
    events.unshift({
      label: "정산 조정 요청 · 정산 보류",
      at: adjustment.openedAt,
      actor:
        adjustment.requesterType === "SELLER"
          ? brandName
          : detail.counterparty.name,
    })
  }
  return events.filter(event => event.at)
}

function entryLabel(entry: GroupBuyHistoryEntry): string {
  const label = EVENT_LABEL[entry.eventType] ?? entry.eventType
  if (entry.eventType === "FULFILLMENT_AUTO_CONFIRMED") {
    return `계약 이행 확인 — ${autoConfirmText(entry.detail)}`
  }
  // 물량 확보의 detail은 상품 · 옵션별 수량 전체다 — 상품 표가 같은 값을 보여 준다
  return entry.detail && entry.eventType !== "STOCK_CONFIRMED"
    ? `${label} · ${entry.detail}`
    : label
}

/**
 * 자동 이행 detail — 서버가 「인플루언서 무응답으로 자동 이행」 라벨을 남긴다.
 * 그 전 기록은 무응답 측 enum 원문(SELLER · CREATOR)이라 바꿔 읽는다.
 */
function autoConfirmText(detail: string | null): string {
  if (detail === "SELLER") {
    return "브랜드 무응답으로 자동 이행"
  }
  if (detail === "CREATOR") {
    return "인플루언서 무응답으로 자동 이행"
  }
  return detail ?? "무응답 자동 이행"
}
