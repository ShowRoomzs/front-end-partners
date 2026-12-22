import type { ProposalContent } from "@/features/proposals/types"
import type { ConnectionStatus } from "@/features/connections/services/connectionService"
import type {
  AttachmentSummary,
  AttachmentType,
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
  ── 연결 요청 · 보낸 요청(04 B1 ~ B7b) · 대화방 제안서(A12 ~ A18) ──
  서버(main 835c5a2e)에는 검색(쇼룸명 일부 · 아이디 없음) · 요청(creatorId만)뿐이다 — 메시지 · 첨부 · 제안서 ·
  보낸 요청 목록 · 취소 · 대화방 제안서는 API가 없어 DEV에서만 목업(`connections.devMock.ts`)으로 움직인다.
  이름은 요청서 AB절 · 시안 글자를 따랐다.
*/

/** 보낸 요청 · 대화방 제안서 상태 — 03a 보낸 사람 목록과 같은 말(기다리는 중 · 수락 · 거절 · 기한 지남 · 취소함) */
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
  /** 쇼룸 아이디(@ 없이) — 서버 검색 응답에 아직 없음 */
  showroomHandle: string | null
  followerCount: number | null
  profileImageUrl: string | null
  /** null = 요청 가능 · REQUESTED = 요청 중 · CONNECTED = 연결됨 */
  connectionStatus: ConnectionStatus | null
  /** false = 정지된 쇼룸 등 「현재 연결 요청을 받을 수 없는 쇼룸」 */
  connectable: boolean
  /** 요청 중일 때 보낸 날 · 그 요청(B7 줄) */
  requestedAt: string | null
  sentRequestId: number | null
  /** 연결됨일 때 대화방 */
  threadId: number | null
  /** 거절한 적이 있으면 그 날(「12.07에 거절했어요」 · 막지 않음) */
  lastRejectedAt: string | null
  /** 이 사람이 답을 기다리는 중인 제안서 — 같은 제안서는 겹쳐 못 보냄 */
  waitingProposalIds: Array<number>
}

/** 연결 요청 · 대화방 제안서 첨부(1개 20MB · PDF · JPG · PNG · 최대 3개) */
export interface RequestAttachment {
  attachmentId: number
  fileName: string
  sizeBytes: number
  /** 이미지 썸네일 · 내려받기 */
  fileUrl: string | null
}

/** 대화방 · 보낸 요청에 붙은 제안서 — 보낸 때 사본 */
export interface SentProposal {
  sentProposalId: number
  proposalId: number
  title: string
  productCount: number
  /** 보낸 길 — 연결 요청에 붙여 / 대화방으로 */
  method: "CONNECTION_REQUEST" | "THREAD"
  sentAt: string
  /** 회신 기한(그날 끝) — 지나면 자동 마감 */
  replyDueAt: string
  status: SentRequestStatus
  /** 수락 · 거절 · 기한 지남 · 취소한 때 */
  decidedAt: string | null
  /** 같이 보낸 메시지(200자) · 첨부 */
  message: string | null
  attachments: Array<RequestAttachment>
  /** 보낸 때 사본 */
  content: ProposalContent
}

/** 보낸 연결 요청 한 줄(B7 · B7a) */
export interface SentConnectionRequest {
  requestId: number
  connectionId: number | null
  creatorId: number
  showroomName: string
  showroomHandle: string | null
  profileImageUrl: string | null
  followerCount: number | null
  message: string | null
  attachments: Array<RequestAttachment>
  proposal: SentProposal | null
  sentAt: string
  /** 제안서를 붙인 요청에만 */
  replyDueAt: string | null
  status: SentRequestStatus
  decidedAt: string | null
  /** 수락되면 열리는 대화방 */
  threadId: number | null
}

/** [요청 보내기] 본문 */
export interface SendConnectionRequestBody {
  creatorId: number
  message: string | null
  proposalId: number | null
  attachments: Array<RequestAttachment>
}

/** [대화방으로 보내기] 본문(P3i · A16) */
export interface SendThreadProposalBody {
  creatorId: number
  proposalId: number
  message: string | null
  attachments: Array<RequestAttachment>
}

/** 연결된 인플루언서 정보 펼침(A1a) — 인스타그램 · 활동 이력 3줄(금액 · 매출 없음 · Y-5 · 서버 API 없음) */
export interface ActivityHistory {
  /** 쇼룸 관리에 적은 인스타그램 주소 — 없으면 null */
  instagramUrl: string | null
  /** 정산 조정 협의 */
  settlementAdjustmentCount: number
  /** 운영팀 중재 이슈 */
  mediationIssueCount: number
  /** 공구 중단 이력 */
  groupBuySuspensionCount: number
}

/** 사전 검수 초안 상태 — 서버 ContractDetailResponse.DraftSubmission.status */
export type DraftSubmissionStatus =
  | "PENDING"
  | "APPROVED"
  | "REVISION_REQUESTED"
  | "DEEMED_APPROVED"

/**
 * 대화방 「콘텐츠 초안」 카드(A19 ~ A22 · Y-22). 사실은 서버 계약 상세의 `draftSubmissions` 한 건과 같고,
 * 계약 정보 · 첨부를 덧붙였다. 서버 메시지 응답에 초안 정보가 없어 아직 대화에 놓을 수 없다(DEV 목업만).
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
