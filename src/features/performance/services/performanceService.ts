import { apiInstance } from "@/common/lib/apiInstance"
import { paramsToSearchParams } from "@/common/utils/paramsToSearchParams"
import { saveBlob } from "@/features/claims/services/claimService"
import { PERFORMANCE_GROUP_STATUSES } from "@/features/performance/constants/params"
import {
  PERFORMANCE_SORTS,
  PERFORMANCE_STATUS_GROUPS,
  type PerformanceCostRequest,
  type PerformanceDetail,
  type PerformanceListPage,
  type PerformanceListParams,
  type PerformanceSummary,
} from "@/features/performance/types"

/**
 * 성과 관리(ui-partner-12 rev.15) — `SellerPerformanceController`(48 설계서).
 */
const BASE_URL = "/seller/performance"

/**
 * 화면 상태 3종 → 서버 상태. 전부 고르면 생략과 같다(서버: 생략 = 전부).
 * 주소창의 옛 값(서버 상태 이름 등)은 걸러 낸다.
 */
function toListSearchParams(params: PerformanceListParams) {
  const groups = PERFORMANCE_STATUS_GROUPS.filter(group =>
    params.status.includes(group)
  )
  const status =
    groups.length === PERFORMANCE_STATUS_GROUPS.length
      ? []
      : groups.flatMap(group => PERFORMANCE_GROUP_STATUSES[group])
  return paramsToSearchParams({
    page: params.page,
    size: params.size,
    keyword: params.keyword.trim(),
    status,
    sort: PERFORMANCE_SORTS.includes(params.sort) ? params.sort : null,
  })
}

export const performanceService = {
  /** 실패는 목록 화면이 직접 그린다(「성과 목록을 불러오지 못했어요」) — 인터셉터 토스트를 끈다 */
  getList: async (params: PerformanceListParams) => {
    const { data } = await apiInstance.get<PerformanceListPage>(
      `${BASE_URL}/group-buys`,
      { params: toListSearchParams(params), suppressErrorToast: true }
    )
    return data
  },

  /** KPI 8칸 · 상태 칩 건수 — 검색어 · 상태 칩과 무관한 전체 기준(모집단 = 정산 완료) */
  getSummary: async () => {
    const { data } = await apiInstance.get<PerformanceSummary>(
      `${BASE_URL}/summary`
    )
    return data
  },

  /**
   * 남의 공구 · 없는 공구는 404 `GROUP_BUY_NOT_FOUND`.
   * 실패(없음 · 그 밖의 오류)는 상세 화면이 직접 그린다 — 인터셉터 토스트를 끈다.
   */
  getDetail: async (groupBuyId: number) => {
    const { data } = await apiInstance.get<PerformanceDetail>(
      `${BASE_URL}/group-buys/${groupBuyId}`,
      { suppressErrorToast: true }
    )
    return data
  },

  /**
   * 원가 저장(전체 교체) — 저장 뒤 다시 계산한 상세를 돌려준다.
   * 실패 문구(집계 중 잠김 · 항목 불일치 · 금액 범위)는 화면이 서버 문구로 띄우므로 인터셉터 토스트를 끈다.
   */
  saveCost: async (groupBuyId: number, body: PerformanceCostRequest) => {
    const { data } = await apiInstance.put<PerformanceDetail>(
      `${BASE_URL}/group-buys/${groupBuyId}/cost`,
      body,
      { suppressErrorToast: true }
    )
    return data
  },

  /**
   * 성과 보고서 PDF(R1 · AA-2) — **서버에 아직 없다**(요청서 AD 제안 경로).
   * `PERFORMANCE_REPORT_API_READY`가 false인 동안 화면이 부르지 않는다.
   * `includeProfit` = 「원가 · 수익 쪽 넣기」(기본 꺼짐). 기본 파일명은 R1 「SHOWROOMZ_성과보고서_공구번호.pdf」.
   */
  downloadReport: async (groupBuyId: number, includeProfit: boolean) => {
    const response = await apiInstance.get<Blob>(
      `${BASE_URL}/group-buys/${groupBuyId}/report`,
      { params: { includeProfit }, responseType: "blob" }
    )
    const header = String(response.headers["content-disposition"] ?? "")
    const encoded = /filename\*=UTF-8''([^;]+)/i.exec(header)?.[1]
    saveBlob(
      response.data,
      encoded
        ? decodeURIComponent(encoded)
        : `SHOWROOMZ_성과보고서_${groupBuyId}.pdf`
    )
  },
}
