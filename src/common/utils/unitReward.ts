/*
  리워드 표시(1231 · AK-114 · AK-115) — 두 가지 계약이 함께 있다.
  - %로 서명한 계약: 서버가 `rewardRate`를 준다. 서명한 그대로 %를 보여 준다.
  - 금액으로 정한 계약: `rewardRate`가 없다(null). 옵션마다 1개당 금액(`unitReward`)을 보여 준다.
*/

export interface RewardSource {
  /** %로 서명한 계약일 때만 */
  rewardRate?: number | null
  /** 상품 1개당 금액 — 옵션 줄에 금액이 없을 때만 쓴다 */
  unitReward?: number | null
  options?: ReadonlyArray<{ unitReward?: number | null }>
}

/** %로 서명한 계약인가 */
export function isRateReward(item: RewardSource): boolean {
  return item.rewardRate !== null && item.rewardRate !== undefined
}

/** 옵션마다 정한 1개당 금액 — 옵션 줄에 없으면 상품 금액 하나 */
export function unitRewardsOf(item: RewardSource): Array<number> {
  const fromOptions = (item.options ?? []).flatMap(option =>
    typeof option.unitReward === "number" ? [option.unitReward] : []
  )
  if (fromOptions.length > 0) {
    return fromOptions
  }
  return typeof item.unitReward === "number" ? [item.unitReward] : []
}

/** 「4,200원」 · 「4,200원 ~ 8,700원」 · 값이 없으면 null */
export function wonRangeText(values: ReadonlyArray<number>): string | null {
  if (values.length === 0) {
    return null
  }
  const min = Math.min(...values)
  const max = Math.max(...values)
  const won = (value: number) => `${value.toLocaleString("ko-KR")}원`
  return min === max ? won(min) : `${won(min)} ~ ${won(max)}`
}

/**
 * 비율(%) — 소수 둘째 자리까지, 끝의 0은 붙이지 않는다(AK-104).
 * 3 → 「3%」 · 3.3 → 「3.3%」 · 3.52 → 「3.52%」
 */
export function percentText(value: number): string {
  return `${Math.round(value * 100) / 100}%`
}

/** 상품 한 줄의 리워드 — %로 서명했으면 「15%」, 아니면 1개당 금액. 아직 없으면 「—」 */
export function rewardText(item: RewardSource): string {
  if (typeof item.rewardRate === "number") {
    return percentText(item.rewardRate)
  }
  return wonRangeText(unitRewardsOf(item)) ?? "—"
}

/** 표 머리 — %로 서명한 계약은 「리워드율」, 아니면 「1개당 리워드」 */
export function rewardColumnLabel(items: ReadonlyArray<RewardSource>): string {
  return items.some(isRateReward) ? "리워드율" : "1개당 리워드"
}
