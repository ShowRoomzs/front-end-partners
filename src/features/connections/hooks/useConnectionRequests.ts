import { apiInstance } from "@/common/lib/apiInstance"
import {
  CONNECTION_QUERY_KEYS,
  THREAD_QUERY_KEYS,
} from "@/features/connections/constants/queryKeys"
import {
  isCreatorKeywordSearchable,
  requestService,
} from "@/features/connections/services/requestService"
import type {
  ActivityHistory,
  SendConnectionRequestBody,
  SendThreadProposalBody,
} from "@/features/connections/types"
import { PROPOSAL_QUERY_KEYS } from "@/features/proposals/hooks/queryKeys"
import {
  keepPreviousData,
  useMutation,
  useQuery,
  useQueryClient,
} from "@tanstack/react-query"

/**
 * 쇼룸명 · @아이디 검색(B1 · P3h) — 2글자부터 · 띄어쓰기 · 밑줄은 빼고 비교(서버 규칙 Y-4).
 * `proposalId`(03a 보내기 창)를 주면 그 제안서의 답을 기다리는 사람이 표시된다.
 */
export function useCreatorCandidates(
  keyword: string,
  proposalId: number | null = null
) {
  const trimmed = keyword.trim()
  return useQuery({
    queryKey: [CONNECTION_QUERY_KEYS.CREATOR_SEARCH, trimmed, proposalId],
    queryFn: () => requestService.searchCandidates(trimmed, proposalId),
    // 1글자(정규화 뒤)면 서버가 400 — 부르지 않는다
    enabled: isCreatorKeywordSearchable(trimmed),
    placeholderData: keepPreviousData,
  })
}

/** 보낸 연결 요청(B7 · B7a 왼쪽) */
export function useSentRequests() {
  return useQuery({
    queryKey: [CONNECTION_QUERY_KEYS.SENT_REQUESTS],
    queryFn: requestService.listSent,
  })
}

/** 보낸 연결 요청 상세(B7 오른쪽) */
export function useSentRequestDetail(requestId: number | null) {
  return useQuery({
    queryKey: [CONNECTION_QUERY_KEYS.SENT_REQUESTS, "detail", requestId],
    queryFn: () => requestService.getSent(requestId!),
    enabled: requestId !== null,
  })
}

/** 요청 · 제안서 쓰기 뒤 다시 읽을 것 — 대화 카드 · 03a 보낸 사람 목록도 함께 */
function useInvalidateRequests() {
  const queryClient = useQueryClient()
  return () =>
    Promise.all(
      [
        CONNECTION_QUERY_KEYS.SENT_REQUESTS,
        CONNECTION_QUERY_KEYS.CREATOR_SEARCH,
        CONNECTION_QUERY_KEYS.THREAD_PROPOSALS,
        CONNECTION_QUERY_KEYS.SENT_PROPOSAL,
        THREAD_QUERY_KEYS.THREAD_MESSAGES,
        THREAD_QUERY_KEYS.THREAD_LIST,
        PROPOSAL_QUERY_KEYS.LIST,
        PROPOSAL_QUERY_KEYS.DETAIL,
        PROPOSAL_QUERY_KEYS.RECIPIENTS,
      ].map(key => queryClient.invalidateQueries({ queryKey: [key] }))
    )
}

/** [요청 보내기] — 토스트 없음(17 T6 「토스트를 띄우지 않는 곳」 · 결과는 보낸 요청 탭의 그 줄) */
export function useSendConnectionRequest() {
  const invalidate = useInvalidateRequests()
  return useMutation({
    mutationFn: (body: SendConnectionRequestBody) => requestService.send(body),
    onSuccess: () => invalidate(),
  })
}

/** [요청 취소](B7b) */
export function useCancelSentRequest() {
  const invalidate = useInvalidateRequests()
  return useMutation({
    mutationFn: (requestId: number) => requestService.cancel(requestId),
    onSuccess: () => invalidate(),
  })
}

/** 이 대화방으로 보낸 제안(A13 패널) */
export function useThreadProposals(threadId: number | null) {
  return useQuery({
    queryKey: [CONNECTION_QUERY_KEYS.THREAD_PROPOSALS, threadId],
    queryFn: () => requestService.listThreadProposals(threadId!),
    enabled: threadId !== null,
  })
}

/** 보낸 제안 한 건(A15 · A13a) — 보낸 때 사본 */
export function useSentProposal(sentProposalId: number | null) {
  return useQuery({
    queryKey: [CONNECTION_QUERY_KEYS.SENT_PROPOSAL, sentProposalId],
    queryFn: () => requestService.getProposal(sentProposalId!),
    enabled: sentProposalId !== null,
  })
}

/** [대화방으로 보내기](P3i · A16) */
export function useSendThreadProposal() {
  const invalidate = useInvalidateRequests()
  return useMutation({
    mutationFn: (body: SendThreadProposalBody) =>
      requestService.sendToThread(body),
    onSuccess: () => invalidate(),
  })
}

/** 「보내기 취소」(A17) */
export function useCancelThreadProposal() {
  const invalidate = useInvalidateRequests()
  return useMutation({
    mutationFn: (sentProposalId: number) =>
      requestService.cancelThreadProposal(sentProposalId),
    onSuccess: () => invalidate(),
  })
}

/** 연결된 인플루언서 활동 이력(A1a · Y-5) — 펼쳤을 때만 읽는다 */
export function useActivityHistory(threadId: number | null, enabled: boolean) {
  return useQuery({
    queryKey: [CONNECTION_QUERY_KEYS.ACTIVITY_HISTORY, threadId],
    queryFn: async () => {
      const { data } = await apiInstance.get<ActivityHistory>(
        `/seller/connections/threads/${threadId}/activity-history`
      )
      return data
    },
    enabled: enabled && threadId !== null,
  })
}

/**
 * 대화방 콘텐츠 초안 카드(A19 ~ A22) — 서버 메시지 응답에 초안 제출 정보가 없어 대화에 놓을 수 없다(DEV 목업만).
 * 서버에 필요한 것: 초안 메시지(threadMessageId)에 제출 id · 계약 · 상태를 실어 주기(Y-22).
 */
export function useDraftSubmissions(creatorId: number | null) {
  return useQuery({
    queryKey: [CONNECTION_QUERY_KEYS.DRAFT_SUBMISSIONS, creatorId],
    queryFn: async () => {
      if (!import.meta.env.DEV) return []
      const mock = await import("@/features/connections/connections.devMock")
      return mock.mockDraftSubmissions(creatorId!)
    },
    enabled: import.meta.env.DEV && creatorId !== null,
  })
}
