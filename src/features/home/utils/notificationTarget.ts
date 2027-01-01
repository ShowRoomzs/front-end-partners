import { isAxiosError } from "axios"
import { apiInstance } from "@/common/lib/apiInstance"
import type { NotificationItem } from "@/features/home/types"

type Target = NotificationItem["target"]
type NotificationRef = Pick<NotificationItem, "type" | "actorLabel" | "target">

const CONNECTIONS = "/connections"

/** 지워질 수 있는 대상의 상세 조회 경로 — 알림을 누르기 전에 아직 있는지 본다 */
function deletableDetailUrl(target: Target): string | null {
  if (!target?.type || !target.id) return null
  const { type, id, sub } = target
  switch (type) {
    case "CONTRACT":
      return `/seller/contracts/${id}`
    case "GROUP_BUY":
      return `/seller/group-buys/${id}`
    case "PRODUCT":
      return `/seller/products/${id}`
    case "SETTLEMENT":
    case "ADJUSTMENT":
      return `/seller/settlements/${id}`
    case "INQUIRY":
      return sub === "PRODUCT" ? `/seller/inquiries/${id}` : null
    default:
      return null
  }
}

/**
 * 기본정보 탭 키 — 변경 요청 알림은 예전에 요청 유형(business_info · settlement_account)으로 왔다.
 * 서버가 2026-11-15부터 탭 키(business · settlement)로 바꿔 내리지만, 예전 응답도 같은 탭으로 보낸다.
 */
const BASIC_INFO_TAB_ALIAS: Record<string, string> = {
  business_info: "business",
  settlement_account: "settlement",
}

function basicInfoTab(sub: string): string {
  const key = sub.toLowerCase()
  return BASIC_INFO_TAB_ALIAS[key] ?? key
}

/** 상대 쇼룸과의 스레드 — 스레드 id 없이 이름으로 고른다(ConnectionsPage `counterpart`) */
function counterpartThreadPath(actorLabel: string | null | undefined) {
  return actorLabel
    ? `${CONNECTIONS}?counterpart=${encodeURIComponent(actorLabel)}`
    : CONNECTIONS
}

/**
 * 연결 id로 고르는 스레드 — 목록에 그 연결의 스레드가 없으면 상대 이름(counterpart)으로 한 번 더 고른다(ConnectionsPage)
 */
function connectionThreadPath(
  connectionId: number,
  actorLabel: string | null | undefined
) {
  const params = new URLSearchParams({ connectionId: String(connectionId) })
  if (actorLabel) params.set("counterpart", actorLabel)
  return `${CONNECTIONS}?${params.toString()}`
}

/** 대상 유형만으로 정하는 기본 경로 */
function pathByTarget(target: Target): string | null {
  if (!target?.type) return null
  const { type, id, sub } = target
  switch (type) {
    case "CONTRACT":
      return id ? `/contract/${id}` : "/contract"
    case "GROUP_BUY":
      return id ? `/group-buy/${id}` : "/group-buy"
    case "SETTLEMENT":
    case "ADJUSTMENT":
      // 조정 알림은 이슈로 가야 하지만 id가 정산 id다 — resolveNotificationPath가 스레드를 찾아 바꾼다
      if (id) return `/settlement/history/${id}`
      // 원천세 신고 기한 — sub = 지급한 달(「2026-12」). 그 달의 [원천세 신고 자료] 창을 연다(22 N6)
      return sub && /^\d{4}-\d{2}$/.test(sub)
        ? `/settlement/history?withholding=${sub}`
        : "/settlement/history"
    case "THREAD":
      return id ? `${CONNECTIONS}?threadId=${id}` : CONNECTIONS
    case "PROPOSAL":
      // 스레드가 없는 제안(초대 링크 거절 등)의 제안서 상세(서버 ProposalSendService · ProposalInviteService)
      return id ? `/proposals/${id}` : "/proposals"
    case "CONNECTION_REQUESTS":
      // 연결 거절 = 「보낸 요청」 탭의 그 줄(22 N6) — 보낸 요청 탭이 없는 배포본은 대화 목록이 열린다
      return id
        ? `${CONNECTIONS}?tab=sent&requestId=${id}`
        : `${CONNECTIONS}?tab=sent`
    case "PRODUCT":
      return id ? `/product/edit/${id}` : "/product/list"
    case "INQUIRY":
      // 파트너센터에는 상품 문의 화면만 있다
      if (sub === "PRODUCT" && id) return `/inquiry/product/${id}`
      // 답변 기한이 다가온 문의가 여러 건이면 한 건이 아니라 답변 대기 목록으로 간다
      return sub === "PRODUCT_WAITING"
        ? "/inquiry/product?status=WAITING"
        : null
    case "BASIC_INFO_TAB":
      return sub ? `/store/basic?tab=${basicInfoTab(sub)}` : "/store/basic"
    case "ORDER_GROUP":
      return id ? `/sales/orders?tab=ALL&detail=${id}` : "/sales/orders?tab=ALL"
    case "CLAIM":
      return id ? `/sales/claims?tab=ALL&detail=${id}` : "/sales/claims?tab=ALL"
    case "ACCOUNT_STATUS":
      return `${CONNECTIONS}?operator=1`
    default:
      return null
  }
}

