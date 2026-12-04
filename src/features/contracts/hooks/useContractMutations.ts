import { CONTRACT_QUERY_KEYS } from "@/features/contracts/constants/queryKeys"
import { contractService } from "@/features/contracts/services/contractService"
import type {
  ContractCreateRequest,
  ContractDetailResponse,
  ContractReviewRequestRequest,
  ContractTerminationRequestBody,
  ContractUpdateRequest,
} from "@/features/contracts/types"
import { useMutation, useQueryClient } from "@tanstack/react-query"

/**
 * 계약 쓰기 11종.
 *
 * **낙관적 업데이트를 쓰지 않는다.** 상태·권한·이력을 전부 서버가 다시 계산해 상세로
 * 돌려주므로, 프론트가 미리 그린 화면은 한 박자 뒤 서버 값으로 덮인다. 성공 후에는
 * 상세·목록·요약(탭 카운트·GNB 배지)을 모두 무효화한다 — 셋이 같이 변한다.
 */
function useInvalidateContract() {
  const queryClient = useQueryClient()

  return () => {
    queryClient.invalidateQueries({ queryKey: [CONTRACT_QUERY_KEYS.DETAIL] })
    queryClient.invalidateQueries({ queryKey: [CONTRACT_QUERY_KEYS.LIST] })
    queryClient.invalidateQueries({ queryKey: [CONTRACT_QUERY_KEYS.SUMMARY] })
  }
}

export function useCreateContract() {
  const invalidate = useInvalidateContract()

  return useMutation({
    mutationFn: (body: ContractCreateRequest) => contractService.create(body),
    onSuccess: invalidate,
  })
}

export function useUpdateContract() {
  const invalidate = useInvalidateContract()

  return useMutation({
    mutationFn: (variables: {
      contractId: number
      body: ContractUpdateRequest
    }) => contractService.update(variables.contractId, variables.body),
    onSuccess: invalidate,
  })
}

export function useDeleteContract() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: (contractId: number) => contractService.delete(contractId),
    // 지운 계약의 상세는 무효화(재조회)가 아니라 제거한다 — 다시 부르면 404가 난다
    onSuccess: (_, contractId) => {
      queryClient.removeQueries({
        queryKey: [CONTRACT_QUERY_KEYS.DETAIL, contractId],
      })
      queryClient.invalidateQueries({ queryKey: [CONTRACT_QUERY_KEYS.LIST] })
      queryClient.invalidateQueries({ queryKey: [CONTRACT_QUERY_KEYS.SUMMARY] })
    },
  })
}

/** 상태 불변 — 무효화할 것이 없다 */
export function useValidateContract() {
  return useMutation({
    mutationFn: (contractId: number) => contractService.validate(contractId),
  })
}

export function useRequestReview() {
  const invalidate = useInvalidateContract()

  return useMutation({
    mutationFn: (variables: {
      contractId: number
      body: ContractReviewRequestRequest
    }) => contractService.requestReview(variables.contractId, variables.body),
    onSuccess: invalidate,
  })
}

export function useCancelReviewRequest() {
  const invalidate = useInvalidateContract()

  return useMutation({
    mutationFn: (contractId: number) =>
      contractService.cancelReviewRequest(contractId),
    onSuccess: invalidate,
  })
}

export function useRequestResend() {
  const invalidate = useInvalidateContract()

  return useMutation({
    mutationFn: (contractId: number) =>
      contractService.requestResend(contractId),
    onSuccess: invalidate,
  })
}

export function useRecordFixedFeePayment() {
  const invalidate = useInvalidateContract()

  return useMutation({
    mutationFn: (contractId: number) =>
      contractService.recordFixedFeePayment(contractId),
    onSuccess: invalidate,
  })
}

export function useDuplicateContract() {
  const invalidate = useInvalidateContract()

  return useMutation({
    mutationFn: (contractId: number) => contractService.duplicate(contractId),
    onSuccess: invalidate,
  })
}

/**
 * 해지 요청 · 철회(기-05) — 응답이 상세 전체라 상세 캐시는 그 값으로 바로 바꾼다(다시 읽지 않는다).
 */
function useApplyContractDetail() {
  const queryClient = useQueryClient()

  return (detail: ContractDetailResponse) => {
    /*
      상세 키는 [DETAIL, id, 목록 조건]이라 접두사로 고른다(같은 id의 문서 키 [DETAIL, id, "document", …]는 뺀다).
      쓰기 응답엔 목록 맥락이 없어 navigation이 비어 있다 — 캐시에 있던 이웃 id를 지켜야
      처리 직후 [‹ 이전] [다음 ›]가 사라지지 않는다.
    */
    queryClient.setQueriesData<ContractDetailResponse>(
      {
        queryKey: [CONTRACT_QUERY_KEYS.DETAIL, detail.contractId],
        predicate: query => query.queryKey[2] !== "document",
      },
      previous =>
        previous ? { ...detail, navigation: previous.navigation } : detail
    )
    queryClient.invalidateQueries({ queryKey: [CONTRACT_QUERY_KEYS.LIST] })
    queryClient.invalidateQueries({ queryKey: [CONTRACT_QUERY_KEYS.SUMMARY] })
  }
}

export function useRequestTermination() {
  const apply = useApplyContractDetail()

  return useMutation({
    mutationFn: (variables: {
      detail: ContractDetailResponse
      body: ContractTerminationRequestBody
    }) =>
      contractService.requestTermination(
        variables.detail.contractId,
        variables.body
      ),
    onSuccess: apply,
  })
}

export function useWithdrawTermination() {
  const apply = useApplyContractDetail()

  return useMutation({
    mutationFn: (detail: ContractDetailResponse) =>
      contractService.withdrawTermination(detail.contractId),
    onSuccess: apply,
  })
}
