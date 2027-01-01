import { apiInstance } from "@/common/lib/apiInstance"
import type { BaseParams, PageResponse } from "@/common/types/page"
import type { ProposalSaleMethod } from "@/features/proposals/types"
import type { DraftSubmissionStatus } from "@/features/connections/types"
import type { ConnectionStatus } from "@/features/connections/services/connectionService"

/** 발신자 구분 — 백엔드 ParticipantType과 1:1 */
export type ParticipantType = "SELLER" | "CREATOR" | "ADMIN"

/** 첨부 종류 — 압축 파일은 서버가 DOCUMENT로 분류해 내려준다 */
export type AttachmentType = "IMAGE" | "VIDEO" | "DOCUMENT"

/**
 * 첨부 업로드 상태.
 *
 * 메시지 조회 응답에는 사실상 `UPLOADED`만 온다 — 전송된 메시지에 붙은 첨부는
 * 이미 검증을 통과한 것들이다. `REJECTED`는 서버가 HeadObject 검증에서
 * 위조를 잡아낸 경우이고, `PENDING`은 전송 전 단계라 화면엔 거의 안 나온다.
 */
export type AttachmentStatus = "PENDING" | "UPLOADED" | "REJECTED"

export interface AttachmentSummary {
  attachmentId: number
  status: AttachmentStatus
  attachmentType: AttachmentType
  /**
   * CDN URL — **화면에 보여줄 때만** 쓴다(이미지 썸네일·라이트박스, 영상 재생).
   * 저장(다운로드)에는 쓰지 않는다 — `getDownloadUrls`로 매번 새로 서명받아야
   * 원본 파일명으로 저장되고 미리보기로 열리지 않는다(아래 주석 참고).
   */
  fileUrl: string | null
  originalName: string
  extension: string
  sizeBytes: number
  /** 영상 재생시간 — 표시용 참고값이라 없을 수 있다(브라우저가 못 읽는 코덱 등) */
  durationSeconds: number | null
  sortOrder: number | null
}

/**
 * 스레드 종류 — 같은 상대의 줄이 여럿일 수 있어 이 값으로 구분한다.
 * GROUP_BUY_ISSUE · GROUP_BUY_FULFILLMENT는 폐기 이력이라 새로 생기지 않는다.
 */
export type ThreadKind =
  | "CONNECTION"
  | "SETTLEMENT_ADJUSTMENT"
  | "GROUP_BUY_ISSUE"
  | "GROUP_BUY_FULFILLMENT"

/** 정산 조정 협의 상태 — 백엔드 `AdjustmentStatus`. WITHDRAWN = 요청 철회(1021 기-14 · 원래 금액 확정) */
export type AdjustmentStatus = "OPEN" | "AGREED" | "EXPIRED" | "WITHDRAWN"

/** 뷰어 기준 차례 — 반대 뒤에는 OPEN_FLOOR(양측 모두 제안 가능). 서버가 정한다 */
export type AdjustmentTurn = "MY_TURN" | "THEIR_TURN" | "OPEN_FLOOR" | "CLOSED"

export type AdjustmentTone =
  | "INFO"
  | "SUCCESS"
  | "WARNING"
  | "DANGER"
  | "NEUTRAL"

/** 정산 조정의 당사자 — 백엔드 `SettlementParty` */
export type SettlementParty = "SELLER" | "CREATOR"

/** 목록 줄의 정산 조정 표시(`ThreadAdjustmentBadge`) — kind = SETTLEMENT_ADJUSTMENT일 때만 */
export interface ThreadAdjustmentBadge {
  adjustmentId: number
  status: AdjustmentStatus
  statusLabel: string
  turn: AdjustmentTurn
  /** 「내 응답 필요」 · 「상대 응답 대기」 · 「협의 중」 · 「종료」 */
  turnLabel: string
  turnTone: AdjustmentTone
  deadlineAt: string
  /** D-N — 종료 뒤 null */
  remainingBusinessDays: number | null
}

export interface ThreadListItem {
  threadId: number
  counterpartName: string
  counterpartImageUrl: string | null
  /** 운영자 고정 채널 — 서버가 이미 최상단으로 정렬해 내려준다(§13-3) */
  operatorChannel: boolean
  /** [계약 작성] 시 초안 생성 요청에 그대로 보낸다 — 운영자 채널이면 null */
  creatorId: number | null
  connectionId: number
  /** [계약 작성] 버튼 게이트(§13-5) */
  connectionStatus: ConnectionStatus
  lastMessagePreview: string | null
  lastMessageAt: string | null
  unreadCount: number
  kind: ThreadKind
  /** 공구 3자 스레드(이슈)의 공구 — CONNECTION이면 null */
  groupBuyId: number | null
  groupBuyTitle: string | null
  adjustment: ThreadAdjustmentBadge | null
}

