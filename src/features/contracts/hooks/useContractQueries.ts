import { CONTRACT_SUMMARY_POLL_INTERVAL } from "@/features/contracts/constants/params"
import { CONTRACT_QUERY_KEYS } from "@/features/contracts/constants/queryKeys"
import { contractService } from "@/features/contracts/services/contractService"
import type {
  ContractDetailNavParams,
  ContractListItem,
  ContractListParams,
} from "@/features/contracts/types"
import { useQueries, useQuery } from "@tanstack/react-query"

export function useGetContractList(
  params: ContractListParams,
  options: { enabled?: boolean } = {}
) {
  return useQuery({
    queryKey: [CONTRACT_QUERY_KEYS.LIST, params],
    queryFn: () => contractService.getList(params),
    enabled: options.enabled,
  })
}

/**
 * 목록 응답에 서명 기한 · 내 서명 여부가 없어(요청서 AK-21) **서명 진행중 행만** 상세에서 읽어 채운다.
 * 서버가 `deadline`을 주면 상세를 부르지 않는다. 못 읽은 행은 그대로 둔다(글이 상태만 말한다).
 */
export function useSigningDeadlines(
  rows: Array<ContractListItem> | undefined
): Array<ContractListItem> {
  const targets = (rows ?? []).filter(
    row => row.status === "SIGNING" && row.deadline === undefined
  )
  const byId = useQueries({
    queries: targets.map(row => ({
      queryKey: [CONTRACT_QUERY_KEYS.DETAIL, row.contractId, {}],
      queryFn: () => contractService.getDetail(row.contractId, {}),
      staleTime: 60_000,
      retry: false,
    })),
    combine: results =>
      new Map(
        results.flatMap(({ data }) =>
          data ? [[data.contractId, data.signature] as const] : []
        )
      ),
  })
  return (rows ?? []).map(row => {
    const signature = byId.get(row.contractId)
    if (!signature || row.deadline !== undefined) return row
    return {
      ...row,
      deadline: signature.brandSignedAt
        ? { type: "MY_SIGNED", deadlineAt: null }
        : { type: "DEADLINE", deadlineAt: signature.deadlineAt },
    }
  })
}

/**
 * 탭 카운트 + GNB 배지. 셸(MainLayout)과 목록이 같은 키를 쓰므로 요청은 한 번만 나간다.
 * 브랜드(SELLER) 전용 API라 크리에이터 계정에서는 호출하지 않는다.
 */
export function useGetContractSummary(enabled: boolean) {
  return useQuery({
    queryKey: [CONTRACT_QUERY_KEYS.SUMMARY],
    queryFn: contractService.getSummary,
    enabled,
    refetchInterval: CONTRACT_SUMMARY_POLL_INTERVAL,
    staleTime: 10_000,
  })
}

/**
 * 상세 — 목록에서 들고 온 조건(탭 · 검색어 · 기간 · 정렬)을 함께 보내면 서버가 그 범위의
 * 이전 · 다음 계약 id(`navigation`)를 계산해 내려준다(시안 `.page-h` [‹ 이전] [다음 ›] · 공구 상세와 같은 방식).
 * 키 셋째 칸이 목록 조건이다 — 쓰기 뒤 캐시를 바꿀 때는 `[DETAIL, contractId]` 접두사로 고른다.
 */
export function useGetContractDetail(
  contractId: number,
  navParams: ContractDetailNavParams = {}
) {
  return useQuery({
    queryKey: [CONTRACT_QUERY_KEYS.DETAIL, contractId, navParams],
    queryFn: () => contractService.getDetail(contractId, navParams),
    enabled: Number.isFinite(contractId) && contractId > 0,
    // 403·404는 "찾을 수 없음" 화면으로 끝낸다 — 재시도해도 결과가 같다
    retry: false,
  })
}

/** 작성 폼 선택지 — 편집 모드에서만 부른다. 상품·연결이 자주 바뀌지 않아 5분간 재사용 */
export function useGetContractFormSources(enabled: boolean) {
  return useQuery({
    queryKey: [CONTRACT_QUERY_KEYS.FORM_SOURCES],
    queryFn: contractService.getFormSources,
    enabled,
    staleTime: 5 * 60_000,
  })
}

/** 표준 조항 — 시행 버전이 바뀌기 전엔 같은 값이라 세션 동안 한 번만 받는다 */
export function useGetContractClauses(enabled: boolean) {
  return useQuery({
    queryKey: [CONTRACT_QUERY_KEYS.CLAUSES],
    queryFn: contractService.getClauses,
    enabled,
    staleTime: Infinity,
  })
}
