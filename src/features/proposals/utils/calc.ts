import { wonRangeText } from "@/common/utils/unitReward"
import type {
  ProposalContent,
  ProposalItem,
  ProposalItemOption,
} from "@/features/proposals/types"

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

/** 리워드율 한도(%) — 서버 `ProposalItemRules`와 같다 */
export const REWARD_RATE_MAX = 90

/**
 * 옵션 한 줄의 1개당 리워드 — 보낸 사본은 적힌 금액, 작성 중에는 옵션 공구가 × 리워드율(원 단위 버림).
 * 소수 오차가 나지 않게 율을 10배 한 정수로 계산한다.
 */
export function optionReward(
  item: ProposalItem,
  option: ProposalItemOption
): number | null {
  if (typeof option.unitReward === "number") return option.unitReward
  const price = optionPrice(item, option.extraPrice)
  const rate = item.rewardRate
  if (price === null || rate === null || rate > REWARD_RATE_MAX) return null
  return Math.floor((price * Math.round(rate * 10)) / 1000)
}

const itemRewards = (item: ProposalItem) =>
  item.options
    .map(option => optionReward(item, option))
    .filter((value): value is number => value !== null)

/** 상품의 1개당 리워드 — 「3,360원 ~ 11,010원」 · 하나뿐이면 「3,840원」 · 아직 없으면 null */
export const itemRewardLabel = (item: ProposalItem) =>
  wonRangeText(itemRewards(item))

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
  wonRangeText(content.items.flatMap(itemRewards))
