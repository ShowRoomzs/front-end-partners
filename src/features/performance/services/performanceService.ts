import { apiInstance } from "@/common/lib/apiInstance"
import toast from "@/common/lib/toast"
import { paramsToSearchParams } from "@/common/utils/paramsToSearchParams"
import { saveBlob } from "@/features/claims/services/claimService"
import {
  PERFORMANCE_SORTS,
  PERFORMANCE_STATUS_GROUPS,
  type PerformanceCostRequest,
  type PerformanceDetail,
  type PerformanceListPage,
  type PerformanceListParams,
  type PerformanceSummary,
} from "@/features/performance/types"
import { isAxiosError } from "axios"

/**
 * 성과 관리(ui-partner-12 rev.15) — `SellerPerformanceController`(48 설계서).
 */
const BASE_URL = "/seller/performance"

/**
 * 화면 상태 3종 → 쿼리 `stage`(서버 `PerformanceStage` · 옛 `status` 6종은 보내지 않는다).
 * 전부 고르면 생략과 같다(서버: 생략 = 전부). 주소창의 옛 값(`COLLECTING` · 서버 6종 이름 등)은 걸러 낸다.
 */
function toListSearchParams(params: PerformanceListParams) {
  const groups = PERFORMANCE_STATUS_GROUPS.filter(group =>
    params.status.includes(group)
  )
  return paramsToSearchParams({
    page: params.page,
    size: params.size,
    keyword: params.keyword.trim(),
    stage: groups.length === PERFORMANCE_STATUS_GROUPS.length ? [] : groups,
    sort: PERFORMANCE_SORTS.includes(params.sort) ? params.sort : null,
  })
}

/**
 * 파일 응답은 실패해도 본문이 Blob이라 공용 인터셉터가 서버 문구를 못 읽는다 — 여기서 풀어 띄운다
 * (409 정산 완료 전 · 409 원가 미입력 · 503 생성 실패 — 설계서 63 2절 · 6절).
 */
async function toastBlobError(error: unknown) {
  let message =
    "요청을 처리하지 못했어요. 네트워크 연결을 확인한 뒤 다시 시도해 주세요."
  if (isAxiosError(error) && error.response?.data instanceof Blob) {
    try {
      const body = JSON.parse(await error.response.data.text())
      if (typeof body?.message === "string") message = body.message
    } catch {
      // JSON이 아니면 기본 문구를 쓴다
    }
  }
  toast.error(message)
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
   * 성과 보고서 PDF(R1 · AA-2 · 설계서 63) — `GET /group-buys/{id}/report?includeProfitability=`.
   * 정산 완료만(그 밖 409) · 저장하지 않고 요청마다 만든다. `includeProfitability` = 「원가 · 수익 쪽 넣기」(기본 꺼짐 ·
   * 개당 원가를 모두 적어야 한다 — 아니면 409). 서버 파일명은 `SHOWROOMZ_성과보고서_{공구번호}.pdf` —
   * 헤더를 못 읽으면 공구 ID로 같은 모양을 짓는다.
   */
  downloadReport: async (groupBuyId: number, includeProfitability: boolean) => {
    try {
      const response = await apiInstance.get<Blob>(
        `${BASE_URL}/group-buys/${groupBuyId}/report`,
        {
          params: { includeProfitability },
          responseType: "blob",
          suppressErrorToast: true,
        }
      )
      const header = String(response.headers["content-disposition"] ?? "")
      const encoded = /filename\*=UTF-8''([^;]+)/i.exec(header)?.[1]
      saveBlob(
        response.data,
        encoded
          ? decodeURIComponent(encoded)
          : `SHOWROOMZ_성과보고서_${groupBuyId}.pdf`
      )
    } catch (error) {
      await toastBlobError(error)
      throw error
    }
  },
}
