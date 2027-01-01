import { apiInstance } from "@/common/lib/apiInstance"
import type { PageResponse } from "@/common/types/page"
import { putToStorage } from "@/features/connections/services/attachmentUploader"
import { connectionService } from "@/features/connections/services/connectionService"
import type {
  AttachmentDownloadResponse,
  MessageCardProposal,
  PresignRequest,
  PresignResponse,
} from "@/features/connections/services/threadService"
import type {
  CreatorCandidate,
  RequestAttachment,
  SendConnectionRequestBody,
  SendThreadProposalBody,
  SentConnectionRequest,
  SentConnectionRequestDetail,
  SentProposal,
  SentProposalDetail,
  SentRequestStatus,
} from "@/features/connections/types"
import type {
  ConnectionRequestAttachmentDto,
  ProposalSendDetailDto,
  ProposalSendStatus,
  ProposalSendSummaryDto,
} from "@/features/proposals/serverTypes"
import { proposalService } from "@/features/proposals/services/proposalService"
import { snapshotToContent } from "@/features/proposals/utils/serverMap"

/**
 * 연결 요청 · 보낸 요청 · 스레드 제안서(04 B1 ~ B7b · A12 ~ A18) — 서버(main 83b9d196).
 *
 * - 검색: `GET /seller/connections/creators`(proposalId를 주면 proposalPending)
 * - 연결 요청 · 보낸 요청 · 취소 · 첨부: `/seller/connection-requests`
 * - 스레드 제안서: `/seller/proposals/{id}/thread-sends` · `/seller/proposal-sends/{sendId}` · `/seller/threads/{threadId}/proposals`
 */
const REQUEST_URL = "/seller/connection-requests"

/** 검색 규칙(Y-4) — 2글자부터(서버도 1글자면 400) */
export const CREATOR_SEARCH_MIN_LENGTH = 2

/**
 * 서버 `SellerConnectionService.normalizeKeyword`와 같은 정규화 — 앞의 @ · 모든 공백 · 밑줄을 빼고 소문자로.
 * 2글자 판정은 이 값의 글자 수(코드 포인트)로 한다 — 「@a」 · 「a_」처럼 겉보기 2글자도 서버는 1글자로 본다.
 */
export function normalizeCreatorKeyword(keyword: string): string {
  return keyword.trim().replace(/^@+/, "").replace(/[\s_]/g, "").toLowerCase()
}

export function isCreatorKeywordSearchable(keyword: string): boolean {
  return (
    Array.from(normalizeCreatorKeyword(keyword)).length >=
    CREATOR_SEARCH_MIN_LENGTH
  )
}

/* ── 서버 응답 ── */

/** `ConnectionRequestStatus` */
type ServerRequestStatus =
  | "PENDING"
  | "ACCEPTED"
  | "REJECTED"
  | "EXPIRED"
  | "CANCELED"

interface SentRequestCreatorDto {
  creatorId: number
  showroomName: string
  showroomAddress: string | null
  profileImageUrl: string | null
  withdrawn: boolean
}

/** `SentConnectionRequestItem` */
interface SentRequestItemDto {
  requestId: number
  status: ServerRequestStatus
  creator: SentRequestCreatorDto
  /** 담은 상품으로 만든 이름 */
  proposalName: string | null
  requestedAt: string
  replyDeadlineAt: string | null
  closedAt: string | null
}

/** `SentConnectionRequestDetail` */
interface SentRequestDetailDto {
  requestId: number
  status: ServerRequestStatus
  origin: "BRAND" | "INVITE"
  creator: SentRequestCreatorDto
  message: string | null
  attachments: Array<ConnectionRequestAttachmentDto> | null
  proposal: {
    sendId: number
    proposalId: number | null
    name: string
    productCount: number | null
    /** 희망 공구 기간 글 — 옛 서버는 없다 */
    periodText?: string | null
    status: ProposalSendStatus
  } | null
  requestedAt: string
  replyDeadlineAt: string | null
  closedAt: string | null
  threadId: number | null
  canCancel: boolean
  canRequestAgain: boolean
}

