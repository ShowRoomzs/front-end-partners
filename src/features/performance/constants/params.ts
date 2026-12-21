import type { StatusBadgeVariant } from "@/common/components/StatusBadge/StatusBadge"
import { PERFORMANCE_PATH } from "@/features/settlement/constants/params"
import {
  PERFORMANCE_STATUS_GROUPS,
  type PerformanceListParams,
  type PerformanceSort,
  type PerformanceStatus,
  type PerformanceStatusCounts,
  type PerformanceStatusGroup,
} from "@/features/performance/types"

/** 목록 `/performance` · 상세 `/performance/:groupBuyId` — 경로는 정산 관리가 쓰는 상수와 같은 값을 쓴다 */
export const PERFORMANCE_LIST_PATH = PERFORMANCE_PATH

export const performanceDetailPath = (groupBuyId: number) =>
  `${PERFORMANCE_LIST_PATH}/${groupBuyId}`

export const PERFORMANCE_QUERY_KEYS = {
  LIST: "sellerPerformanceList",
  SUMMARY: "sellerPerformanceSummary",
  DETAIL: "sellerPerformanceDetail",
  EXTRAS: "sellerPerformanceExtrasDevMock",
} as const

/**
 * 화면 상태 3종(ui-partner-12 rev.11 · 요청서 T-2) ← 서버 성과 상태 6종.
 * 집계 중 = 주문 처리 · 정산 확인 기간 / 조정 협의 / 정산 완료 = 정산 확정 이후(지급 여부는 정산 관리에서만).
 * 분배 실패(PAYOUT_FAILED)도 금액은 확정이라 「정산 완료」로 보인다(Y-14 · 서버 라벨 「분배 실패」는 쓰지 않는다).
 * 서버가 3종으로 묶어 내려 주면(T-2) 이 표를 지운다.
 */
export const PERFORMANCE_GROUP_STATUSES: Record<
  PerformanceStatusGroup,
  Array<PerformanceStatus>
> = {
  COLLECTING: ["AGGREGATING", "REVIEWING"],
  ADJUSTING: ["ADJUSTING"],
  SETTLED: ["PAYOUT_SCHEDULED", "PAID", "PAYOUT_FAILED"],
}

export function statusGroupOf(
  status: PerformanceStatus
): PerformanceStatusGroup {
  return (
    PERFORMANCE_STATUS_GROUPS.find(group =>
      PERFORMANCE_GROUP_STATUSES[group].includes(status)
    ) ?? "COLLECTING"
  )
}

export const PERFORMANCE_GROUP_LABEL: Record<PerformanceStatusGroup, string> = {
  COLLECTING: "집계 중",
  ADJUSTING: "조정 협의",
  SETTLED: "정산 완료",
}

/** 집계 중 = 중립 · 조정 협의 = 경고(정산 관리와 같은 색) · 정산 완료 = 성공. 정보 · 위험색은 쓰지 않는다 */
export const PERFORMANCE_GROUP_VARIANT: Record<
  PerformanceStatusGroup,
  StatusBadgeVariant
> = {
  COLLECTING: "neutral",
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

/**
 * 성과 보고서 PDF(R1 · AA-2 · 요청서 AD) — 서버 API(`GET /v1/seller/performance/group-buys/{id}/report`)가 생기면 true.
 * false인 동안 배포본은 버튼을 비활성(「준비 중」)으로 두고, DEV만 받기 창까지 열어 본다.
 */
export const PERFORMANCE_REPORT_API_READY = false

/** 견본(1220 개발전달/5_샘플_PDF) — DEV 안내 문구에만 쓴다 */
export const PERFORMANCE_REPORT_SAMPLE =
  "1220 개발전달/5_샘플_PDF/SHOWROOMZ_성과보고서_견본_파트너센터_v0_8.pdf"

/** 서버 상태 칩 숫자(6종) → 화면 상태 3종 */
export function groupCounts(
  counts: PerformanceStatusCounts | undefined
): Record<PerformanceStatusGroup, number> {
  const sum = (group: PerformanceStatusGroup) =>
    PERFORMANCE_GROUP_STATUSES[group].reduce(
      (total, status) => total + (counts?.[status] ?? 0),
      0
    )
  return {
    COLLECTING: sum("COLLECTING"),
    ADJUSTING: sum("ADJUSTING"),
    SETTLED: sum("SETTLED"),
  }
}
