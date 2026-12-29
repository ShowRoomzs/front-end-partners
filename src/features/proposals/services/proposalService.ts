import { apiInstance } from "@/common/lib/apiInstance"
import { saveBlob } from "@/features/claims/services/claimService"
import type {
  ProposalDeletePreviewDto,
  ProposalDetailDto,
  ProposalFormDto,
  ProposalFormSourcesDto,
  ProposalGuideTextDto,
  ProposalInviteRequestDto,
  ProposalInviteResponseDto,
  ProposalListResponseDto,
  ProposalRecipientListDto,
  ProposalSaveResponseDto,
  ProposalSendDetailDto,
  ProposalSendSummaryDto,
  ProposalThreadSendRequestDto,
  ProposalThreadSendResponseDto,
} from "@/features/proposals/serverTypes"
import type {
  ProposalContent,
  ProposalDetail,
  ProposalFormSources,
  ProposalListItem,
  ProposalRecipient,
} from "@/features/proposals/types"
import {
  contentToForm,
  detailFromDto,
  formToContent,
  listItemFromDto,
  recipientFromDto,
  sourcesFromDto,
} from "@/features/proposals/utils/serverMap"

const BASE_URL = "/seller/proposals"
const SEND_URL = "/seller/proposal-sends"

/** 저장할 때 함께 보내는 읽은 때의 값 — 버전(고칠 때) · 브랜드 소개와 그 해시 */
export interface ProposalSaveContext {
  version: number | null
  originalIntro: string
  introHash: string
}

/**
 * PDF 바이트를 받아 저장한다 — 파일 이름은 서버 `Content-Disposition`(「{브랜드}_{제목}_제안서.pdf」)을 따른다.
 * 헤더를 못 읽으면 같은 규칙의 기본 이름을 쓴다.
 */
async function downloadPdf(url: string, fallbackName: string) {
  const response = await apiInstance.get<Blob>(url, { responseType: "blob" })
  const header = String(response.headers["content-disposition"] ?? "")
  const encoded = /filename\*=UTF-8''([^;]+)/i.exec(header)?.[1]
  saveBlob(response.data, encoded ? decodeURIComponent(encoded) : fallbackName)
}

/**
 * 03a 제안 · 보낸 제안 — 서버 main 5fe54620
 * (`SellerProposalController` · `SellerProposalSendController`). 화면 모양 변환은 `utils/serverMap.ts`.
 */
