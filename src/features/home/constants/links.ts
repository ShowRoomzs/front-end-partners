import type { HomeCalendarDeadline } from "@/features/home/types"

/*
  처리할 일 숫자 → 진입 화면(백엔드 `SellerHomeControllerDocs` 「처리할 일 숫자 → 진입」 표).
  숫자를 누르면 그 메뉴의 탭 · 필터가 걸린 채로 간다 — 묶음이 곧 이동 경로다(16 rule).
*/

export const HOME_LINKS = {
  orders: "/sales/orders",
  prepareStart: "/sales/orders?tab=NEW",
  invoiceRegister: "/sales/orders?tab=PREPARING",
  cancelRequests: "/sales/orders?tab=CANCEL_REQUESTED",
  deliveryIssue: "/sales/orders?tab=SHIPPING&deliveryIssue=true",
  claims: "/sales/claims",
  collectWait: "/sales/claims?tab=COLLECT_WAIT",
  inspection: "/sales/claims?tab=INSPECTION",
  reship: "/sales/claims?tab=RESHIP",
  inquiries: "/inquiry/product",
  unansweredInquiries: "/inquiry/product?status=WAITING",
  contracts: "/contract",
  mySignatureNeeded: "/contract?tab=SIGNING",
  reviewRejected: "/contract?tab=REVIEW",
  settlements: "/settlement/history",
  /** 조정 협의는 연결·소통의 이슈에서 한다 */
  adjustmentMyTurn: "/connections",
  groupBuys: "/group-buy",
  connections: "/connections",
  /**
   * 첫 공구 가이드 3단계 — [연결 요청] 창 · [보낸 요청 보기](B7). 연결·소통 화면이 이 값을 읽게 되면 바로 열린다
   * (지금은 모르는 값이라 연결·소통 첫 화면으로 간다).
   */
  connectionRequest: "/connections?request=new",
  sentRequests: "/connections?view=sent",
  productRegister: "/product/register",
  basicInfo: "/store/basic",
} as const

export const contractDetailPath = (contractId: number) =>
  `/contract/${contractId}`
export const groupBuyDetailPath = (groupBuyId: number) =>
  `/group-buy/${groupBuyId}`
export const claimDetailPath = (claimId: number) =>
  `${HOME_LINKS.claims}?tab=ALL&detail=${claimId}`
/** 달력 기한 한 건이 가는 곳 — 취소 요청은 공구가 아니라 주문 목록의 취소 요청 탭에서 답한다 */
export function deadlinePath(deadline: HomeCalendarDeadline) {
  const { kind, targetType, targetId } = deadline
  if (kind === "CANCEL_RESPOND_DUE" || targetId == null) {
    return HOME_LINKS.cancelRequests
  }
  if (targetType === "CONTRACT") return contractDetailPath(targetId)
  if (targetType === "SETTLEMENT")
    return `${HOME_LINKS.settlements}/${targetId}`
  return groupBuyDetailPath(targetId)
}
export const productEditPath = (productId: number) =>
  `/product/edit/${productId}`
