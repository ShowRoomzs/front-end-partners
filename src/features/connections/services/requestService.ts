import { connectionService } from "@/features/connections/services/connectionService"
import type {
  CreatorCandidate,
  RequestAttachment,
  SendConnectionRequestBody,
  SendThreadProposalBody,
  SentConnectionRequest,
  SentProposal,
} from "@/features/connections/types"

/**
 * 연결 요청 · 보낸 요청 · 대화방 제안서(04 B1 ~ B7b · A12 ~ A18).
 *
 * 서버(main 835c5a2e · feat/add e5b3b2c5)에 있는 것 = 쇼룸명 검색(`GET /seller/connections/creators`) ·
 * 연결 요청(`POST /seller/connections` · creatorId만)뿐이다. 메시지 · 첨부 · 제안서 붙이기 · 보낸 요청 목록 ·
 * 요청 취소 · 대화방 제안서는 API가 없어 **DEV에서만** 목업으로 움직이고, 배포본은
 * - 검색 · 요청 = 실서버(메시지 · 제안서 · 첨부 칸은 숨김)
 * - 보낸 요청 · 대화방 제안서 = 빈 값(화면은 숨김)
 * 이다. 목업은 동적 import라 배포 번들에 들어가지 않는다.
 */
export const IS_REQUEST_MOCK = import.meta.env.DEV

// 배포 빌드에서는 DEV = false로 바뀌어 import 자체가 사라진다(목업 청크가 만들어지지 않음)
const loadMock = () =>
  import.meta.env.DEV
    ? import("@/features/connections/connections.devMock")
    : Promise.reject(new Error("DEV 전용 목업"))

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

export const requestService = {
  /** 쇼룸명 · @아이디 검색(B1 · P3h) — 2글자 미만이면 부르지 않는다 */
  searchCandidates: async (
    keyword: string
  ): Promise<Array<CreatorCandidate>> => {
    if (import.meta.env.DEV) {
      return (await loadMock()).mockSearchCandidates(keyword)
    }
    // 최대 20명 · 페이지 없음(서버가 첫 20명만 준다)
    const page = await connectionService.searchCreators({ keyword })
    return page.content.map(item => ({
      creatorId: item.creatorId,
      showroomName: item.showroomName,
      showroomHandle: item.showroomAddress ?? null,
      followerCount: item.followerCount,
      profileImageUrl: item.profileImageUrl,
      connectionStatus: item.connectionStatus,
      connectable: item.connectable ?? true,
      requestedAt: item.requestedAt ?? null,
      sentRequestId: null,
      threadId: item.threadId ?? null,
      lastRejectedAt: null,
      waitingProposalIds: [],
    }))
  },

  /** 보낸 요청(B7 · B7a) — 배포본은 API가 없어 빈 목록 */
  listSent: async (): Promise<Array<SentConnectionRequest>> => {
    if (import.meta.env.DEV) {
      return (await loadMock()).mockListSent()
    }
    return []
  },

  /** [요청 보내기] — 배포본은 creatorId만 실서버로(메시지 · 제안서 · 첨부 칸이 없다) */
  send: async (
    body: SendConnectionRequestBody
  ): Promise<SentConnectionRequest | null> => {
    if (import.meta.env.DEV) {
      return (await loadMock()).mockSend(body)
    }
    await connectionService.requestConnection({ creatorId: body.creatorId })
    return null
  },

  /** [요청 취소](B7b) */
  cancel: async (requestId: number): Promise<void> => {
    if (import.meta.env.DEV) {
      return (await loadMock()).mockCancel(requestId)
    }
    throw new Error("요청 취소 API가 아직 없어요")
  },

  /** 이 인플루언서에게 보낸 제안서(A13 목록 · 대화 카드) — 최근 순 */
  listThreadProposals: async (
    creatorId: number
  ): Promise<Array<SentProposal>> => {
    if (import.meta.env.DEV) {
      return (await loadMock()).mockListThreadProposals(creatorId)
    }
    return []
  },

  /** 수락된 연결 요청(대화방 첫 카드) — 없으면 null */
  getAcceptedRequest: async (
    creatorId: number
  ): Promise<SentConnectionRequest | null> => {
    if (import.meta.env.DEV) {
      return (await loadMock()).mockAcceptedRequest(creatorId)
    }
    return null
  },

  /** [대화방으로 보내기](P3i · A16) */
  sendToThread: async (body: SendThreadProposalBody): Promise<SentProposal> => {
    if (import.meta.env.DEV) {
      return (await loadMock()).mockSendToThread(body)
    }
    throw new Error("대화방 제안서 API가 아직 없어요")
  },

  /** 「보내기 취소」(A17) */
  cancelThreadProposal: async (sentProposalId: number): Promise<void> => {
    if (import.meta.env.DEV) {
      return (await loadMock()).mockCancelThreadProposal(sentProposalId)
    }
    throw new Error("대화방 제안서 API가 아직 없어요")
  },

  /**
   * 연결 요청 첨부 올리기 — 연결 요청에는 아직 스레드가 없어 기존 스레드 presign을 쓸 수 없다.
   * DEV는 진행률만 흉내 내고 로컬 주소를 돌려준다.
   */
  uploadAttachment: async (
    file: File,
    onProgress: (percent: number) => void
  ): Promise<RequestAttachment> => {
    if (import.meta.env.DEV) {
      return (await loadMock()).mockUpload(file, onProgress)
    }
    throw new Error("연결 요청 첨부 API가 아직 없어요")
  },
}