export interface ThreadSummaryResponse {
  unreadCount: number
}

/** 시스템 카드 종류 — 백엔드 `MessageCardType`(계약 4 · 공구 1 · 정산 조정 9 · 계정 이용 정지 2) */
export type MessageCardType =
  | "CONTRACT_RESEND_REQUEST"
  | "CONTRACT_ADMIN_CANCELED"
  | "CONTRACT_CLOSE_CONSENT_REQUEST"
  | "CONTRACT_TERMINATED"
  | "GROUP_BUY_SUSPENSION_NOTICE"
  | "ACCOUNT_SUSPENDED"
  | "ACCOUNT_SUSPENSION_RELEASED"
  | "SETTLEMENT_ADJUSTMENT_WITHDRAWN"
  | "SETTLEMENT_ADJUSTMENT_OPENED"
  | "SETTLEMENT_ADJUSTMENT_REQUEST"
  | "SETTLEMENT_ADJUSTMENT_COUNTER"
  | "SETTLEMENT_ADJUSTMENT_ACCEPTED"
  | "SETTLEMENT_ADJUSTMENT_REJECTED"
  | "SETTLEMENT_ADJUSTMENT_DEADLINE_NOTICE"
  | "SETTLEMENT_ADJUSTMENT_AGREED"
  | "SETTLEMENT_ADJUSTMENT_EXPIRED"
  /** 소통 스레드 자동 안내(12-10 2-4 · 05b) — `event`에 이벤트 코드 · 문장 · 링크 */
  | "THREAD_EVENT"
  /** 연결 요청 수락 — 스레드 첫 카드(04 A12) · `connectionRequest` + 붙은 제안서 `proposal` */
  | "CONNECTION_REQUEST_ACCEPTED"
  /** 제안서 카드(04 A12 · A16) — `proposal`에 사본 요약 + 상태 줄 */
  | "PROPOSAL_SENT"
  /** 회색 한 줄 — 수락 · 거절 · 보내기 취소(state 없음) */
  | "PROPOSAL_ACCEPTED"
  | "PROPOSAL_REJECTED"
  | "PROPOSAL_CANCELED"
  /** 회색 한 줄 — 답하기 전 제안서를 수정함(AK-120) */
  | "PROPOSAL_MODIFIED"
  /** 운영팀 스레드(05b W4 ~ W5) — 소비자 문의 확인 · 공지 · 상품 다시 진열 */
  | "CONSUMER_INQUIRY_CHECK"
  | "OPERATOR_BROADCAST"
  | "PRODUCT_RELISTED"

/**
 * 자동 안내 이벤트 코드 — 백엔드 `ThreadEventCode`(origin/main 5fe54620 · 05b · 04b W4 E2 ~ E16).
 * 화면은 `text`를 그대로 쓰므로 모르는 코드도 문자열로 받는다. 운영팀 채널 안내(과세유형 · 계좌 변경 등)는 인플루언서 쪽이다.
 */
export type ThreadEventCode =
  | "CONTRACT_ARRIVED"
  | "CONTRACT_SIGNED"
  | "CONTRACT_CANCELED"
  | "CONTRACT_DECLINED"
  | "CONTRACT_EXPIRED"
  | "CONTRACT_TERMINATED"
  | "GROUP_BUY_SCHEDULED"
  | "GROUP_BUY_STARTED"
  | "GROUP_BUY_ENDED"
  | "GROUP_BUY_SUSPENDED"
  | "POST_REJECTED"
  | "SETTLEMENT_CREATED"
  | "ADJUSTMENT_REQUESTED"
  | "SETTLEMENT_CONFIRMED"
  | "TAX_INVOICE_REQUESTED"
  | "TAX_INVOICE_SUBMITTED"
  | "TAX_INVOICE_VERIFIED"
  | "TAX_INVOICE_REJECTED"
  | "CASH_RECEIPT_SUBMITTED"
  | "CASH_RECEIPT_CONFIRMED"
  | "CASH_RECEIPT_REJECTED"
  | "PAYOUT_COMPLETED"
  | "CASH_RECEIPT_REQUESTED"
  | "DRAFT_APPROVED"
  | "DRAFT_REVISION_REQUESTED"
  | "DRAFT_DEEMED_APPROVED"
  | "CONTRACT_TERMINATION_REJECTED"
  | (string & {})

