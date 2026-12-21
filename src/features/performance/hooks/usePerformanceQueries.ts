import { PERFORMANCE_QUERY_KEYS } from "@/features/performance/constants/params"
import { performanceService } from "@/features/performance/services/performanceService"
import type {
  PerformanceCostRequest,
  PerformanceDetail,
  PerformanceListParams,
} from "@/features/performance/types"
import {
  keepPreviousData,
  useMutation,
  useQuery,
  useQueryClient,
} from "@tanstack/react-query"

export function useGetPerformanceList(params: PerformanceListParams) {
  return useQuery({
    queryKey: [PERFORMANCE_QUERY_KEYS.LIST, params],
    queryFn: () => performanceService.getList(params),
    placeholderData: keepPreviousData,
    retry: 2,
  })
}

export function useGetPerformanceSummary() {
  return useQuery({
    queryKey: [PERFORMANCE_QUERY_KEYS.SUMMARY],
    queryFn: performanceService.getSummary,
    retry: 2,
  })
}

export function useGetPerformanceDetail(groupBuyId: number) {
  return useQuery({
    queryKey: [PERFORMANCE_QUERY_KEYS.DETAIL, groupBuyId],
    queryFn: () => performanceService.getDetail(groupBuyId),
    enabled: Number.isFinite(groupBuyId),
    retry: false,
  })
}

/** 원가 저장 — 응답이 다시 계산한 상세라 캐시를 바로 바꾼다(원가는 목록 · 요약에 나오지 않는다) */
export function useSavePerformanceCost(groupBuyId: number) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (body: PerformanceCostRequest) =>
      performanceService.saveCost(groupBuyId, body),
    onSuccess: detail => {
      queryClient.setQueryData(
        [PERFORMANCE_QUERY_KEYS.DETAIL, groupBuyId],
        detail
      )
    },
  })
}

/**
 * 서버에 아직 없는 값(일별 · 시간대별 · 게시물 정보 · 옵션별 — 요청서 AD) — **DEV에서만** 목업을 만든다.
 * 배포본은 `import.meta.env.DEV`가 false로 바뀌어 목업 모듈이 번들에서 빠지고 항상 null이다(화면은 그 줄을 숨긴다).
 */
export function usePerformanceExtras(detail: PerformanceDetail | undefined) {
  const { data } = useQuery({
    queryKey: [
      PERFORMANCE_QUERY_KEYS.EXTRAS,
      detail?.groupBuyId,
      detail?.status,
    ],
    queryFn: import.meta.env.DEV
      ? async () => {
          const { buildPerformanceExtras } =
            await import("@/features/performance/performance.devMock")
          return detail ? buildPerformanceExtras(detail) : null
        }
      : async () => null,
    enabled: import.meta.env.DEV && !!detail,
    staleTime: Infinity,
  })
  return data ?? null
}