/** `ConnectionRequestCreateResponse` */
interface ConnectionRequestCreateResponseDto {
  requestId: number
  connectionId: number
  proposalSendId: number | null
}

/* ── 화면 모양으로 ── */

const requestStatus = (status: ServerRequestStatus): SentRequestStatus =>
  status === "PENDING" ? "WAITING" : status

/** 보낸 건 상태 — 옛 미가입 초대의 「링크 열림 · 가입 신청」은 기다리는 중으로 본다 */
export const sendStatus = (status: ProposalSendStatus): SentRequestStatus =>
  status === "PENDING" || status === "LINK_OPENED" || status === "APPLIED"
    ? "WAITING"
    : status

const toAttachment = (item: {
  attachmentId: number
  name: string
  sizeBytes: number
}): RequestAttachment => ({
  attachmentId: item.attachmentId,
  fileName: item.name,
  sizeBytes: item.sizeBytes,
})

function sentRequestFromDto(dto: SentRequestItemDto): SentConnectionRequest {
  return {
    requestId: dto.requestId,
    creatorId: dto.creator.creatorId,
    showroomName: dto.creator.withdrawn
      ? "탈퇴한 쇼룸"
      : dto.creator.showroomName,
    showroomHandle: dto.creator.showroomAddress,
    profileImageUrl: dto.creator.profileImageUrl,
    withdrawn: dto.creator.withdrawn,
    proposalTitle: dto.proposalName,
    sentAt: dto.requestedAt,
    replyDueAt: dto.replyDeadlineAt,
    status: requestStatus(dto.status),
    decidedAt: dto.closedAt,
  }
}

function sentRequestDetailFromDto(
  dto: SentRequestDetailDto
): SentConnectionRequestDetail {
  return {
    ...sentRequestFromDto({
      ...dto,
      proposalName: dto.proposal?.name ?? null,
    }),
    message: dto.message,
    attachments: (dto.attachments ?? [])
      .filter(item => item.status === "UPLOADED")
      .map(toAttachment),
    proposal: dto.proposal && {
      sentProposalId: dto.proposal.sendId,
      proposalId: dto.proposal.proposalId,
      title: dto.proposal.name,
      productCount: dto.proposal.productCount,
      periodText: dto.proposal.periodText,
      status: sendStatus(dto.proposal.status),
    },
    threadId: dto.threadId,
    canCancel: dto.canCancel,
    canRequestAgain: dto.canRequestAgain,
  }
}

const sendMethod = (channel: string): SentProposal["method"] =>
  channel === "CONNECTION_REQUEST" ? "CONNECTION_REQUEST" : "THREAD"

/** 스레드 제안 패널 한 줄 — 버튼 권한은 상세(`actions`)에서 읽는다 */
function sentProposalFromSummary(dto: ProposalSendSummaryDto): SentProposal {
  const status = sendStatus(dto.status)
  return {
    sentProposalId: dto.sendId,
    proposalId: dto.proposalId,
    title: dto.name,
    productCount: dto.productCount,
    periodText: dto.periodText,
    saleMethod: dto.saleMethod,
    method: sendMethod(dto.channel),
    sentAt: dto.sentAt,
    modifiedAt: dto.contentModifiedAt ?? null,
    replyDueAt: dto.replyDeadlineAt,
    status,
    decidedAt: status === "WAITING" ? null : dto.statusAt,
    canCancel: false,
    canCreateContract: false,
  }
}

function sentProposalFromDetail(
  dto: ProposalSendDetailDto
): SentProposalDetail {
  const status = sendStatus(dto.status)
  const content = snapshotToContent(dto.content)
  return {
    sentProposalId: dto.sendId,
    proposalId: dto.proposalId,
    title: content.title,
    productCount: content.items.length,
    periodText: content.periodText || null,
    saleMethod: content.saleMethod,
    method: sendMethod(dto.channel),
    sentAt: dto.sentAt,
    modifiedAt: dto.contentModifiedAt ?? null,
    replyDueAt: dto.replyDeadlineAt,
    status,
    decidedAt: status === "WAITING" ? null : dto.statusAt,
    canCancel: dto.actions.canCancel,
    canCreateContract: dto.actions.canCreateContract,
    content,
    connectionRequestId: dto.connectionRequestId,
    message: dto.message,
    attachments: (dto.attachments ?? [])
      .filter(item => item.status === "UPLOADED")
      .map(toAttachment),
  }
}