/** 자동 안내(`MessageCardResponse.EventDetail` · ThreadEventDetail) — 양쪽 같은 문장 · 금액 · 계좌 · 세금 수치 없음 */
export interface MessageCardEvent {
  eventCode: ThreadEventCode
  /** 기획 표 번호(E1 ~ E16) — 표 확정 전에는 null */
  eventNumber: string | null
  /** 보는 쪽(브랜드)에 할 일이 남은 안내 — 서버가 보는 사람 기준으로 판정(5fe54620 `actionableFor(viewer)`) · true만 안 읽은 수에 든다 */
  actionable: boolean
  /** 보는 쪽 문장 — E16 초안 회신은 브랜드 쪽 문장이 따로 온다(서버 `textFor(viewer)`) */
  text: string
  /** CONTRACT · GROUP_BUY · SETTLEMENT · 운영팀 채널 안내는 null */
  linkType: "CONTRACT" | "GROUP_BUY" | "SETTLEMENT" | (string & {}) | null
  linkId: number | null
  linkNumber: string | null
  /** 문장 안의 대상 이름과 같은 글자 — 옛 서버는 없다 */
  targetName?: string | null
  /** 정산 조정 요청 안내만 — 정산 상세 대신 잇는 이슈 스레드 · 옛 서버는 없다 */
  issueThreadId?: number | null
}

/** 정산 조정 카드의 사실(생성 시점 스냅샷) — 카드 종류마다 채워지는 칸이 다르다(빈 칸은 응답에서 빠진다) */
export interface MessageCardAdjustment {
  settlementId?: number
  settlementNumber?: string
  groupBuyId?: number
  adjustmentId?: number
  proposalId?: number
  seq?: number
  proposerType?: SettlementParty
  proposerName?: string
  originalRewardAmount?: number
  rewardAmount?: number
  reason?: string
  deadlineAt?: string
  responderType?: SettlementParty
  responderName?: string
  respondedAt?: string
  finalRewardAmount?: number
  agreedByType?: SettlementParty
  agreedByName?: string
  closedAt?: string
  /** 요청을 철회한 쪽 — 옛 카드는 agreedBy*에 담겨 있다 */
  withdrawnByType?: SettlementParty
  withdrawnByName?: string
}

/** [계정 이용 정지 · 해제] 카드의 사실 — 1017 이후 카드에만, 기간 · 이의 기한은 1021 이후 정지 카드에만 */
export interface MessageCardSanction {
  memberType?: "BRAND" | "CREATOR"
  reasonCode?: string
  reasonLabel?: string
  reasonDetail?: string
  payoutHeld?: boolean
  /** 정지 종료일(포함) — KST 날짜 */
  endsOn?: string
  /** 자동 해제 = 종료일 다음 날 00:00 */
  autoReleaseAt?: string
  periodDays?: number
  /** 이의 신청 기한 — 통지 + N영업일 23:59:59 */
  appealDeadlineAt?: string
}

/** [취소 · 해지 동의 확인 · 해지 결과 · 직권 중단 사전 통지] 안내 카드의 사실(1021) — 버튼 없음 · 답글로 의견 */
export interface MessageCardNotice {
  kind?: "CANCEL" | "TERMINATE" | "ADMIN_SUSPENSION"
  body?: string
  groupBuyClosed?: boolean
  groupBuyId?: number
  groupBuyNumber?: string
  reasonClause?: string
  reasonClauseLabel?: string
  executeScheduledAt?: string
  appealDeadlineAt?: string
  counterpartyNoticed?: boolean
  counterpartyType?: SettlementParty | null
  counterpartyName?: string | null
}

/** 「소비자 문의 확인」(05b W4) — 답은 이 카드의 messageId를 `replyToMessageId`로 넣어 한 번 보낸다 */
export interface MessageCardInquiryCheck {
  orderNumber: string | null
  items: Array<{
    /** 판매 관리의 주문 상세로 가는 id */
    deliveryGroupId: number
    productName: string
    optionName?: string | null
    quantity: number
  }>
  /** 운영팀이 쓴 글 */
  body: string | null
  state: "REQUESTED" | "ANSWERED" | "CLOSED"
  closeReason?: "CONSUMER_ANSWERED" | "INQUIRY_DELETED" | null
}

