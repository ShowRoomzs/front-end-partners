import { CONNECTION_QUERY_KEYS } from "@/features/connections/constants/queryKeys"
import {
  IS_REQUEST_MOCK,
  isCreatorKeywordSearchable,
  requestService,
} from "@/features/connections/services/requestService"
import type {
  SendConnectionRequestBody,
  SendThreadProposalBody,
} from "@/features/connections/types"
import {
  keepPreviousData,
  useMutation,
  useQuery,
  useQueryClient,
} from "@tanstack/react-query"

/** 쇼룸명 · @아이디 검색(B1 · P3h) — 2글자부터 · 띄어쓰기 · 밑줄은 빼고 비교(서버 규칙 Y-4) */
export function useCreatorCandidates(keyword: string) {
  const trimmed = keyword.trim()
  return useQuery({
    queryKey: [CONNECTION_QUERY_KEYS.CREATOR_SEARCH, trimmed],
    queryFn: () => requestService.searchCandidates(trimmed),
    // 1글자(정규화 뒤)면 서버가 400 — 부르지 않는다
    enabled: isCreatorKeywordSearchable(trimmed),
    placeholderData: keepPreviousData,
  })
}

/** 보낸 연결 요청(B7 · B7a) — 배포본은 API가 없어 부르지 않는다 */
export function useSentRequests() {
  return useQuery({
    queryKey: [CONNECTION_QUERY_KEYS.SENT_REQUESTS],
    queryFn: requestService.listSent,
    enabled: IS_REQUEST_MOCK,
  })
}

/** 요청 · 제안서 쓰기 뒤 다시 읽을 것 */
function useInvalidateRequests() {
  const queryClient = useQueryClient()
  return () =>
    Promise.all(
      [
        CONNECTION_QUERY_KEYS.SENT_REQUESTS,
        CONNECTION_QUERY_KEYS.CREATOR_SEARCH,
        CONNECTION_QUERY_KEYS.THREAD_PROPOSALS,
        CONNECTION_QUERY_KEYS.ACCEPTED_REQUEST,
      ].map(key => queryClient.invalidateQueries({ queryKey: [key] }))
    )
}

/** [요청 보내기] — 토스트 없음(20 토스트 「토스트를 띄우지 않는 곳」 · 결과는 보낸 요청 탭의 그 줄) */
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

/** 이 인플루언서에게 보낸 제안서(A12 카드 · A13 패널) */
export function useThreadProposals(creatorId: number | null) {
  return useQuery({
    queryKey: [CONNECTION_QUERY_KEYS.THREAD_PROPOSALS, creatorId],
    queryFn: () => requestService.listThreadProposals(creatorId!),
    enabled: IS_REQUEST_MOCK && creatorId !== null,
  })
}

/** 수락된 연결 요청(대화방 첫 카드) */
export function useAcceptedRequest(creatorId: number | null) {
  return useQuery({
    queryKey: [CONNECTION_QUERY_KEYS.ACCEPTED_REQUEST, creatorId],
    queryFn: () => requestService.getAcceptedRequest(creatorId!),
    enabled: IS_REQUEST_MOCK && creatorId !== null,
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

/** 연결된 인플루언서 활동 이력(A1a · Y-5) — 서버 API 없음, DEV 목업만 */
export function useActivityHistory(creatorId: number | null, enabled: boolean) {
  return useQuery({
    queryKey: [CONNECTION_QUERY_KEYS.ACTIVITY_HISTORY, creatorId],
    // 배포 번들에서 목업이 빠지도록 `import.meta.env.DEV`로 직접 감싼다
    queryFn: async () => {
      if (!import.meta.env.DEV) return null
      const mock = await import("@/features/connections/connections.devMock")
      return mock.mockActivityHistory(creatorId!)
    },
    enabled: IS_REQUEST_MOCK && enabled && creatorId !== null,
  })
}

/**
 * 대화방 콘텐츠 초안 카드(A19 ~ A22) — 서버 메시지 응답에 초안 정보가 없어 대화에 놓을 수 없다(DEV 목업만).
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
    enabled: IS_REQUEST_MOCK && creatorId !== null,
  })
}