export const proposalService = {
  /** P1 목록 — 살아 있는 것 전부(≤ 10) · 최근 고친 순 */
  getList: async (): Promise<Array<ProposalListItem>> => {
    const { data } = await apiInstance.get<ProposalListResponseDto>(BASE_URL)
    return data.items.map(listItemFromDto)
  },

  getDetail: async (proposalId: number): Promise<ProposalDetail> => {
    const { data } = await apiInstance.get<ProposalDetailDto>(
      `${BASE_URL}/${proposalId}`
    )
    return detailFromDto(data)
  },

  /** 작성 재료 — 진열 상품 · 브랜드 · 배송 · 담당자 기본값 · 서버가 채운 초안 */
  getSources: async (): Promise<ProposalFormSources> => {
    const { data } = await apiInstance.get<ProposalFormSourcesDto>(
      `${BASE_URL}/form-sources`
    )
    return sourcesFromDto(data)
  },

  /** [복제] — 저장하지 않은 폼(「{제목} 사본」 · 공구 기간 비움). 새로 만들기 화면이 이 값으로 연다 */
  getDuplicateContent: async (proposalId: number): Promise<ProposalContent> => {
    const [{ data: form }, { data: sources }] = await Promise.all([
      apiInstance.get<ProposalFormDto>(
        `${BASE_URL}/${proposalId}/duplicate-form`
      ),
      apiInstance.get<ProposalFormSourcesDto>(`${BASE_URL}/form-sources`),
    ])
    return formToContent(form, sources)
  },

  create: async (
    content: ProposalContent,
    context: ProposalSaveContext
  ): Promise<ProposalSaveResponseDto> => {
    const { data } = await apiInstance.post<ProposalSaveResponseDto>(
      BASE_URL,
      contentToForm(content, { ...context, version: null })
    )
    return data
  },

  update: async (
    proposalId: number,
    content: ProposalContent,
    context: ProposalSaveContext
  ): Promise<ProposalSaveResponseDto> => {
    const { data } = await apiInstance.put<ProposalSaveResponseDto>(
      `${BASE_URL}/${proposalId}`,
      contentToForm(content, context)
    )
    return data
  },

  /** P1b 삭제 확인 — 답을 기다리는 사람 수 */
  getDeletePreview: async (
    proposalIds: Array<number>
  ): Promise<ProposalDeletePreviewDto> => {
    const { data } = await apiInstance.get<ProposalDeletePreviewDto>(
      `${BASE_URL}/delete-preview`,
      { params: { ids: proposalIds.join(",") } }
    )
    return data
  },

  remove: async (proposalIds: Array<number>): Promise<void> => {
    await apiInstance.post(`${BASE_URL}/delete`, { ids: proposalIds })
  },

  /** P4a 보낸 사람 전체 — 사람마다 최신 건 · 최근 보낸 순 · 페이지 없음(탭 · 검색은 화면에서 거른다) */
  getRecipients: async (
    proposalId: number
  ): Promise<Array<ProposalRecipient>> => {
    const { data } = await apiInstance.get<ProposalRecipientListDto>(
      `${BASE_URL}/${proposalId}/recipients`,
      { params: { tab: "ALL" } }
    )
    return data.items.map(recipientFromDto)
  },

  /** [공용 링크 닫기] */
  closePublicLink: async (proposalId: number): Promise<void> => {
    await apiInstance.post(`${BASE_URL}/${proposalId}/public-link/close`)
  },

  /**
   * 미가입 초대 링크(P3e · 미리보기 버튼) — 아이디가 있으면 전용 링크(보낸 사람 목록에 한 줄),
   * 없으면 공용 링크(닫은 뒤에는 새 주소로 만들어지므로 useCreateInvite가 먼저 막는다).
   * GUIDE_TEXT면 보낼 안내문이 함께 온다.
   */
  createInvite: async (
    proposalId: number,
    body: ProposalInviteRequestDto
  ): Promise<ProposalInviteResponseDto> => {
    const { data } = await apiInstance.post<ProposalInviteResponseDto>(
      `${BASE_URL}/${proposalId}/invites`,
      body
    )
    return data
  },

  /**
   * [새 링크 만들기] — 전용 API가 생기기 전(AK-52 ①)에는 받는 사람 없는 초대를 만들면 서버가
   * 새 주소의 공용 링크를 열고 `publicLinkClosedAt`을 비운다. 이 버튼을 누를 때만 부른다.
   */
  openNewPublicLink: async (proposalId: number): Promise<void> => {
    await proposalService.createInvite(proposalId, {
      handle: null,
      message: null,
      channel: "LINK",
    })
  },

  /** 안내문 미리보기(P3c) — 받는 사람 · 메시지 없음 · 링크 자리는 「(제안 링크)」 */
  getGuideText: async (proposalId: number): Promise<ProposalGuideTextDto> => {
    const { data } = await apiInstance.get<ProposalGuideTextDto>(
      `${BASE_URL}/${proposalId}/guide-text`
    )
    return data
  },

  /** 초대판 PDF(받는 사람 · 메시지 · 회신 기한 · QR) */
  downloadInvitePdf: (code: string, fallbackName: string) =>
    downloadPdf(`${BASE_URL}/invites/${code}/pdf`, fallbackName),

  /** 연결된 인플루언서에게 스레드로 보내기(P3i · A16) */
  sendToThread: async (
    proposalId: number,
    body: ProposalThreadSendRequestDto
  ): Promise<ProposalThreadSendResponseDto> => {
    const { data } = await apiInstance.post<ProposalThreadSendResponseDto>(
      `${BASE_URL}/${proposalId}/thread-sends`,
      body
    )
    return data
  },

  /** 보낸 제안 한 건(A15) — 보낸 때 사본 + 상태 · 버튼 */
  getSend: async (sendId: number): Promise<ProposalSendDetailDto> => {
    const { data } = await apiInstance.get<ProposalSendDetailDto>(
      `${SEND_URL}/${sendId}`
    )
    return data
  },

  /** 「보내기 취소」(A17) — 기다리는 건만 */
  cancelSend: async (sendId: number): Promise<ProposalSendDetailDto> => {
    const { data } = await apiInstance.post<ProposalSendDetailDto>(
      `${SEND_URL}/${sendId}/cancel`
    )
    return data
  },

  /** 보낸 건 PDF */
  downloadSendPdf: (sendId: number, fallbackName: string) =>
    downloadPdf(`${SEND_URL}/${sendId}/pdf`, fallbackName),

  /** 스레드 제안 패널(A13) — 이 스레드 인플루언서와 주고받은 제안(최신 순) */
  getThreadProposals: async (
    threadId: number
  ): Promise<Array<ProposalSendSummaryDto>> => {
    const { data } = await apiInstance.get<Array<ProposalSendSummaryDto>>(
      `/seller/threads/${threadId}/proposals`
    )
    return data
  },
}
