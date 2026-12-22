import { PROPOSAL_QUERY_KEYS } from "@/features/proposals/hooks/queryKeys"
import { proposalService } from "@/features/proposals/services/proposalService"
import type { ProposalContent } from "@/features/proposals/types"
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"

export function useProposalDetail(proposalId: number | null) {
  return useQuery({
    queryKey: [PROPOSAL_QUERY_KEYS.DETAIL, proposalId],
    queryFn: () => proposalService.getDetail(proposalId!),
    enabled: import.meta.env.DEV && proposalId !== null,
  })
}

/** 새 제안서 초안 재료 — 브랜드 프로필 · 담당자 · 배송 설정 · 진열 상품 */
export function useProposalSources() {
  return useQuery({
    queryKey: [PROPOSAL_QUERY_KEYS.SOURCES],
    queryFn: proposalService.getSources,
    enabled: import.meta.env.DEV,
  })
}

/** 쓰기 뒤 목록 · 상세 · 초안 재료(브랜드 소개)를 다시 읽는다 */
export function useInvalidateProposals() {
  const queryClient = useQueryClient()
  return () =>
    Promise.all(
      Object.values(PROPOSAL_QUERY_KEYS).map(key =>
        queryClient.invalidateQueries({ queryKey: [key] })
      )
    )
}

export function useSaveProposal() {
  const invalidate = useInvalidateProposals()
  return useMutation({
    mutationFn: (input: {
      proposalId: number | null
      content: ProposalContent
    }) =>
      input.proposalId === null
        ? proposalService.create(input.content)
        : proposalService.update(input.proposalId, input.content),
    onSuccess: () => invalidate(),
  })
}

export function useDeleteProposals() {
  const invalidate = useInvalidateProposals()
  return useMutation({
    mutationFn: (proposalIds: Array<number>) =>
      proposalService.remove(proposalIds),
    onSuccess: () => invalidate(),
  })
}

export function useDuplicateProposal() {
  const invalidate = useInvalidateProposals()
  return useMutation({
    mutationFn: (proposalId: number) => proposalService.duplicate(proposalId),
    onSuccess: () => invalidate(),
  })
}

export function useClosePublicLink() {
  const invalidate = useInvalidateProposals()
  return useMutation({
    mutationFn: (proposalId: number) =>
      proposalService.closePublicLink(proposalId),
    onSuccess: () => invalidate(),
  })
}

export function useRecordExternalSend() {
  const invalidate = useInvalidateProposals()
  return useMutation({
    mutationFn: proposalService.recordExternal,
    onSuccess: () => invalidate(),
  })
}
