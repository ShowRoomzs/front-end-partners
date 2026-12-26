import { PROPOSAL_QUERY_KEYS } from "@/features/proposals/hooks/queryKeys"
import {
  proposalService,
  type ProposalSaveContext,
} from "@/features/proposals/services/proposalService"
import type { ProposalInviteRequestDto } from "@/features/proposals/serverTypes"
import type { ProposalContent } from "@/features/proposals/types"
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"

export function useProposalDetail(proposalId: number | null) {
  return useQuery({
    queryKey: [PROPOSAL_QUERY_KEYS.DETAIL, proposalId],
    queryFn: () => proposalService.getDetail(proposalId!),
    enabled: proposalId !== null,
  })
}

/** 새 제안서 작성 재료 — 브랜드 프로필 · 담당자 · 배송 설정 · 진열 상품 · 서버 초안 */
export function useProposalSources() {
  return useQuery({
    queryKey: [PROPOSAL_QUERY_KEYS.SOURCES],
    queryFn: proposalService.getSources,
  })
}

/** [복제]로 들어온 새 제안서의 처음 값 */
export function useDuplicateContent(proposalId: number | null) {
  return useQuery({
    queryKey: [PROPOSAL_QUERY_KEYS.DUPLICATE, proposalId],
    queryFn: () => proposalService.getDuplicateContent(proposalId!),
    enabled: proposalId !== null,
    staleTime: Infinity,
  })
}

/** P4a 보낸 사람 전체 */
export function useProposalRecipients(proposalId: number, enabled: boolean) {
  return useQuery({
    queryKey: [PROPOSAL_QUERY_KEYS.RECIPIENTS, proposalId],
    queryFn: () => proposalService.getRecipients(proposalId),
    enabled,
  })
}

/** 안내문 미리보기(P3c) — 저장된 제안서만 */
export function useProposalGuideText(proposalId: number | null) {
  return useQuery({
    queryKey: [PROPOSAL_QUERY_KEYS.GUIDE_TEXT, proposalId],
    queryFn: () => proposalService.getGuideText(proposalId!),
    enabled: proposalId !== null,
  })
}

/** 쓰기 뒤 목록 · 상세 · 초안 재료(브랜드 소개) · 보낸 사람을 다시 읽는다 */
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
      context: ProposalSaveContext
    }) =>
      input.proposalId === null
        ? proposalService.create(input.content, input.context)
        : proposalService.update(
            input.proposalId,
            input.content,
            input.context
          ),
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

export function useClosePublicLink() {
  const invalidate = useInvalidateProposals()
  return useMutation({
    mutationFn: (proposalId: number) =>
      proposalService.closePublicLink(proposalId),
    onSuccess: () => invalidate(),
  })
}

/** 미가입 탭 · 미리보기 [PDF 내려받기] · [링크 복사] · [안내문 복사] — 초대 링크를 만든다 */
export function useCreateInvite() {
  const invalidate = useInvalidateProposals()
  return useMutation({
    mutationFn: (input: {
      proposalId: number
      body: ProposalInviteRequestDto
    }) => proposalService.createInvite(input.proposalId, input.body),
    onSuccess: () => invalidate(),
  })
}