export interface MessageCardDetail {
  requesterType?: SettlementParty
  requesterName?: string
  requestedAt?: string
  reasonLabel?: string
  processedAt?: string
  notifiedBothParties?: boolean
  adjustment?: MessageCardAdjustment
  sanction?: MessageCardSanction
  notice?: MessageCardNotice
  product?: { productId: number; name: string; number?: string | null }
  inquiryCheck?: MessageCardInquiryCheck
  /** 공지 — 제목은 카드의 title, 첨부는 메시지의 attachments */
  broadcast?: { content: string }
}

export interface MessageCardAction {
  /** RESEND_NOTICE(재발송 요청) · ADJUSTMENT_RESPOND(정산 조정 제안) */
  type: string
  /** PENDING 응답 대기 · DONE 응답됨 · CLOSED 응답 없이 만료 */
  state: "PENDING" | "DONE" | "CLOSED"
  doneAt: string | null
  /** 「동의」 · 「반대」 · 「다른 금액 제안으로 응답됨」 · 「기한 만료」 · 「요청 철회」 */
  resultLabel: string | null
  /** 뷰어가 지금 이 카드에 답할 수 있다 — 버튼 종류는 `…/threads/{id}/adjustment`의 permissions */
  respondable: boolean
}

/** 연결 요청 수락 첫 카드(`ConnectionRequestCardDetail`) — 요청 때 사본 */
export interface MessageCardConnectionRequest {
  requestId: number
  message: string | null
  /** 받기는 `GET /seller/connection-requests/attachments/{id}/download` */
  attachments: Array<{
    attachmentId: number
    name: string
    sizeBytes: number
    contentType: string
  }>
  requestedAt: string
  acceptedAt: string
  brandName: string
  showroomName: string
}

/** 제안서 카드(`ProposalCardDetail`) — 요약은 보낸 때 사본, 상태는 지금 보낸 건에서 */
export interface MessageCardProposal {
  sendId: number
  proposalId: number | null
  /** 담은 상품으로 만든 이름 */
  name: string | null
  productCount: number | null
  /** 희망 공구 기간 — 브랜드가 적은 글 */
  periodText: string | null
  /** 예전 카드는 null(쇼룸에서 판매) */
  saleMethod: ProposalSaleMethod | null
  /** 회색 한 줄의 주어 — 수락 · 거절은 쇼룸명, 취소는 브랜드명 */
  responderName: string | null
  /** 제안서 카드 · 첫 카드에만(회색 한 줄은 null) */
  state: {
    status: "PENDING" | "ACCEPTED" | "REJECTED" | "EXPIRED" | "CANCELED"
    replyDeadlineAt: string | null
    respondedAt: string | null
    /** 회신 기한이 「링크를 닫을 때까지」인가 */
    replyUntilClosed: boolean
    canRespond: boolean
    canCancel: boolean
    canCreateContract: boolean
    /** 보낸 뒤 내용을 수정한 때 — 없으면 null */
    contentModifiedAt: string | null
  } | null
}

/** 시스템 카드(`MessageCardResponse`) — 운영자 개인 정보는 담기지 않는다 */
export interface MessageCard {
  cardType: MessageCardType
  title: string
  tone: "WARNING" | "NEUTRAL"
  contractId: number | null
  contractNumber: string | null
  groupBuyTitle: string | null
  detail: MessageCardDetail | null
  action: MessageCardAction | null
  /** cardType = THREAD_EVENT 일 때만 */
  event?: MessageCardEvent | null
  /** cardType = CONNECTION_REQUEST_ACCEPTED 일 때만 */
  connectionRequest?: MessageCardConnectionRequest | null
  /** cardType = PROPOSAL_* · 첫 카드에 붙은 제안서 */
  proposal?: MessageCardProposal | null
}

/** 서버 `MessageDraft` */
export interface MessageDraft {
  submissionId: number
  contractId: number
  contractNumber: string
  contractTitle: string
  title: string
  note: string | null
  status: DraftSubmissionStatus
  submittedAt: string
  reviewDueAt: string
  decidedAt: string | null
  decisionNote: string | null
}

export interface MessageItem {
  messageId: number
  senderType: ParticipantType
  mine: boolean
  /** 첨부만 보낸 메시지는 null이다(§13-11) */
  content: string | null
  attachments: Array<AttachmentSummary>
  createdAt: string
  /** TEXT 말풍선 · SYSTEM 시스템 카드 */
  messageType: "TEXT" | "SYSTEM"
  /** messageType = SYSTEM일 때만 */
  card: MessageCard | null
  /** 이 메시지로 낸 콘텐츠 초안의 지금 상태 — 초안이 아니면 null · 옛 서버는 없다(undefined) */
  draft?: MessageDraft | null
  /** 운영팀 스레드 — 어느 화면에서 무엇을 물었나(「계약 문의 · 가을 리페어 크림 공구」) */
  request?: { label: string; targetName: string | null } | null
  /** 운영팀 스레드 — 무엇에 대한 답인가(「계약 문의에 답변」 · 「소비자 문의 확인 · ORD-24162」) */
  replyTo?: { label: string | null; targetName: string | null } | null
}

