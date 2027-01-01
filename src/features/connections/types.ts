import type {
  ProposalContent,
  ProposalSaleMethod,
} from "@/features/proposals/types"
import type { ConnectionStatus } from "@/features/connections/services/connectionService"
import type {
  AttachmentSummary,
  AttachmentType,
  MessageContextBody,
} from "@/features/connections/services/threadService"

/** 전송 중인 첨부 하나 — 서버에 저장되기 전까지만 존재하는 로컬 상태 */
export interface OutgoingAttachment {
  /** 서버 attachmentId가 생기기 전에도 키가 필요하다 */
  localId: string
  file: File
  attachmentType: AttachmentType
  progress: number
  /** 업로드가 끝나 서버가 검증까지 마친 첨부. 완료 전에는 없다 */
  summary?: AttachmentSummary
}

/**
 * 아직 서버에 저장되지 않은 내 메시지.
 *
 * 전송 버튼을 누르는 즉시 스레드에 나타나고(§13-1 A7), 첨부 업로드가 끝난 뒤에야
 * 실제 전송 요청이 나간다. 실패해도 지우지 않는다 — [재전송]/[취소]를 눌러야
 * 사라진다(§13-10).
 */
export interface OutgoingMessage {
  /** 멱등키 — 재전송 시 그대로 재사용해 중복 저장을 막는다 */
  clientMessageId: string
  content: string | null
  attachments: Array<OutgoingAttachment>
  /** 운영팀 스레드 — 함께 보낼 요청 이름 · 답하는 카드 */
  context?: MessageContextBody
  /** 그 이름 — 보내는 동안에도 말풍선 위에 보인다 */
  contextLabel?: string
  status: "sending" | "failed"
  /**
   * 실패 사유.
   *
   * 시안(§13-10)은 말풍선에 "전송 실패"만 쓰라고 하므로 화면 문구는 그대로 두고,
   * 이 값은 빨간 느낌표의 tooltip과 토스트로만 노출한다 — 원인을 전혀 남기지
   * 않으면 S3 CORS·서명 불일치 같은 실패를 사용자도 개발자도 구분할 수 없다.
   */
  error?: string
  createdAt: string
}

/*
  ── 연결 요청 · 보낸 요청(04 B1 ~ B7b) · 스레드 제안서(A12 ~ A18) ──
  서버(main 5fe54620) `/v1/seller/connection-requests` · `/v1/seller/proposal-sends` · 스레드 메시지 카드
  (CONNECTION_REQUEST_ACCEPTED · PROPOSAL_*)를 화면 모양으로 옮긴 것. 이름은 시안 글자를 따랐다.
*/

/** 보낸 요청 · 스레드 제안서 상태 — 03a 보낸 사람 목록과 같은 말(기다리는 중 · 수락 · 거절 · 기한 지남 · 취소함) */
export type SentRequestStatus =
  | "WAITING"
  | "ACCEPTED"
  | "REJECTED"
  | "EXPIRED"
  | "CANCELED"

/** 연결 요청 창 검색 결과 한 줄(B1 · P3h) */
export interface CreatorCandidate {
  creatorId: number
  showroomName: string
  /** 쇼룸 아이디(@ 없이) — 온보딩 전이면 null */
  showroomHandle: string | null
  followerCount: number | null
  profileImageUrl: string | null
  /** null = 요청 가능 · REQUESTED = 요청 중 · CONNECTED = 연결됨 */
  connectionStatus: ConnectionStatus | null
  /** false = 정지된 쇼룸 등 「현재 연결 요청을 받을 수 없는 쇼룸」 */
  connectable: boolean
  /** 요청 중일 때 보낸 날 */
  requestedAt: string | null
  /** 연결됨일 때 스레드 */
  threadId: number | null
  /** 거절한 적이 있으면 그 날(「12.07에 거절했어요」 · 막지 않음) — 서버 검색 응답에 없음 */
  lastRejectedAt: string | null
  /** 이 사람이 답을 기다리는 중인 제안서 — 검색에 proposalId를 줬을 때만 채워진다(서버 proposalPending) */
  waitingProposalIds: Array<number>
}

/** 연결 요청 · 스레드 제안서 · 초안 첨부(1개 20MB · PDF · JPG · PNG · 최대 3개) */
export interface RequestAttachment {
  attachmentId: number
  fileName: string
  sizeBytes: number
  /** 영상 재생시간 — 스레드 첨부에만 */
  durationSeconds?: number | null
}

