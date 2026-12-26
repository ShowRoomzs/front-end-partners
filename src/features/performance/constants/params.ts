import type { StatusBadgeVariant } from "@/common/components/StatusBadge/StatusBadge"
import { PERFORMANCE_PATH } from "@/features/settlement/constants/params"
import {
  PERFORMANCE_STATUS_GROUPS,
  type PerformanceListParams,
  type PerformanceSort,
  type PerformanceStatusGroup,
  type PerformanceSummary,
} from "@/features/performance/types"

/** 목록 `/performance` · 상세 `/performance/:groupBuyId` — 경로는 정산 관리가 쓰는 상수와 같은 값을 쓴다 */
export const PERFORMANCE_LIST_PATH = PERFORMANCE_PATH

export const performanceDetailPath = (groupBuyId: number) =>
  `${PERFORMANCE_LIST_PATH}/${groupBuyId}`

export const PERFORMANCE_QUERY_KEYS = {
  LIST: "sellerPerformanceList",
  SUMMARY: "sellerPerformanceSummary",
  DETAIL: "sellerPerformanceDetail",
} as const

/**
 * 화면 상태 3종(ui-partner-12 rev.11 · 요청서 T-2) — 서버 `stage`(1220 4단계 `PerformanceStage`) 그대로.
 * 지급 실패여도 금액은 확정이라 「정산 완료」(Y-14 · Z-8 ⑤ · 지급 여부는 정산 관리에서만).
 * 이름은 칩이 요약보다 먼저 그려져야 해서 화면이 든다(서버 `stageLabel`과 같다).
 */
export const PERFORMANCE_GROUP_LABEL: Record<PerformanceStatusGroup, string> = {
  AGGREGATING: "집계 중",
  ADJUSTING: "조정 협의",
  SETTLED: "정산 완료",
}

/** 집계 중 = 중립 · 조정 협의 = 경고(정산 관리와 같은 색) · 정산 완료 = 성공. 정보 · 위험색은 쓰지 않는다 */
export const PERFORMANCE_GROUP_VARIANT: Record<
  PerformanceStatusGroup,
  StatusBadgeVariant
> = {
  AGGREGATING: "neutral",
  ADJUSTING: "warning",
  SETTLED: "success",
}

export const PERFORMANCE_SORT_OPTIONS: Array<{
  value: PerformanceSort
  label: string
}> = [
  { value: "ENDED_DESC", label: "종료일 최신순" },
  { value: "SALES_DESC", label: "거래액 높은순" },
]

export const PERFORMANCE_PAGE_SIZES = [20, 50] as const

export const PERFORMANCE_INITIAL_PARAMS: PerformanceListParams = {
  status: [...PERFORMANCE_STATUS_GROUPS],
  keyword: "",
  sort: "ENDED_DESC",
  page: 1,
  size: 20,
}

/** 원가 입력 한도 — 서버 검증(0 이상 10억 이하 정수)과 같다 */
export const COST_MAX = 1_000_000_000

/** 화면 상태 3종 칩 숫자 — 서버 `stageCounts`(세 키가 항상 있다) */
export function groupCounts(
  summary: PerformanceSummary | undefined
): Record<PerformanceStatusGroup, number> {
  return {
    AGGREGATING: summary?.stageCounts?.AGGREGATING ?? 0,
    ADJUSTING: summary?.stageCounts?.ADJUSTING ?? 0,
    SETTLED: summary?.stageCounts?.SETTLED ?? 0,
  }
}
