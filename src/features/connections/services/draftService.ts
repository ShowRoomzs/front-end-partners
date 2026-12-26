import { apiInstance } from "@/common/lib/apiInstance"
import type { PageResponse } from "@/common/types/page"
import type { DraftSubmissionStatus } from "@/features/connections/types"
import type {
  ContractDetailResponse,
  ContractListItem,
  ContractStatus,
} from "@/features/contracts/types"

const BASE_URL = "/seller/contracts"

/** 서버 `ContractDetailResponse.DraftSubmission` */
export interface DraftSubmission {
  submissionId: number
  title: string
  /** 제출 = 브랜드 수령 시각 */
  submittedAt: string
  /** 회신 기한 — 수령 + 3영업일의 끝. 지나면 승인 간주 */
  reviewDueAt: string
  status: DraftSubmissionStatus
  /** 초안을 담아 보낸 대화방 메시지 */
  threadMessageId: number | null
  note: string | null
  decidedAt: string | null
  /** 수정 요청 내용 */
  decisionNote: string | null
}

export interface ContractDrafts {
  contractId: number
  contractNumber: string
  groupBuyTitle: string
  submissions: Array<DraftSubmission>
}

type DetailWithDrafts = ContractDetailResponse & {
  draftSubmissions?: Array<DraftSubmission>
}

/** 양측 서명(성립) 뒤 상태 — 초안은 성립 뒤에만 보낼 수 있다 */
const ESTABLISHED: Array<ContractStatus> = ["CONCLUSION_PENDING", "CONCLUDED"]

/*
  대화방 콘텐츠 초안(A19 ~ A22) — 메시지 응답에는 초안 정보가 없어 계약 상세 `draftSubmissions`를 읽고
  `threadMessageId`로 대화 메시지와 맞춘다(쇼룸 스튜디오 draftService와 같은 방법).
*/
export const draftService = {
  /** 이 인플루언서와 성립한 계약의 초안 — 계약 목록(쇼룸명 검색)에서 골라 상세를 읽는다. 보통 한두 건이다 */
  getContractDrafts: async (
    creatorId: number,
    creatorName: string
  ): Promise<Array<ContractDrafts>> => {
    // 뒤에서 조용히 읽는 값이라 실패해도 알리지 않는다 — 카드 대신 보통 메시지로 보인다
    const { data: list } = await apiInstance.get<
      PageResponse<ContractListItem>
    >(BASE_URL, {
      params: { tab: "ALL", keyword: creatorName, page: 1, size: 50 },
      suppressErrorToast: true,
    })
    const details = await Promise.all(
      list.content
        .filter(
          item =>
            item.counterpartyName === creatorName &&
            ESTABLISHED.includes(item.status)
        )
        .map(async item => {
          const { data } = await apiInstance.get<DetailWithDrafts>(
            `${BASE_URL}/${item.contractId}`,
            { suppressErrorToast: true }
          )
          return data
        })
    )
    return details
      .filter(
        detail =>
          detail.counterparty.creatorId === creatorId &&
          (detail.draftSubmissions?.length ?? 0) > 0
      )
      .map(detail => ({
        contractId: detail.contractId,
        contractNumber: detail.contractNumber ?? "",
        groupBuyTitle: detail.title ?? "",
        submissions: detail.draftSubmissions ?? [],
      }))
  },

  /** [승인] — 그 제출을 「승인」으로 닫는다 */
  approve: async (contractId: number, submissionId: number, title: string) => {
    await apiInstance.post(`${BASE_URL}/${contractId}/draft-approvals`, {
      title,
      submissionId,
    })
  },

  /** [수정 요청] — 내용 300자 · 인플루언서에게 그대로 보인다 */
  requestRevision: async (
    contractId: number,
    submissionId: number,
    note: string
  ) => {
    await apiInstance.post(
      `${BASE_URL}/${contractId}/draft-submissions/${submissionId}/revision-request`,
      { note }
    )
  },
}