/**
 * 스레드 메시지의 제안서 카드(PROPOSAL_SENT · 첫 카드에 붙은 제안서) → 화면 카드.
 * 상태가 없는 카드(회색 한 줄)는 null.
 */
export function sentProposalFromCard(
  card: MessageCardProposal,
  input: { sentAt: string; method: SentProposal["method"] }
): SentProposal | null {
  if (!card.state) return null
  const status = sendStatus(card.state.status)
  return {
    sentProposalId: card.sendId,
    proposalId: card.proposalId,
    title: card.name ?? "",
    productCount: card.productCount,
    periodText: card.periodText,
    saleMethod: card.saleMethod,
    method: input.method,
    sentAt: input.sentAt,
    modifiedAt: card.state.contentModifiedAt ?? null,
    replyDueAt: card.state.replyDeadlineAt,
    status,
    decidedAt: card.state.respondedAt,
    canCancel: card.state.canCancel,
    canCreateContract: card.state.canCreateContract,
  }
}

/** 멱등키 — 스레드 제안서 보내기(같은 키면 서버가 같은 카드를 돌려준다) */
const newClientMessageId = () =>
  typeof crypto !== "undefined" && "randomUUID" in crypto
    ? crypto.randomUUID()
    : `${Date.now()}-${Math.random().toString(36).slice(2)}`

/** 다운로드 링크 이동 — 서버가 서명에 `Content-Disposition: attachment`를 넣어 준다 */
function triggerDownload(url: string) {
  const anchor = document.createElement("a")
  anchor.href = url
  anchor.rel = "noopener"
  document.body.appendChild(anchor)
  anchor.click()
  document.body.removeChild(anchor)
}

