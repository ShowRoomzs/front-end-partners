import { unitRewardsOf, wonRangeText } from "@/common/utils/unitReward"
import type { ProposalContent, ProposalItem } from "@/features/proposals/types"

/** 「28,000」 */
export const formatNumber = (value: number) => value.toLocaleString("ko-KR")
/** 「28,000원」 */
export const formatWon = (value: number) => `${formatNumber(value)}원`

/** 「30만 원」 · 만 원으로 떨어지지 않으면 「305,000원」 */
export const manwon = (amount: number) =>
  amount % 10000 === 0
    ? `${formatNumber(amount / 10000)}만 원`
    : formatWon(amount)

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

/** 할인율(%) — 공구가가 규칙에 맞을 때만 */
export function discountRate(item: ProposalItem): number | null {
  if (!isValidGroupBuyPrice(item) || item.regularPrice <= 0) return null
  return Math.round(
    ((item.regularPrice - item.groupBuyPrice!) / item.regularPrice) * 100
  )
}

/** 이름 있는 옵션만 — 옵션 없는 상품은 이름 없는 한 줄뿐이라 빈 목록이다 */
export const namedOptions = (item: ProposalItem) =>
  item.options.filter(option => option.optionName !== "")

/** 옵션 한 줄의 공구가 — 공구가가 규칙에 맞을 때만(공구가 + 옵션가) */
export function optionPrice(item: ProposalItem, extraPrice: number) {
  return isValidGroupBuyPrice(item) ? item.groupBuyPrice! + extraPrice : null
}

/** 상품의 1개당 리워드 — 「3,360원 ~ 11,010원」 · 하나뿐이면 「3,840원」 · 아직 없으면 null */
export const itemRewardLabel = (item: ProposalItem) =>
  wonRangeText(unitRewardsOf(item))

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

/** 제안서 전체의 1개당 리워드 — 「1,630원 ~ 11,010원」 */
export const rewardRangeLabel = (content: ProposalContent) =>
  wonRangeText(content.items.flatMap(item => unitRewardsOf(item)))
