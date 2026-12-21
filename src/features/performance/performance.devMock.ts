import type {
  PerformanceDetail,
  PerformanceExtras,
  PerformanceOptionRow,
} from "@/features/performance/types"
import dayjs from "dayjs"

/*
  DEV 전용 목업 — 서버에 아직 없는 성과 값(요청서 AD-A 일별 · AD-B 시간대별 · AD-C 게시물 정보 · AD-J 옵션별).
  `usePerformanceExtras`가 `import.meta.env.DEV`일 때만 동적으로 불러온다 — 배포 번들에는 들어가지 않는다.
  숫자는 상세 응답의 실제 합계(게시물 조회 · 게시물 → 주문 · 상품별 확정 수량)를 날짜 · 시간 · 옵션으로 나눈 것이다.
*/

/** 공구 첫날 · 마지막 날이 큰 모양(시안 D1 08.01 ~ 08.07) */
const DAY_WEIGHTS = [1.0, 0.71, 0.46, 0.37, 0.33, 0.46, 0.83]

/** 0 ~ 23시 — 점심 · 저녁 9시가 큰 모양 */
const HOUR_WEIGHTS = [
  13, 8, 4, 3, 3, 6, 13, 27, 40, 44, 47, 54, 71, 63, 49, 45, 52, 60, 72, 88,
  104, 121, 92, 41,
]

function split(total: number, weights: Array<number>) {
  const sum = weights.reduce((acc, w) => acc + w, 0)
  const parts = weights.map(w => Math.floor((total * w) / sum))
  let rest = total - parts.reduce((acc, n) => acc + n, 0)
  for (let i = 0; rest > 0; i = (i + 1) % parts.length, rest -= 1) parts[i] += 1
  return parts
}

export function buildPerformanceExtras(
  detail: PerformanceDetail
): PerformanceExtras {
  const start = dayjs(detail.periodStart)
  const days = Math.max(
    1,
    Math.min(14, dayjs(detail.periodEnd).diff(start, "day") + 1)
  )
  const weights = Array.from(
    { length: days },
    (_, i) => DAY_WEIGHTS[i % DAY_WEIGHTS.length]
  )
  weights[days - 1] = DAY_WEIGHTS[DAY_WEIGHTS.length - 1]
  const post = detail.traffic.post
  const views = split(post?.impressionCount ?? 0, weights)
  const orders = split(post?.orderCount.value ?? 0, weights)

  const options: Array<PerformanceOptionRow> = detail.sales.products.flatMap(
    product => {
      const quantity = product.confirmedQuantity.value ?? 0
      const sales = product.confirmedSales.value ?? 0
      const [qa, qb] = split(quantity, [6, 4])
      const [sa, sb] = split(sales, [6, 4])
      const [oa, ob] = split(product.orderCount, [6, 4])
      const rate = product.returnRate.value
      return [
        {
          contractItemId: product.contractItemId,
          productName: product.productName,
          optionName: "기본 A",
          priceDelta: 0,
          orderCount: oa,
          confirmedQuantity: qa,
          confirmedSales: sa,
          returnRate: rate == null ? null : Math.max(0, rate - 0.3),
        },
        {
          contractItemId: product.contractItemId,
          productName: product.productName,
          optionName: "기본 B",
          priceDelta: 0,
          orderCount: ob,
          confirmedQuantity: qb,
          confirmedSales: sb,
          returnRate: rate == null ? null : rate + 0.4,
        },
      ]
    }
  )

  return {
    content: {
      post: post
        ? {
            title: `${detail.groupBuyTitle} 게시물(DEV 목업)`,
            createdAt: start.subtract(3, "day").hour(20).minute(10).toJSON(),
            exposureStart: detail.periodStart,
            exposureEnd: detail.periodEnd,
          }
        : null,
      daily: views.map((count, i) => ({
        date: start.add(i, "day").format("YYYY-MM-DD"),
        views: count,
        orders: orders[i],
        hourlyViews: split(count, HOUR_WEIGHTS),
        hourlyOrders: split(orders[i], HOUR_WEIGHTS),
      })),
    },
    options,
  }
}