/** 약관 변경 · 변경 취소 알림의 문서 id — 화면 이동이 아니라 그 자리에서 약관 창을 연다(22 N6) */
export function notificationTermsId(item: NotificationRef): number | null {
  return item.target?.type === "TERMS" ? (item.target.id ?? null) : null
}

/**
 * 알림을 누르면 갈 곳 — 목록이 아니라 그 건의 상세(시안 22 N6 「누르면」 열 · 백엔드 1220 부록 A).
 * 기본은 대상 유형(`target.type`)으로 정하고, N6에서 서버 대상과 가는 곳이 다른 유형만 알림 유형으로 덮는다.
 * 이동할 화면이 없으면 null(읽음 처리만 한다).
 *
 * 주문 · 클레임은 목록 화면의 상세 모달이라 `?detail=<id>`로 보낸다(useDetailParam).
 * ORDER_GROUP의 id는 하위주문(배송 묶음) id라 파트너 주문 상세 id와 같다 — `orderId`(주문 id)는 앱 경로용이다.
 *
 * 서버 5fe54620(부록 A)의 새 브랜드 알림 — 모두 대상 유형만으로 간다:
 * - `CONTRACT_TERMINATION_REJECTED` · `CONTRACT_DRAFT_DEEMED_APPROVED` → 그 계약(CONTRACT)
 * - `SETTLEMENT_PAYOUT_FAILED` · `CASH_RECEIPT_SUBMITTED` · `CASH_RECEIPT_AUTO_CONFIRMED` · `TAX_INVOICE_VERIFIED` → 그 정산
 *   (SETTLEMENT · sub `EVIDENCE` — 정산 상세에 증빙 위치로 가는 파라미터가 없어 상세 첫 화면)
 * - `PROPOSAL_ACCEPTED` · `PROPOSAL_REJECTED` → 스레드(THREAD) · 스레드가 없으면 제안서(PROPOSAL)
 * - `CASH_RECEIPT_NEEDED`는 인플루언서에게만 간다(브랜드 알림함에 오지 않는다).
 */
