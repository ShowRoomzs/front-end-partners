import { PROPOSAL_QUERY_KEYS } from "@/features/proposals/hooks/queryKeys"
import { proposalService } from "@/features/proposals/services/proposalService"
import type {
  ProposalContent,
  ProposalExternalMethod,
} from "@/features/proposals/types"
import { publicLinkDeadlineText } from "@/features/proposals/utils/publicLink"
import toast from "@/common/lib/toast"
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"

export function useProposalDetail(proposalId: number | null) {
  return useQuery({
    queryKey: [PROPOSAL_QUERY_KEYS.DETAIL, proposalId],
    queryFn: () => proposalService.getDetail(proposalId!),
    enabled: proposalId !== null,
  })
}

/** 작성 재료 — 진열 상품 · 새 제안서의 처음 값 */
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

/** P4g 연락처 창 — 열 때만 읽는다 */
export function useProposalContact(
  proposalId: number | null,
  contactId: number | null
) {
  return useQuery({
    queryKey: [PROPOSAL_QUERY_KEYS.CONTACT, proposalId, contactId],
    queryFn: () => proposalService.getContact(proposalId!, contactId!),
    enabled: proposalId !== null && contactId !== null,
    // 보관 기한이 지나 지운 연락처는 404 — 다시 읽지 않는다
    retry: false,
  })
}

/** 안내문 미리보기(P3a) — 저장된 제안서만 */
export function useProposalGuideText(proposalId: number | null) {
  return useQuery({
    queryKey: [PROPOSAL_QUERY_KEYS.GUIDE_TEXT, proposalId],
    queryFn: () => proposalService.getGuideText(proposalId!),
    enabled: proposalId !== null,
  })
}

/** 쓰기 뒤 목록 · 상세 · 작성 재료 · 보낸 사람을 다시 읽는다 */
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
      /** 고칠 때 — 읽은 때의 버전 */
      version: number | null
    }) =>
      input.proposalId === null
        ? proposalService.create(input.content)
        : proposalService.update(
            input.proposalId,
            input.content,
            input.version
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

/**
 * [링크 복사] · [안내문 복사](P3a · P3e · P4k) — 복사한 날부터 회신 기한을 새로 센다(AK-125). 창은 닫지 않고 토스트만.
 * 서버 오류 문구는 인터셉터가 띄운다. 다른 창에서 링크를 닫았으면 409라, 상세를 다시 읽어 [새 링크 만들기]를 보인다.
 */
export function useCopyInvite() {
  const invalidate = useInvalidateProposals()
  return useMutation({
    mutationFn: async (input: {
      proposalId: number
      channel: ProposalExternalMethod
    }) => {
      const invite = await proposalService.createInvite(input.proposalId)
      const isLink = input.channel === "LINK"
      try {
        await navigator.clipboard.writeText(
          isLink ? invite.url : invite.guideText.text
        )
      } catch {
        toast.error("복사하지 못했어요")
        return
      }
      toast.neutral(isLink ? "링크를 복사했어요" : "안내문을 복사했어요", {
        description:
          publicLinkDeadlineText(invite.replyDeadlineAt) ?? undefined,
      })
    },
    onSettled: () => invalidate(),
  })
}

/** [새 링크 만들기](P4d · P3k · P3l · 입점 탭) — 주소가 다른 새 공용 링크를 연다. 닫은 링크는 닫힌 채로 남는다 */
export function useOpenNewPublicLink() {
  const invalidate = useInvalidateProposals()
  return useMutation({
    mutationFn: (proposalId: number) =>
      proposalService.renewPublicLink(proposalId),
    onSuccess: () => invalidate(),
  })
}