export const requestService = {
  /**
   * 쇼룸명 · @아이디 검색(B1 · P3h) — 2글자 미만이면 부르지 않는다. 최대 20명 · 페이지 없음.
   * `proposalId`(03a 보내기 창)를 주면 그 제안서의 답을 기다리는 사람이 표시된다.
   */
  searchCandidates: async (
    keyword: string,
    proposalId: number | null = null
  ): Promise<Array<CreatorCandidate>> => {
    const page = await connectionService.searchCreators({
      keyword,
      ...(proposalId !== null && { proposalId }),
    })
    return page.content.map(item => ({
      creatorId: item.creatorId,
      showroomName: item.showroomName,
      showroomHandle: item.showroomAddress ?? null,
      followerCount: item.followerCount,
      profileImageUrl: item.profileImageUrl,
      connectionStatus: item.connectionStatus,
      connectable: item.connectable ?? true,
      requestedAt: item.requestedAt ?? null,
      threadId: item.threadId ?? null,
      lastRejectedAt: item.lastRejectedAt ?? null,
      waitingProposalIds:
        proposalId !== null && item.proposalPending === true
          ? [proposalId]
          : [],
    }))
  },

  /**
   * 보낸 요청(B7 · B7a) — 기다리는 중(PENDING) + 처리함(PROCESSED) 두 상자를 이어 붙인다.
   * 처리함은 기한 없이 모두 남는다(Y-6) — 한 번에 100줄까지 읽는다.
   */
  listSent: async (): Promise<Array<SentConnectionRequest>> => {
    const read = (box: "PENDING" | "PROCESSED") =>
      apiInstance.get<PageResponse<SentRequestItemDto>>(REQUEST_URL, {
        params: { box, page: 1, size: 100 },
      })
    const [pending, processed] = await Promise.all([
      read("PENDING"),
      read("PROCESSED"),
    ])
    return [...pending.data.content, ...processed.data.content].map(
      sentRequestFromDto
    )
  },

  /** 보낸 요청 상세(B7 오른쪽) — 메시지 · 첨부 · 붙인 제안서 · 버튼 */
  getSent: async (requestId: number): Promise<SentConnectionRequestDetail> => {
    const { data } = await apiInstance.get<SentRequestDetailDto>(
      `${REQUEST_URL}/${requestId}`
    )
    return sentRequestDetailFromDto(data)
  },

  /** [요청 보내기](B2 · 03a P3h) — 메시지 200자 · 첨부 3개 · 제안서 하나 */
  send: async (body: SendConnectionRequestBody) => {
    const { data } = await apiInstance.post<ConnectionRequestCreateResponseDto>(
      REQUEST_URL,
      {
        creatorId: body.creatorId,
        message: body.message,
        attachmentIds: body.attachments.map(item => item.attachmentId),
        proposalId: body.proposalId,
      }
    )
    return data
  },

  /** [요청 취소](B7b) — 붙인 제안서도 함께 거둬진다 */
  cancel: async (requestId: number): Promise<SentConnectionRequestDetail> => {
    const { data } = await apiInstance.post<SentRequestDetailDto>(
      `${REQUEST_URL}/${requestId}/cancel`
    )
    return sentRequestDetailFromDto(data)
  },

  /** 이 스레드로 보낸 제안(A13 패널) — 연결 요청에 붙어 온 것 포함 · 최근 순 */
  listThreadProposals: async (
    threadId: number
  ): Promise<Array<SentProposal>> => {
    const data = await proposalService.getThreadProposals(threadId)
    return data
      .map(sentProposalFromSummary)
      .sort((a, b) => b.sentAt.localeCompare(a.sentAt))
  },

  /** 보낸 제안 한 건(A15 · A13a) — 보낸 때 사본 · 첨부 · 버튼 */
  getProposal: async (sentProposalId: number): Promise<SentProposalDetail> =>
    sentProposalFromDetail(await proposalService.getSend(sentProposalId)),

  /** [스레드로 보내기](P3i · A16) — 메시지 · 첨부는 말풍선, 제안서는 카드로 스레드에 들어간다 */
  sendToThread: async (body: SendThreadProposalBody) =>
    proposalService.sendToThread(body.proposalId, {
      creatorId: body.creatorId,
      message: body.message,
      // 연결 요청 presign으로 올린 첨부 — 서버가 스레드 첨부로 옮긴다
      stagedAttachmentIds: body.attachments.map(item => item.attachmentId),
      attachmentIds: null,
      clientMessageId: newClientMessageId(),
    }),

  /** 「보내기 취소」(A17) */
  cancelThreadProposal: async (sentProposalId: number): Promise<void> => {
    await proposalService.cancelSend(sentProposalId)
  },

  /**
   * 연결 요청 · 보내기 창 첨부 올리기 — presign → S3 PUT → complete(서버가 실측 재검증).
   * 아직 스레드가 없어도 쓸 수 있는 연결 요청 presign을 쓴다. 서버가 거절(REJECTED)하면 실패로 본다.
   */
  uploadAttachment: async (
    file: File,
    onProgress: (percent: number) => void
  ): Promise<RequestAttachment> => {
    const body: PresignRequest = {
      fileName: file.name,
      contentType: file.type || "application/octet-stream",
      sizeBytes: file.size,
    }
    const { data: presign } = await apiInstance.post<PresignResponse>(
      `${REQUEST_URL}/attachments/presign`,
      body
    )
    await putToStorage({
      uploadUrl: presign.uploadUrl,
      contentType: presign.requiredContentType,
      file,
      onProgress,
    })
    const { data } = await apiInstance.patch<ConnectionRequestAttachmentDto>(
      `${REQUEST_URL}/attachments/${presign.attachmentId}/complete`
    )
    if (data.status !== "UPLOADED") {
      throw new Error("첨부를 올리지 못했어요")
    }
    return toAttachment(data)
  },

  /** 연결 요청 첨부 받기 — 5분짜리 서명 주소를 받아 바로 연다 */
  downloadAttachment: async (attachmentId: number): Promise<void> => {
    const { data } = await apiInstance.get<AttachmentDownloadResponse>(
      `${REQUEST_URL}/attachments/${attachmentId}/download`
    )
    triggerDownload(data.downloadUrl)
  },
}