export function notificationTargetPath(item: NotificationRef): string | null {
  const { type, actorLabel, target } = item
  switch (type) {
    /*
      스레드의 초안 카드(04 A19) — 서버 5fe54620부터 스레드(THREAD · id = 스레드)를 가리킨다(ContractNotifier.notifyDraftSubmitted).
      스레드 메시지 없이 낸 초안 · 그 전에 쌓인 알림은 계약(CONTRACT)이라, 누를 때 resolveNotificationPath가
      계약 상세의 연결 id로 그 스레드를 찾아 바꾼다.
    */
    case "CONTRACT_DRAFT_SUBMITTED":
      return target?.type === "THREAD"
        ? pathByTarget(target)
        : target?.type === "CONTRACT" && target.id
          ? pathByTarget(target)
          : counterpartThreadPath(actorLabel)
    // 운영팀 채널의 통지 카드 — 서버는 공구를 가리킨다(GroupBuyNotifier · target GROUP_BUY)
    case "GROUP_BUY_ADMIN_SUSPENSION_NOTICED":
    case "GROUP_BUY_ADMIN_SUSPENSION_WITHDRAWN":
      return target?.type === "THREAD"
        ? pathByTarget(target)
        : `${CONNECTIONS}?operator=1`
    // 계정 정지 · 해제 = 운영팀 채널의 정지 카드
    case "ACCOUNT_SUSPENDED":
    case "ACCOUNT_RELEASED":
      return target?.type === "THREAD" && target.id
        ? pathByTarget(target)
        : `${CONNECTIONS}?operator=1`
    // 제안 수락 · 거절 = 그 대화의 제안서 카드(THREAD) · 스레드가 없으면 제안서 상세(PROPOSAL)
    case "PROPOSAL_ACCEPTED":
    case "PROPOSAL_REJECTED":
      return target?.type === "THREAD" ||
        target?.type === "PROPOSAL" ||
        target?.type === "CONNECTION_REQUESTS"
        ? pathByTarget(target)
        : counterpartThreadPath(actorLabel)
    // 공용 링크에서 수락하며 연락처를 남김 = 그 제안서의 연락처 창(22 N5 · N6) — `sub` = 「proposalContact:{연락처 id}」
    case "PROPOSAL_CONTACT_LEFT": {
      const contactId = /^proposalContact:(\d+)$/.exec(target?.sub ?? "")?.[1]
      return target?.type === "PROPOSAL" && target.id && contactId
        ? `/proposals/${target.id}?contact=${contactId}`
        : pathByTarget(target)
    }
    // 재발송 · 환불 선택 = 판매 관리 배송중 탭의 그 주문(C7d · C7e)
    case "ORDER_STALL_CHOICE_MADE":
      return target?.type === "ORDER_GROUP" && target.id
        ? `/sales/orders?tab=SHIPPING&detail=${target.id}`
        : pathByTarget(target)
    default:
      return pathByTarget(target)
  }
}

/**
 * 누를 때 갈 곳을 정한다 — 지워진 대상이면 `gone`(16-home 알림 클릭 규칙 ④ · 22 「이미 삭제된 항목이에요」).
 * 상세가 404면 지워진 것이다. 네트워크 실패 · 다른 오류는 「있음」으로 보고 이동한다(그 화면이 오류를 보여 준다).
 *
 * 정산 조정 알림(ADJUSTMENT)은 이슈로 간다 — 대상 id가 정산 id라 정산 상세에서 스레드 id를 읽는다.
 * 스레드가 없으면 정산 상세로 간다.
 *
 * 초안 제출 알림(CONTRACT_DRAFT_SUBMITTED)은 그 상대와의 스레드로 간다 — 대상 id가 계약 id라
 * 계약 상세의 `counterparty.connectionId`로 스레드를 고른다(연결이 끊겨 null이면 계약 상세).
 */
export async function resolveNotificationPath(
  item: NotificationRef
): Promise<{ path: string | null; gone: boolean }> {
  const path = notificationTargetPath(item)
  if (!path) return { path: null, gone: false }
  // 스레드 · 운영팀 채널로 덮은 유형은 원래 대상이 지워져도 대화는 남는다
  if (path.startsWith(CONNECTIONS)) return { path, gone: false }

  const url = deletableDetailUrl(item.target)
  if (!url) return { path, gone: false }
  try {
    const { data } = await apiInstance.get<{
      adjustment?: { threadId?: number | null } | null
      counterparty?: { connectionId?: number | null } | null
    }>(url, { suppressErrorToast: true })
    if (item.type === "CONTRACT_DRAFT_SUBMITTED") {
      const connectionId = data?.counterparty?.connectionId
      return {
        path: connectionId
          ? connectionThreadPath(connectionId, item.actorLabel)
          : path,
        gone: false,
      }
    }
    const threadId =
      item.target?.type === "ADJUSTMENT" ? data?.adjustment?.threadId : null
    return {
      path: threadId ? `${CONNECTIONS}?threadId=${threadId}` : path,
      gone: false,
    }
  } catch (error) {
    return {
      path,
      gone: isAxiosError(error) && error.response?.status === 404,
    }
  }
}
