export const CONNECTION_QUERY_KEYS = {
  CREATOR_SEARCH: "connectionCreatorSearch",
  /** 보낸 연결 요청(B7 · B7a) */
  SENT_REQUESTS: "connectionSentRequests",
  /** 이 인플루언서에게 보낸 제안서(A13) */
  THREAD_PROPOSALS: "connectionThreadProposals",
  /** 수락된 연결 요청 — 대화방 첫 카드 */
  ACCEPTED_REQUEST: "connectionAcceptedRequest",
  /** 연결된 인플루언서 활동 이력(A1a) */
  ACTIVITY_HISTORY: "connectionActivityHistory",
  /** 대화방 콘텐츠 초안 카드(A19) */
  DRAFT_SUBMISSIONS: "connectionDraftSubmissions",
} as const

export const THREAD_QUERY_KEYS = {
  THREAD_LIST: "threadList",
  THREAD_SUMMARY: "threadSummary",
  THREAD_MESSAGES: "threadMessages",
  /** 이슈 스레드의 고정 카드 · 제안 목록 · 권한 */
  THREAD_ADJUSTMENT: "threadAdjustment",
} as const
