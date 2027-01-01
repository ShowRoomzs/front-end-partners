import { SALE_METHOD_LABEL } from "@/features/proposals/constants"
import {
  discountRate,
  formatWon,
  manwon,
  rewardRangeLabel,
} from "@/features/proposals/utils/calc"
import type { ProposalContent } from "@/features/proposals/types"

/** 상품 한 줄 — 「수분 크림 60ml 외 2종」 */
export function proposalProductLabel(content: ProposalContent) {
  const [first, ...rest] = content.items.filter(
    item => item.productId !== null && item.productName
  )
  if (!first) return "—"
  return rest.length > 0
    ? `${first.productName} 외 ${rest.length}종`
    : first.productName
}

/** 인플루언서에게 보이는 이름(AK-77) — 「수분 크림 60ml 외 2종 공구 제안」. 상품이 없으면 「공구 제안」 */
export function influencerTitle(content: ProposalContent) {
  const products = proposalProductLabel(content)
  return products === "—" ? "공구 제안" : `${products} 공구 제안`
}

/** 발송 기한 — 「공구 종료 후 3영업일 이내」 · 배송 설정에 없으면 null(서버 문서 · 안내문도 그 줄을 뺀다) */
export function dispatchLabel(days: number | null) {
  return days === null ? null : `공구 종료 후 ${days}영업일 이내`
}

/** 배송 한 줄 — 「무료배송 · 공구 종료 후 3영업일 이내 발송」 */
export function proposalShippingLabel(content: ProposalContent) {
  const { feeLabel, dispatchBusinessDays } = content.shipping
  const fee = feeLabel.startsWith("무료") ? "무료배송" : feeLabel
  const dispatch = dispatchLabel(dispatchBusinessDays)
  return dispatch ? `${fee} · ${dispatch} 발송` : fee
}

/** 공구가 한 줄 — 「13,600원부터 · 정가 대비 최대 20% 할인」 */
function priceSummary(content: ProposalContent) {
  const prices = content.items
    .map(item => item.groupBuyPrice)
    .filter((value): value is number => value !== null)
  if (prices.length === 0) return "—"
  const discounts = content.items.map(item => discountRate(item) ?? 0)
  const discount = Math.max(0, ...discounts)
  // 할인율이 모두 같으면(상품 하나 포함) 「최대」를 붙이지 않는다
  const most = discounts.every(value => value === discount) ? "" : "최대 "
  return [
    `${formatWon(Math.min(...prices))}${prices.length > 1 ? "부터" : ""}`,
    discount > 0 ? `정가 대비 ${most}${discount}% 할인` : null,
  ]
    .filter(Boolean)
    .join(" · ")
}

/**
 * A13 연결·소통 [제안서] 패널 요약 — 상품 · 공구가 · 리워드 · 희망 공구 기간 · 샘플 · 배송(공구 전용 링크 판매면 판매 방식도).
 */
export function proposalSummaryRows(
  content: ProposalContent
): Array<{ label: string; value: string }> {
  const perUnit = rewardRangeLabel(content)
  const reward = [
    perUnit ? `1개당 ${perUnit}` : null,
    content.fixedFee ? `원고료(고정 지급) ${manwon(content.fixedFee)}` : null,
  ]
    .filter(Boolean)
    .join(" + ")
  const sample =
    content.sampleType === "NONE"
      ? "없음"
      : [
          content.sampleComposition ?? (content.sampleType ? "본품" : null),
          content.sampleFee
            ? `${formatWon(content.sampleFee)}(배송비 포함)`
            : null,
        ]
          .filter(Boolean)
          .join(" · ")

  return [
    { label: "상품", value: proposalProductLabel(content) },
    { label: "공구가", value: priceSummary(content) },
    { label: "리워드", value: reward || "—" },
    { label: "희망 공구 기간", value: content.periodText || "—" },
    { label: "샘플", value: sample || "—" },
    { label: "배송", value: proposalShippingLabel(content) },
    ...(content.saleMethod === "EXTERNAL_LINK"
      ? [{ label: "판매 방식", value: SALE_METHOD_LABEL.EXTERNAL_LINK }]
      : []),
  ]
}
