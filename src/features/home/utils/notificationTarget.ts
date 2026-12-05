import { isAxiosError } from "axios"
import { apiInstance } from "@/common/lib/apiInstance"
import type { NotificationItem } from "@/features/home/types"

/** 지워질 수 있는 대상의 상세 조회 경로 — 알림을 누르기 전에 아직 있는지 본다 */
function deletableDetailUrl(target: NotificationItem["target"]): string | null {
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
 * 알림 대상이 지워졌는지(16-home 알림 클릭 규칙 ④) — 상세가 404면 지워진 것이다.
 * 네트워크 실패 · 다른 오류는 「있음」으로 보고 이동한다(그 화면이 오류를 보여 준다).
 */
export async function isNotificationTargetGone(
  target: NotificationItem["target"]
): Promise<boolean> {
  const url = deletableDetailUrl(target)
  if (!url) return false
  try {
    await apiInstance.get(url, { suppressErrorToast: true })
    return false
  } catch (error) {
    return isAxiosError(error) && error.response?.status === 404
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

/**
 * 알림을 누르면 갈 곳 — 목록이 아니라 그 건의 상세(16 rule 「알림 클릭 동작」 ①③).
 * 지워진 대상은 상세 화면이 404를 받아 처리한다(서버가 생존을 확인하지 않는다 — 1017 설계서 1-0 ④).
 * 이동할 화면이 없으면 null(읽음 처리만 한다).
 *
 * 주문 · 클레임은 목록 화면의 상세 모달이라 `?detail=<id>`로 보낸다(useDetailParam).
 * ORDER_GROUP의 id는 하위주문(배송 묶음) id라 파트너 주문 상세 id와 같다 — `orderId`(주문 id)는 앱 경로용이다.
 */
export function notificationTargetPath(
  target: NotificationItem["target"]
): string | null {
  if (!target?.type) return null
  const { type, id, sub } = target
  switch (type) {
    case "CONTRACT":
      return id ? `/contract/${id}` : "/contract"
    case "GROUP_BUY":
      return id ? `/group-buy/${id}` : "/group-buy"
    case "SETTLEMENT":
    case "ADJUSTMENT":
      // 조정 요청 카드는 정산 상세의 [이슈 스레드]에서 이어진다 — id는 정산 id
      return id ? `/settlement/history/${id}` : "/settlement/history"
    case "THREAD":
      return id ? `/connections?threadId=${id}` : "/connections"
    case "CONNECTION_REQUESTS":
      return "/connections"
    case "PRODUCT":
      return id ? `/product/edit/${id}` : "/product/list"
    case "INQUIRY":
      // 파트너센터에는 상품 문의 화면만 있다
      return sub === "PRODUCT" && id ? `/inquiry/product/${id}` : null
    case "BASIC_INFO_TAB":
      return sub ? `/store/basic?tab=${basicInfoTab(sub)}` : "/store/basic"
    case "ORDER_GROUP":
      return id ? `/sales/orders?tab=ALL&detail=${id}` : "/sales/orders?tab=ALL"
    case "CLAIM":
      return id ? `/sales/claims?tab=ALL&detail=${id}` : "/sales/claims?tab=ALL"
    case "ACCOUNT_STATUS":
      return "/connections?operator=1"
    default:
      return null
  }
}
