import type {
  ClaimDetailResponse,
  ClaimFreightPreviewResponse,
} from "@/features/claims/types"
import { isSellerBorne } from "@/features/claims/utils/inspection"

/*
  검수 화면의 배송비 계산(AK-14) — 서버 `OrderClaimService.overturnInspection` · `rejectInspection` ·
  `finalizeCollection`과 `ClaimRefundCalculator`가 판정 때 하는 계산을 미리 보여 준다.
  금액은 전부 상세 응답(`freightPreview` · `refund`)에서 온다 — 화면에 3,000원 같은 값을 적지 않는다.
*/

/** 고정 배송비 전에 결제한 주문 — 돌려줄 선불 운임이 있다(서버 ClaimFeePolicy.prepaidFreight · 고정 금액 주문은 0) */
export const isLegacyFeeOrder = (preview: ClaimFreightPreviewResponse) =>
  preview.prepaidFreight > 0

export interface OverturnReturnCharge {
  /** 소비자 부담으로 바뀌는 회수 배송비(편도 + 권역 추가비) */
  collectFee: number
  /** 무료배송 주문의 최초 배송비 — 0이면 줄을 그리지 않는다 */
  initialFee: number
  /** false면 최초 배송비가 빠질지 제출 때 서버가 정한다(남는 상품이 무료배송 기준을 넘으면 안 뺀다) */
  initialFeeFixed: boolean
  refundBefore: number
  refundAfter: number
}

/**
 * 반품 사유 번복(B1o) — 상품 금액 − 반품 배송비 − 최초 배송비.
 * 무료배송 주문인지는 상세 응답에 없어 주문 상세의 결제 배송비(`orderDeliveryFee`)로 가른다. 아직 못 읽었으면 undefined.
 */
export function overturnReturnCharge(
  detail: ClaimDetailResponse,
  orderDeliveryFee: number | undefined
): OverturnReturnCharge | null {
  const { freightPreview: preview, refund } = detail
  if (!preview || !refund) return null
  const paidDelivery =
    refund.paidDeliveryFeeRefund > 0 ||
    (orderDeliveryFee !== undefined && orderDeliveryFee > 0)
  const initialFee = paidDelivery ? 0 : preview.baseDeliveryFee
  // 주문한 상품을 이번에 전부 돌려보내면 남는 금액이 0이라 무조건 뺀다
  const allClaimed =
    detail.summary.orderItems.length > 0 &&
    detail.summary.orderItems.every(
      item => item.claimedQuantity >= item.orderedQuantity
    )
  return {
    collectFee: preview.collectFreight,
    initialFee,
    initialFeeFixed:
      initialFee === 0 || (orderDeliveryFee !== undefined && allClaimed),
    refundBefore: refund.requestExpectedAmount,
    refundAfter: Math.max(
      0,
      refund.requestExpectedAmount - preview.collectFreight - initialFee
    ),
  }
}

export interface RejectCharge {
  /** 일부 반려 때 바로 통과하는 수량과 그 상품 금액 — 전체 반려면 null */
  passed: { quantity: number; amount: number } | null
  returnFee: number
  initialFee: number
  reshipFee: number
  /** 통과분 환불 예정액 */
  refund: number
  /** 소비자가 결제해야 반송되는 금액 — 0이면 바로 재발송 대기로 간다 */
  consumerPays: number
  /** 교환 신청 때 낸 배송비로 충당된다 */
  covered: boolean
}

/** 검수 반려(B1r) — 「배송비는 브랜드가 부담」을 켜면 배송비 줄이 모두 0원이다 */
export function rejectCharge(
  detail: ClaimDetailResponse,
  rejectedQuantity: number,
  faultToSeller: boolean
): RejectCharge | null {
  const { freightPreview: preview, refund, summary } = detail
  if (!preview) return null
  const sellerBorne = isSellerBorne(detail)
  const isReturn = summary.type === "RETURN"
  const passedQuantity = summary.quantity - rejectedQuantity

  const fee = (amount: number) => (faultToSeller ? 0 : amount)
  // 브랜드 귀책(착불)으로 신청한 건은 브랜드가 낸 회수 배송비를 재발송비에 합쳐 받는다
  const returnFee = fee(
    sellerBorne ? preview.collectFreight : (refund?.returnFee ?? 0)
  )
  const reshipFee = fee(preview.reshipFee)

  if (isReturn && refund && passedQuantity > 0) {
    const initialFee = fee(refund.initialDeliveryFee)
    const amount = Math.round(
      (refund.itemAmount / summary.quantity) * passedQuantity
    )
    const beforeReship = Math.max(
      0,
      amount - initialFee - (sellerBorne ? 0 : returnFee)
    )
    const charge = reshipFee + (sellerBorne ? returnFee : 0)
    // 환불액이 모자라면 서버는 빼지 않고 소비자 결제로 돌린다(ClaimRefundCalculator)
    const deducted = beforeReship >= charge
    return {
      passed: { quantity: passedQuantity, amount },
      returnFee,
      initialFee,
      reshipFee,
      refund: deducted ? beforeReship - charge : beforeReship,
      consumerPays: deducted ? 0 : charge,
      covered: false,
    }
  }

  const covered =
    !isReturn && (detail.reshipFeeCharged ?? detail.exchangeFeeCharged) === true
  return {
    passed: null,
    returnFee,
    initialFee: 0,
    reshipFee,
    refund: 0,
    consumerPays: covered ? 0 : returnFee + reshipFee,
    covered,
  }
}
