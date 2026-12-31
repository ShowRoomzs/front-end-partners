import { SAMPLE_LABEL } from "@/features/proposals/constants"
import {
  formatWon,
  rangeLabel,
  rewardRangeLabel,
  rewardRateRangeLabel,
} from "@/features/proposals/utils/calc"
import { mmdd, periodLength } from "@/features/proposals/utils/period"
import type { ProposalContent } from "@/features/proposals/types"

/** 공구 기간 한 줄 — 「12.24 ~ 12.30」 · 「7일 · 날짜 협의」 · 미정이면 「—」 */
export function proposalPeriodLabel(content: ProposalContent): string {
  if (content.periodType === "DATES" && content.startDate && content.endDate) {
    return `${mmdd(content.startDate)} ~ ${mmdd(content.endDate)}`
  }
  if (content.periodType === "DAYS" && content.periodDays) {
    return `${content.periodDays}일 · 날짜 협의`
  }
  return "—"
}

/** 상품 한 줄 — 「수분 크림 60ml 외 2종」 */
export function proposalProductLabel(content: ProposalContent) {
  const [first, ...rest] = content.items
  if (!first) return "—"
  return rest.length > 0
    ? `${first.productName} 외 ${rest.length}종`
    : first.productName
}

/** 발송 기한 — 「공구 종료 후 3영업일 이내」 · 배송 설정에 없으면 null(서버 문서 · 안내문도 그 줄을 뺀다) */
export function dispatchLabel(days: number | null) {
  return days === null ? null : `공구 종료 후 ${days}영업일 이내`
}

/** 배송 한 줄 — 「무료 · 공구 종료 후 3영업일 이내 발송」 */
export function proposalShippingLabel(content: ProposalContent) {
  const dispatch = dispatchLabel(content.shipping.dispatchBusinessDays)
  return dispatch
    ? `${content.shipping.feeLabel} · ${dispatch} 발송`
    : content.shipping.feeLabel
}

/**
 * A13 연결·소통 [제안서] 패널 요약 — 상품 · 공구가 · 리워드 · 공구 기간 · 샘플 · 배송.
 */
export function proposalSummaryRows(
  content: ProposalContent
): Array<{ label: string; value: string }> {
  const prices = content.items
    .map(item => item.groupBuyPrice)
    .filter((value): value is number => value !== null)
  const priceRange = rangeLabel(prices, formatWon)
  const rateRange = rewardRateRangeLabel(content)
  const perUnit = rewardRangeLabel(content)
  const reward = [
    rateRange ? `공구가의 ${rateRange}` : null,
    perUnit ? `1개당 ${perUnit}` : null,
    content.fixedFee
      ? `원고료(고정 지급) ${formatWon(content.fixedFee)}`
      : null,
  ]
    .filter(Boolean)
    .join(" · ")
  const days = periodLength(content)
  const period = proposalPeriodLabel(content)
  const sample = content.sampleType
    ? [SAMPLE_LABEL[content.sampleType], content.sampleComposition]
        .filter(Boolean)
        .join(" · ")
    : "—"

  return [
    { label: "상품", value: proposalProductLabel(content) },
    { label: "공구가", value: priceRange ?? "—" },
    { label: "리워드", value: reward || "—" },
    {
      label: "공구 기간",
      value:
        content.periodType === "DATES" && days
          ? `${period} · ${days}일`
          : period,
    },
    { label: "샘플", value: sample },
    { label: "배송", value: proposalShippingLabel(content) },
  ]
}
