import { HOME_LINKS } from "@/features/home/constants/links"
import type { HomePendingTasks } from "@/features/home/types"

export interface PendingCell {
  menu: string
  count: number
  to: string
  /** 기한을 넘긴 건 — 있을 때만 숫자 옆 위험색 글자 */
  late: number
}

/**
 * 처리 대기 5칸(16 홈 rev.11 H1 · 12.13 대표 확정) — 메뉴 이름 + 건수 하나.
 * 사이드바 배지(Y-18)와 같은 수가 되도록 메뉴별로 센다:
 * - 판매 = 준비 시작 + 송장 등록 + 취소 요청 + 배송 이상(기한 경과 = 발송 기한 경과)
 * - 반품·교환 = 브랜드 할 일(입고 확인 · 검수 + 재발송) — 회수 대기는 뺀다(기한 경과 = 검수 기한 경과)
 * - 문의 = 답변 대기 상품 문의 · 계약 = 내 서명 + 검토 반려
 * - 정산 = 조정 협의 내 응답 + 확인할 현금영수증(`/seller/settlements/summary`의 cashReceiptToConfirmCount —
 *   홈 응답에는 없어 화면이 따로 받아 넘긴다 · 못 받으면 0)
 */
export function pendingCellsOf(
  tasks: HomePendingTasks,
  cashReceiptToConfirm = 0
): Array<PendingCell> {
  const { sales, claims, inquiry, contract, settlement } = tasks
  return [
    {
      menu: "판매 관리",
      count:
        sales.prepareStart +
        sales.invoiceRegister +
        sales.cancelRequests +
        sales.deliveryIssue,
      to: HOME_LINKS.orders,
      late: sales.shipOverdue,
    },
    {
      menu: "반품·교환 관리",
      count: claims.inspection + claims.reship,
      to: HOME_LINKS.claims,
      late: claims.inspectOverdue,
    },
    {
      menu: "문의 관리",
      count: inquiry.unansweredProductInquiries,
      to: HOME_LINKS.unansweredInquiries,
      late: 0,
    },
    {
      menu: "계약 관리",
      count: contract.mySignatureNeeded + contract.reviewRejected,
      to: HOME_LINKS.contracts,
      late: 0,
    },
    {
      menu: "정산 관리",
      count: settlement.adjustmentMyTurn + cashReceiptToConfirm,
      to: HOME_LINKS.settlements,
      late: 0,
    },
  ]
}