/** 보낸 제안 한 건(스레드 카드 · 패널 목록 · 보낸 요청에 붙은 제안서) — 요약만 */
export interface SentProposal {
  sentProposalId: number
  /** 원본 제안서 — 회색 한 줄 · 사본만 남은 건은 null일 수 있다 */
  proposalId: number | null
  /** 인플루언서와 함께 보는 이름 — 「수분 크림 60ml 외 2종 공구 제안」(AK-77) */
  title: string
  productCount: number | null
  /** 희망 공구 기간 — 브랜드가 적은 글 */
  periodText: string | null
  /** 공구 전용 링크 판매면 계약이 없다 — 서버가 안 주면 null */
  saleMethod: ProposalSaleMethod | null
  /** 보낸 길 — 연결 요청에 붙여 / 스레드로 */
  method: "CONNECTION_REQUEST" | "THREAD"
  sentAt: string
  /** 보낸 뒤 내용을 수정한 때(AK-120) — 없으면 null */
  modifiedAt: string | null
  /** 회신 기한(그날 끝) — 지나면 자동 마감 */
  replyDueAt: string | null
  status: SentRequestStatus
  /** 수락 · 거절 · 기한 지남 · 취소한 때 */
  decidedAt: string | null
  /** 「보내기 취소」(A17) — 서버 값(연결 요청이 기다리는 중이면 요청 취소로) */
  canCancel: boolean
  /** [이 조건으로 계약 작성](A14) — 서버 값 */
  canCreateContract: boolean
}

/** 보낸 제안 상세(A15 · A13a) — 보낸 때 사본 + 첨부 */
export interface SentProposalDetail extends SentProposal {
  content: ProposalContent
  connectionRequestId: number | null
  /** 함께 보낸 메시지 — 옛 서버는 없어(undefined) 연결 요청에서 읽는다 */
  message?: string | null
  attachments: Array<RequestAttachment>
}

/** 보낸 연결 요청 한 줄(B7 왼쪽) */
export interface SentConnectionRequest {
  requestId: number
  creatorId: number
  showroomName: string
  showroomHandle: string | null
  profileImageUrl: string | null
  /** 탈퇴한 쇼룸 — 「탈퇴한 쇼룸」으로 보인다 */
  withdrawn: boolean
  /** 붙인 제안서 제목 — 없으면 「연결 요청만 보냈어요」 */
  proposalTitle: string | null
  sentAt: string
  /** 제안서를 붙인 요청에만 */
  replyDueAt: string | null
  status: SentRequestStatus
  decidedAt: string | null
}

/** 보낸 연결 요청 상세(B7 · B7a 오른쪽) */
export interface SentConnectionRequestDetail extends SentConnectionRequest {
  message: string | null
  attachments: Array<RequestAttachment>
  proposal: {
    sentProposalId: number
    proposalId: number | null
    title: string
    productCount: number | null
    /** 희망 공구 기간 글 — 옛 서버는 없어(undefined) 보낸 제안서에서 읽는다 */
    periodText?: string | null
    status: SentRequestStatus
  } | null
  /** 수락되면 열리는 스레드 */
  threadId: number | null
  canCancel: boolean
  canRequestAgain: boolean
}

/** [요청 보내기] 본문 */
export interface SendConnectionRequestBody {
  creatorId: number
  message: string | null
  proposalId: number | null
  attachments: Array<RequestAttachment>
}

/** [스레드로 보내기] 본문(P3i · A16) */
export interface SendThreadProposalBody {
  creatorId: number
  proposalId: number
  message: string | null
  attachments: Array<RequestAttachment>
}

/** 연결된 상대 활동 이력 한 줄(A1a · Y-5) — 건수 · 최근 시각 · 최근 결과만(금액 · 매출 없음) */
export interface ActivityHistoryEntry {
  count: number
  latestAt: string | null
  latestResultLabel: string | null
}

/** 연결된 인플루언서 정보 펼침(A1a) — 서버 `GET /seller/connections/threads/{threadId}/activity-history` */
export interface ActivityHistory {
  /** 연결된 시각 · 인스타그램 주소(등록하지 않았으면 null) — 옛 서버는 없다 */
  connectedAt?: string | null
  instagramUrl?: string | null
  /** 정산 조정 협의 */
  settlementAdjustment: ActivityHistoryEntry
  /** 운영팀 중재 이슈 */
  operatorMediation: ActivityHistoryEntry
  /** 공구 중단 이력 */
  groupBuySuspension: ActivityHistoryEntry
}

/** 사전 검수 초안 상태 — 서버 ContractDetailResponse.DraftSubmission.status */
export type DraftSubmissionStatus =
  | "PENDING"
  | "APPROVED"
  | "REVISION_REQUESTED"
  | "DEEMED_APPROVED"

/**
 * 스레드 「콘텐츠 초안」 카드(A19 ~ A22) — 서버 계약 상세의 `draftSubmissions` 한 건에 계약 정보와
 * 그 초안을 담아 온 대화 메시지의 첨부를 붙였다.
 */
export interface DraftSubmissionCard {
  contractId: number
  contractNumber: string
  groupBuyTitle: string
  submissionId: number
  title: string
  submittedAt: string
  /** 회신 기한 — 받은 날 다음 영업일부터 3영업일의 끝 · 지나면 승인 간주 */
  reviewDueAt: string
  status: DraftSubmissionStatus
  note: string | null
  decidedAt: string | null
  /** 수정 요청 내용 */
  decisionNote: string | null
  attachments: Array<RequestAttachment>
}
