import { unitRewardsOf } from "@/common/utils/unitReward"
import { unitReward } from "@/features/contracts/utils/format"
import {
  type Detail,
  hasNamedOptions,
  rewardSourceOf,
  shortProductName,
} from "@/features/groupBuy/utils/view"
import type { PerformanceDetail } from "@/features/performance/types"

/*
  판매 요약 · 상품별 판매(시안 09 B4~B7a)가 그리는 값 하나.
  진행중 · 정산완료 · 중단은 공구 상세 `sales`, 종료(정산 전)는 서버가 `sales`를 내리지 않아
  성과 상세(`/seller/performance/group-buys/{id}`)의 같은 주문 집계를 쓴다.
*/

type Item = Detail["items"][number]

export interface SalesRow {
  item: Item
  quantity: number | null
  /** 서버가 상품별 금액을 내리지 않아 셀 수 없으면 null — 「준비 중」 */
  amount: number | null
  reward: number | null
}

export interface SalesView {
  amount: number | null
  quantity: number | null
  reward: number | null
  /** 「크림 130 · 세럼 88」 */
  breakdown: string
  rows: Array<SalesRow>
}

/** 옵션마다 1개당 리워드가 달라 상품 수량만으로는 리워드를 셀 수 없는 상품 */
function hasMixedRewards(item: Item): boolean {
  return new Set(unitRewardsOf(rewardSourceOf(item))).size > 1
}

/** 옵션이 하나로 정해지면 그 1개당 리워드(원) */
function singleUnitReward(item: Item): number | null {
  return unitRewardsOf(rewardSourceOf(item))[0] ?? null
}

/** 옵션마다 판매가가 달라 상품 수량만으로는 금액을 셀 수 없는 상품 */
function hasMixedPrices(item: Item): boolean {
  return (
    hasNamedOptions(item) &&
    item.options.some(option => option.salePrice !== item.groupBuyPrice)
  )
}

const multiply = (unit: number | null, quantity: number) =>
  unit === null ? null : unit * quantity

/** 셀 수 없는 상품이 하나뿐이면 전체 합계에서 나머지를 뺀 값이 그 상품 몫이다 */
function fillSingleGap(
  rows: Array<SalesRow>,
  key: "amount" | "reward",
  total: number | null
) {
  const unknown = rows.filter(row => row[key] === null)
  if (unknown.length === 1 && total !== null) {
    unknown[0][key] =
      total - rows.reduce((sum, row) => sum + (row[key] ?? 0), 0)
  }
}

function breakdownText(rows: Array<SalesRow>): string {
  const sold = rows.filter(row => row.quantity)
  const names = sold.map(row => shortProductName(row.item.productName))
  return sold
    .map((row, index) => {
      // 줄인 이름이 겹치면(수분 크림 · 영양 크림) 어느 상품인지 모르니 전체 이름을 쓴다
      const isUnique =
        names.indexOf(names[index]) === names.lastIndexOf(names[index])
      const name = isUnique ? names[index] : row.item.productName
      return `${name} ${row.quantity!.toLocaleString("ko-KR")}`
    })
    .join(" · ")
}

export function salesFromDetail(detail: Detail): SalesView {
  const { sales, items } = detail
  const rows = items.map<SalesRow>(item => {
    if (!sales) {
      return { item, quantity: null, amount: null, reward: null }
    }
    const quantity =
      sales.itemQuantities.find(entry => entry.productId === item.productId)
        ?.quantity ?? 0
    // 판매가가 하나면 공구가 · 개당 리워드 × 수량이 서버 계산과 같다
    const isMixed = quantity > 0 && hasMixedPrices(item)
    const isRewardMixed = quantity > 0 && hasMixedRewards(item)
    return {
      item,
      quantity,
      amount: isMixed ? null : multiply(item.groupBuyPrice, quantity),
      reward: isRewardMixed ? null : multiply(singleUnitReward(item), quantity),
    }
  })
  if (sales) {
    fillSingleGap(rows, "amount", sales.amount)
    fillSingleGap(rows, "reward", sales.rewardAmount)
  }
  return {
    amount: sales?.amount ?? null,
    quantity: sales
      ? sales.itemQuantities.reduce((sum, entry) => sum + entry.quantity, 0)
      : null,
    reward: sales?.rewardAmount ?? null,
    breakdown: breakdownText(rows),
    rows,
  }
}

export function salesFromPerformance(
  detail: Detail,
  performance: PerformanceDetail
): SalesView {
  const { products, total } = performance.sales
  const rewardTotal = performance.contract.reward.value
  const rows = detail.items.map<SalesRow>(item => {
    const product = products.find(row => row.productId === item.productId)
    const quantity = product?.confirmedQuantity.value ?? null
    let reward: number | null = null
    if (product && quantity !== null) {
      if (!hasMixedRewards(item)) {
        reward = multiply(singleUnitReward(item), quantity)
      } else if (product.options.length > 0) {
        // 옵션마다 1개당 리워드 × 확정 수량 — 정산과 같은 계산(%로 서명한 계약은 ⌊판매가 × 리워드율⌋)
        reward = product.options.reduce<number | null>((sum, option) => {
          const unit =
            item.rewardRate == null
              ? (item.options.find(row => row.variantId === option.variantId)
                  ?.unitReward ?? null)
              : unitReward(
                  (item.groupBuyPrice ?? 0) + (option.extraPrice ?? 0),
                  item.rewardRate
                )
          const count = option.confirmedQuantity.value
          return sum === null || unit === null || count === null
            ? null
            : sum + unit * count
        }, 0)
      }
    }
    return {
      item,
      quantity,
      amount: product?.confirmedSales.value ?? null,
      reward,
    }
  })
  fillSingleGap(rows, "reward", rewardTotal)
  // 조정 합의로 리워드가 바뀌면 상품별 합이 전체와 어긋난다 — 상품별 칸은 비운다
  const rewardSum = rows.reduce((sum, row) => sum + (row.reward ?? 0), 0)
  if (rewardTotal !== null && rewardSum !== rewardTotal) {
    rows.forEach(row => {
      row.reward = null
    })
  }
  return {
    amount: total.confirmedSales.value,
    quantity: total.confirmedQuantity.value,
    reward: rewardTotal,
    breakdown: breakdownText(rows),
    rows,
  }
}
