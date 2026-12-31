/*
  「리워드 (1개당)」 칸의 규칙(1231 · AK-114) — 제안서와 계약이 같은 규칙을 쓴다.

  - 기본 옵션의 금액을 적으면 나머지 옵션을 판매가(공구가 + 옵션 추가금)와 같은 비율로 채운다.
  - 직접 수정한 옵션은 다시 채우지 않는다. 비우면 다시 채울 수 있다.
  - 공구가를 나중에 적으면 칸을 벗어날 때 빈 옵션만 채운다.
  - 칸을 벗어나면 10원 단위로 반올림한다. 0이 되면 빈 칸이다.
  - 90%를 넘는지는 옵션마다 그 옵션의 판매가로 본다.

  서버와 주고받는 이름(`options[]: { variantId, unitReward }`)은 `contractForm.ts` · `serverMap.ts`에서만 쓴다.
*/

/** 리워드는 판매가의 90%까지 */
export const UNIT_REWARD_MAX_PERCENT = 90
const UNIT = 10

export interface RewardOption {
  /** 옵션 추가금 — 기본 옵션은 0. 삭제된 옵션처럼 알 수 없으면 null */
  extraPrice: number | null
  /** 1개당 리워드(원) */
  unitReward: number | null
  /** 직접 적었거나 저장 · 가져온 금액 — 자동으로 바꾸지 않는다 */
  rewardManual: boolean
}

/** 10원 단위 반올림 · 0이면 null(빈 칸) */
export function roundToTen(value: number | null): number | null {
  if (value === null) return null
  return Math.round(value / UNIT) * UNIT || null
}

/** 옵션의 판매가 = 공구가 + 옵션 추가금 */
export function optionSalePrice(
  price: number | null,
  extraPrice: number | null
): number | null {
  return price === null || extraPrice === null ? null : price + extraPrice
}

/** 리워드가 그 옵션 판매가의 `percent`%를 넘는가 — 공구가를 아직 모르면 넘지 않은 것으로 본다 */
export function isRewardOver(
  price: number | null,
  option: Pick<RewardOption, "extraPrice" | "unitReward">,
  percent: number = UNIT_REWARD_MAX_PERCENT
): boolean {
  const sale = optionSalePrice(price, option.extraPrice)
  return (
    !!sale &&
    option.unitReward !== null &&
    option.unitReward * 100 > sale * percent
  )
}

/** 기본 옵션의 금액으로 나머지를 채운다 — 공구가가 없거나 기본 금액이 90%를 넘으면 그대로 둔다 */
function fillFrom<T extends RewardOption>(
  options: Array<T>,
  baseIndex: number,
  price: number | null,
  onlyEmpty: boolean
): Array<T> {
  const base = options[baseIndex]
  const baseSale = base ? optionSalePrice(price, base.extraPrice) : null
  if (!base?.unitReward || !baseSale || isRewardOver(price, base)) {
    return options
  }
  const ratio = base.unitReward / baseSale
  return options.map((option, index) => {
    const sale = optionSalePrice(price, option.extraPrice)
    if (
      index === baseIndex ||
      sale === null ||
      option.rewardManual ||
      (onlyEmpty && option.unitReward !== null)
    ) {
      return option
    }
    return { ...option, unitReward: roundToTen(ratio * sale) }
  })
}

/** 금액을 적는 동안 — 기본 옵션이면 나머지를 채우고, 다른 옵션이면 직접 수정한 것으로 표시한다 */
export function typeReward<T extends RewardOption>(
  options: Array<T>,
  index: number,
  value: number | null,
  price: number | null,
  baseIndex: number
): Array<T> {
  const next = options.map((option, i) =>
    i === index
      ? { ...option, unitReward: value, rewardManual: value !== null }
      : option
  )
  return index === baseIndex ? fillFrom(next, baseIndex, price, false) : next
}

/** 리워드 칸을 벗어날 때 — 10원 단위로 반올림한다. 달라졌을 때만 다시 채운다 */
export function blurReward<T extends RewardOption>(
  options: Array<T>,
  index: number,
  price: number | null,
  baseIndex: number
): Array<T> {
  const value = options[index]?.unitReward ?? null
  const rounded = roundToTen(value)
  return rounded === value
    ? options
    : typeReward(options, index, rounded, price, baseIndex)
}

/** 공구가 칸을 벗어날 때 — 빈 옵션만 채운다 */
export function fillEmptyRewards<T extends RewardOption>(
  options: Array<T>,
  price: number | null,
  baseIndex: number
): Array<T> {
  return fillFrom(options, baseIndex, price, true)
}

/** 기본 옵션의 자리 — 추가금이 0인 첫 옵션(공구가 칸이 이 옵션의 값이다) */
export function baseOptionIndex(options: ReadonlyArray<RewardOption>): number {
  return Math.max(
    options.findIndex(option => option.extraPrice === 0),
    0
  )
}

/** 저장 · 가져온 금액은 직접 적은 것으로 본다 */
export function savedReward(
  value: number | null | undefined
): Pick<RewardOption, "unitReward" | "rewardManual"> {
  const unitReward = value ?? null
  return { unitReward, rewardManual: unitReward !== null }
}
