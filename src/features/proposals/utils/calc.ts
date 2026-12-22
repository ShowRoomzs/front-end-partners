import { EXPECTED_REWARD_UNITS } from "@/features/proposals/constants"
import type { ProposalContent, ProposalItem } from "@/features/proposals/types"

/** 「28,000」 */
export const formatNumber = (value: number) => value.toLocaleString("ko-KR")
/** 「28,000원」 */
export const formatWon = (value: number) => `${formatNumber(value)}원`

/** 공구가가 규칙(정가 이하 · 10원 단위 · 0보다 큼)에 맞는가 */
export function isValidGroupBuyPrice(item: ProposalItem) {
  const price = item.groupBuyPrice
  return (
    price !== null &&
    price > 0 &&
    price <= item.regularPrice &&
    price % 10 === 0
  )
}

export function isValidRewardRate(rate: number | null, max = 90) {
  return rate !== null && rate >= 0 && rate <= max
}

/** 할인율(%) — 공구가가 규칙에 맞을 때만 */
export function discountRate(item: ProposalItem): number | null {
  if (!isValidGroupBuyPrice(item) || item.regularPrice <= 0) return null
  return Math.round(
    ((item.regularPrice - item.groupBuyPrice!) / item.regularPrice) * 100
  )
}

/** 1개당 리워드 = 공구가 × 리워드율(원 단위 버림) — 계약 작성과 같은 식 */
export function rewardPerUnit(
  price: number | null,
  rate: number | null
): number | null {
  if (price === null || rate === null) return null
  return Math.floor((price * rate) / 100)
}

/** 상품의 대표 1개당 리워드 — 공구가 · 리워드율이 규칙에 맞을 때만 */
export function itemReward(item: ProposalItem): number | null {
  if (!isValidGroupBuyPrice(item) || !isValidRewardRate(item.rewardRate))
    return null
  return rewardPerUnit(item.groupBuyPrice, item.rewardRate)
}

/** 옵션 한 줄의 정가 · 공구가 · 1개당 리워드 — 옵션 공구가 = 공구가 + 옵션가 */
export function optionPrices(item: ProposalItem, extraPrice: number) {
  const valid = isValidGroupBuyPrice(item)
  const price = valid ? item.groupBuyPrice! + extraPrice : null
  return {
    regular: item.regularPrice + extraPrice,
    price,
    reward:
      price !== null && isValidRewardRate(item.rewardRate)
        ? rewardPerUnit(price, item.rewardRate)
        : null,
  }
}

/** 값 목록의 「a ~ b」(같으면 하나) */
export function rangeLabel(
  values: Array<number>,
  format: (value: number) => string = formatNumber
) {
  if (values.length === 0) return null
  const min = Math.min(...values)
  const max = Math.max(...values)
  return min === max ? format(min) : `${format(min)} ~ ${format(max)}`
}

/** 1개당 리워드 범위 — 「1,632 ~ 3,840원」 */
export function rewardRangeLabel(content: ProposalContent) {
  const rewards = content.items
    .map(itemReward)
    .filter((value): value is number => value !== null)
  const label = rangeLabel(rewards)
  return label ? `${label}원` : null
}

/** 리워드율 범위 — 「12~15%」 */
export function rewardRateRangeLabel(content: ProposalContent) {
  const rates = content.items
    .map(item => item.rewardRate)
    .filter((value): value is number => value !== null)
  if (rates.length === 0) return null
  const min = Math.min(...rates)
  const max = Math.max(...rates)
  return min === max ? `${min}%` : `${min}~${max}%`
}

/** 예상 리워드 — 상품마다 100개 팔았을 때(보장 금액 아님 · AA-6) */
export function expectedRewards(content: ProposalContent) {
  return content.items
    .map(item => {
      const reward = itemReward(item)
      return reward === null
        ? null
        : {
            productName: item.productName,
            amount: reward * EXPECTED_REWARD_UNITS,
          }
    })
    .filter(
      (value): value is { productName: string; amount: number } =>
        value !== null
    )
}

/** 상품 옵션 「구성」 한 줄 — 「단품 · 2개 세트 · 3개 세트 외 2개」 */
export function optionSummary(item: ProposalItem) {
  if (item.options.length === 0) return null
  const names = item.options.map(option => option.optionName)
  if (names.length <= 3) return names.join(" · ")
  return `${names.slice(0, 3).join(" · ")} 외 ${names.length - 3}개`
}

/** 옵션마다 가격이 다른가(문서 * 표시) */
export function hasOptionPrice(item: ProposalItem) {
  return item.options.some(option => option.extraPrice !== 0)
}
