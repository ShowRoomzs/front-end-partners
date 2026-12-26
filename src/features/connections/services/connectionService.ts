import { apiInstance } from "@/common/lib/apiInstance"
import type { PageResponse } from "@/common/types/page"

/**
 * 연결 상태 — 백엔드 ConnectionStatus와 1:1.
 *
 * 검색·코드확인 응답에서 `null`이면 "요청 가능"이다. 재요청이 허용되는
 * REJECTED·DISCONNECTED 이력은 서버가 알아서 null로 내려주므로,
 * 프론트에서 "이 상태면 재요청 가능한가"를 다시 따질 필요가 없다.
 */
export type ConnectionStatus =
  | "REQUESTED"
  | "CONNECTED"
  | "REJECTED"
  | "DISCONNECTED"

/** 쇼룸명 검색 결과 한 건 (시안 B1·B4의 `.res-item`) */
export interface ConnectionCreatorSearchItem {
  creatorId: number
  showroomName: string
  followerCount: number | null
  profileImageUrl: string | null
  /** null이면 [요청] 버튼, 아니면 상태 배지를 그린다(§13-6 중복 요청 차단) */
  connectionStatus: ConnectionStatus | null
  /** false = 지금 요청을 받을 수 없는 쇼룸(정지 등) — 사유는 내리지 않는다 */
  connectable?: boolean
  /** 쇼룸 아이디(@ 없이) — 온보딩 전이면 null */
  showroomAddress?: string | null
  /** 요청 중(REQUESTED)일 때 보낸 시각(UTC + Z) */
  requestedAt?: string | null
  /** 연결됨(CONNECTED)일 때 대화방 id */
  threadId?: number | null
}

/**
 * 연결 요청 — 연결코드는 화면에서 없앴다(12.16 · 서버는 아직 connectionCode도 받는다: 요청서 AB절 「연결코드 API 정리」).
 * 메시지 · 첨부 · 제안서 칸은 서버에 없다(AB절).
 */
export interface ConnectRequest {
  creatorId: number
}

export interface ConnectResponse {
  connectionId: number
  status: ConnectionStatus
}

export const connectionService = {
  /**
   * 쇼룸 검색(Y-4 · 서버 `SellerConnectionService.searchCreators`) — 2글자 이상(정규화 뒤) · 최대 20명 · 페이지 없음.
   * 1글자면 400이라 부르는 쪽이 `isCreatorKeywordSearchable`로 먼저 거른다. 페이지 값은 보내지 않는다(서버가 무시).
   */
  searchCreators: async (params: { keyword: string }) => {
    const { data } = await apiInstance.get<
      PageResponse<ConnectionCreatorSearchItem>
    >("/seller/connections/creators", { params })
    return data
  },

  requestConnection: async (request: ConnectRequest) => {
    const { data } = await apiInstance.post<ConnectResponse>(
      "/seller/connections",
      request
    )
    return data
  },
}