export interface MessageListResponse {
  /** 최신순 */
  content: Array<MessageItem>
  nextCursor: number | null
  hasNext: boolean
}

export interface SendMessageRequest {
  /** 멱등키 — 재전송 시 **같은 값**을 다시 보내야 중복 저장되지 않는다(§13-10) */
  clientMessageId: string
  content?: string
  /** 배열 순서가 곧 표시 순서 */
  attachmentIds?: Array<number>
  /** 운영팀 스레드의 요청 이름 · 대상(대상은 둘이 함께) — replyToMessageId와 같이 보내지 않는다 */
  requestType?: string
  targetType?: string
  targetId?: number
  /** 운영팀 카드에 답하기 */
  replyToMessageId?: number
}

/** 메시지에 붙는 요청 이름 · 답하는 카드 */
export type MessageContextBody = Pick<
  SendMessageRequest,
  "requestType" | "targetType" | "targetId" | "replyToMessageId"
>

export interface PresignRequest {
  fileName: string
  contentType: string
  sizeBytes: number
}

export interface PresignResponse {
  attachmentId: number
  uploadUrl: string
  /** PUT 요청의 Content-Type이 이 값과 다르면 S3가 서명 불일치로 거부한다 */
  requiredContentType: string
  expiresInSeconds: number
}

export interface AttachmentDownloadResponse {
  attachmentId: number
  /**
   * 다운로드 전용 presigned GET URL. `Content-Disposition: attachment`가 **서명에 포함**돼
   * 있어서 브라우저가 미리보기로 열지 않고 원본 파일명으로 저장한다.
   * 만료가 5분으로 짧으므로 받아온 즉시 써야 한다 — 캐시하거나 미리 받아두지 않는다.
   */
  downloadUrl: string
  originalName: string
  sizeBytes: number
  expiresInSeconds: number
}

export const threadService = {
  getThreads: async (params: BaseParams & { keyword?: string }) => {
    const { data } = await apiInstance.get<PageResponse<ThreadListItem>>(
      "/seller/connections/threads",
      { params }
    )
    return data
  },

  getSummary: async () => {
    const { data } = await apiInstance.get<ThreadSummaryResponse>(
      "/seller/connections/summary"
    )
    return data
  },

  getMessages: async (
    threadId: number,
    params: { cursor?: number; size?: number }
  ) => {
    const { data } = await apiInstance.get<MessageListResponse>(
      `/seller/threads/${threadId}/messages`,
      { params }
    )
    return data
  },

  sendMessage: async (threadId: number, request: SendMessageRequest) => {
    const { data } = await apiInstance.post<MessageItem>(
      `/seller/threads/${threadId}/messages`,
      request,
      // 실패는 말풍선 아래 「전송 실패 · 재전송 · 취소」로만 알린다(05 A10 · 같은 말을 토스트로 겹치지 않는다)
      { suppressErrorToast: true }
    )
    return data
  },

  markRead: async (threadId: number) => {
    await apiInstance.post(`/seller/threads/${threadId}/read`)
  },

  createPresignedUpload: async (threadId: number, request: PresignRequest) => {
    const { data } = await apiInstance.post<PresignResponse>(
      `/seller/threads/${threadId}/attachments/presign`,
      request
    )
    return data
  },

  completeUpload: async (
    attachmentId: number,
    request: { durationSeconds?: number }
  ) => {
    const { data } = await apiInstance.patch<AttachmentSummary>(
      `/seller/attachments/${attachmentId}/complete`,
      request
    )
    return data
  },

  /**
   * 저장 직전에 호출한다 — 발급된 URL이 5분 뒤 만료되므로 미리 받아두면 안 된다.
   * 파일 하나든 「전체 다운로드」든 한 번에 발급한다. 응답은 요청한 ID 순서를 따른다.
   */
  getDownloadUrls: async (attachmentIds: Array<number>) => {
    const { data } = await apiInstance.post<Array<AttachmentDownloadResponse>>(
      "/seller/attachments/download",
      { attachmentIds }
    )
    return data
  },
}
