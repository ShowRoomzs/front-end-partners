import { PROPOSAL_QUERY_KEYS } from "@/features/proposals/hooks/queryKeys"
import {
  proposalService,
  type ProposalSaveContext,
} from "@/features/proposals/services/proposalService"
import type { ProposalInviteRequestDto } from "@/features/proposals/serverTypes"
import type { ProposalContent } from "@/features/proposals/types"
import {
  closedPublicLinkOf,
  publicLinkDeadlineText,
} from "@/features/proposals/utils/publicLink"
import toast from "@/common/lib/toast"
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

/** 공용 링크가 닫혀 있어 받는 사람 없이 내보낼 수 없다 */
export class PublicLinkClosedError extends Error {}

/**
 * 미가입 탭 · 미리보기 [PDF 다운로드] · [링크 복사] · [안내문 복사] — 초대 링크를 만든다.
 * 서버는 받는 사람 없이 부르면 닫은 공용 링크 대신 새 링크를 말없이 연다. 그래서 받는 사람이 없으면 상세를
 * 다시 읽어 닫혀 있지 않을 때만 부른다(다른 창에서 닫은 경우 포함 · AK-52).
 */
export function useCreateInvite() {
  const invalidate = useInvalidateProposals()
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async (input: {
      proposalId: number
      body: ProposalInviteRequestDto
    }) => {
      if (!input.body.handle) {
        const detail = await proposalService.getDetail(input.proposalId)
        queryClient.setQueryData(
          [PROPOSAL_QUERY_KEYS.DETAIL, input.proposalId],
          detail
        )
        if (closedPublicLinkOf(detail)) throw new PublicLinkClosedError()
      }
      return proposalService.createInvite(input.proposalId, input.body)
    },
    onSuccess: () => invalidate(),
  })
}

/**
 * 마감된 공용 링크의 [링크 복사](P4k · AK-125) — 같은 링크가 오늘부터 새 날짜로 다시 열리고 주소를 복사한다.
 * 서버 오류 문구는 인터셉터가 띄운다.
 */
export function useCopyPublicLink() {
  const createInvite = useCreateInvite()
  return useMutation({
    mutationFn: async (proposalId: number) => {
      const invite = await createInvite.mutateAsync({
        proposalId,
        body: { handle: null, message: null, channel: "LINK" },
      })
      try {
        await navigator.clipboard.writeText(invite.url)
      } catch {
        toast.error("복사하지 못했어요")
        return
      }
      toast.neutral("링크를 복사했어요", {
        description:
          publicLinkDeadlineText(invite.replyDeadlineAt) ?? undefined,
      })
    },
  })
}

/** [새 링크 만들기](P4d · P3k · P3l) — 주소가 다른 새 공용 링크를 연다. 닫은 링크는 닫힌 채로 남는다 */
export function useOpenNewPublicLink() {
  const invalidate = useInvalidateProposals()
  return useMutation({
    mutationFn: (proposalId: number) =>
      proposalService.openNewPublicLink(proposalId),
    onSuccess: () => invalidate(),
  })
}
