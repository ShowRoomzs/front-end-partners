import { apiInstance } from "@/common/lib/apiInstance"
import { saveBlob } from "@/features/claims/services/claimService"
import type {
  ProposalContactDto,
  ProposalDeletePreviewDto,
  ProposalDetailDto,
  ProposalFormDto,
  ProposalFormSourcesDto,
  ProposalGuideTextDto,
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
  ProposalContact,
  ProposalContent,
  ProposalDetail,
  ProposalFormSources,
  ProposalListItem,
  ProposalRecipient,
} from "@/features/proposals/types"
import {
  contactFromDto,
  contentToForm,
  detailFromDto,
  formToContent,
  listItemFromDto,
  recipientFromDto,
  sourcesFromDto,
} from "@/features/proposals/utils/serverMap"

const BASE_URL = "/seller/proposals"
const SEND_URL = "/seller/proposal-sends"

/**
 * PDF 바이트를 받아 저장한다 — 파일 이름은 서버 `Content-Disposition`(「{브랜드}_{제목}_제안서.pdf」)을 따른다.
 * 헤더를 못 읽으면 같은 규칙의 기본 이름을 쓴다.
 */
async function downloadPdf(url: string, fallbackName: string) {
  const response = await apiInstance.get<Blob>(url, {
    responseType: "blob",
    // 실패는 부른 쪽이 진행 토스트 자리에 그린다(downloadSendPdf)
    suppressErrorToast: true,
  })
  const header = String(response.headers["content-disposition"] ?? "")
  const encoded = /filename\*=UTF-8''([^;]+)/i.exec(header)?.[1]
  saveBlob(response.data, encoded ? decodeURIComponent(encoded) : fallbackName)
}

/**
 * 03a 제안 · 보낸 제안 — 서버 main 83b9d196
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

  /** [복제] — 저장하지 않은 폼. 희망 공구 기간만 비운다(AK-73). 새로 만들기 화면이 이 값으로 연다 */
  getDuplicateContent: async (proposalId: number): Promise<ProposalContent> => {
    const [{ data: form }, { data: sources }] = await Promise.all([
      apiInstance.get<ProposalFormDto>(
        `${BASE_URL}/${proposalId}/duplicate-form`
      ),
      apiInstance.get<ProposalFormSourcesDto>(`${BASE_URL}/form-sources`),
    ])
    return { ...formToContent(form, sources), periodText: "" }
  },

  create: async (
    content: ProposalContent
  ): Promise<ProposalSaveResponseDto> => {
    const { data } = await apiInstance.post<ProposalSaveResponseDto>(
      BASE_URL,
      contentToForm(content, null)
    )
    return data
  },

  update: async (
    proposalId: number,
    content: ProposalContent,
    version: number | null
  ): Promise<ProposalSaveResponseDto> => {
    const { data } = await apiInstance.put<ProposalSaveResponseDto>(
      `${BASE_URL}/${proposalId}`,
      contentToForm(content, version)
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

  /** [연락처 보기](P4g) — 보관 기한이 지나 지웠으면 404 */
  getContact: async (
    proposalId: number,
    contactId: number
  ): Promise<ProposalContact> => {
    const { data } = await apiInstance.get<ProposalContactDto>(
      `${BASE_URL}/${proposalId}/contacts/${contactId}`
    )
    return contactFromDto(data)
  },

  /** [공용 링크 닫기] */
  closePublicLink: async (proposalId: number): Promise<void> => {
    await apiInstance.post(`${BASE_URL}/${proposalId}/public-link/close`)
  },

  /**
   * 공용 링크 복사 — 없으면 만들고, 있으면 같은 주소의 회신 기한을 새로 센다. 안내문도 함께 온다.
   * 닫은 뒤에는 409(PROPOSAL_PUBLIC_LINK_CLOSED).
   */
  createInvite: async (
    proposalId: number
  ): Promise<ProposalInviteResponseDto> => {
    const { data } = await apiInstance.post<ProposalInviteResponseDto>(
      `${BASE_URL}/${proposalId}/invites`
    )
    return data
  },

  /** [새 링크 만들기] — 주소가 다른 새 링크(이미 열려 있으면 그 링크) */
  renewPublicLink: async (proposalId: number): Promise<void> => {
    await apiInstance.post(`${BASE_URL}/${proposalId}/public-link/renew`)
  },

  /** 안내문 미리보기(P3a) — 복사할 때와 같은 글 */
  getGuideText: async (proposalId: number): Promise<ProposalGuideTextDto> => {
    const { data } = await apiInstance.get<ProposalGuideTextDto>(
      `${BASE_URL}/${proposalId}/guide-text`
    )
    return data
  },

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
