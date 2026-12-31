import { apiInstance } from "@/common/lib/apiInstance"
import type { PageResponse } from "@/common/types/page"
import { paramsToSearchParams } from "@/common/utils/paramsToSearchParams"
import type {
  ContractClausesResponse,
  ContractCreateRequest,
  ContractCreateResponse,
  ContractDetailNavParams,
  ContractDetailResponse,
  ContractDocumentDownloadResponse,
  ContractDocumentType,
  ContractDuplicateResponse,
  ContractFormSourcesResponse,
  ContractProposalImportResponse,
  ContractListItem,
  ContractListParams,
  ContractResendRequestResponse,
  ContractReviewRequestRequest,
  ContractSummaryResponse,
  ContractTerminationRequestBody,
  ContractUpdateRequest,
  ContractValidationResponse,
} from "@/features/contracts/types"

const BASE_URL = "/seller/contracts"

/*
  [해지 요청](기-05) 버튼은 상세 `permissions.canRequestTermination`으로만 그린다. 해지 요청은 취소할 수 없다
  (1220 요청서 Y-8) — 서버의 DELETE …/termination-request(철회)와 [지급 완료 기록](POST …/fixed-fee/payment ·
  12.10 삭제)은 화면에서 부르지 않는다.
  계정 이용 정지(시안 15) 보류 표시는 목록 · 상세 응답의 `sanctionHold` 그대로다.
*/
export const contractService = {
  getList: async (params: ContractListParams) => {
    const { data } = await apiInstance.get<PageResponse<ContractListItem>>(
      BASE_URL,
      { params: paramsToSearchParams(params) }
    )
    // 새 서버는 「다음 할 일」 판정을 `nextAction`으로 준다 — 화면이 쓰는 이름 하나로 맞춘다
    return {
      ...data,
      content: data.content.map(row =>
        row.deadline === undefined && row.nextAction !== undefined
          ? { ...row, deadline: row.nextAction }
          : row
      ),
    }
  },

  /** 탭 카운트 + GNB 배지 — 목록과 분리된 경량 조회라 셸에서 폴링한다 */
  getSummary: async () => {
    const { data } = await apiInstance.get<ContractSummaryResponse>(
      `${BASE_URL}/summary`
    )
    return {
      ...data,
      signatureRequiredCount:
        data.signatureRequiredCount ?? data.mySignatureRequiredCount,
    }
  },

  getFormSources: async () => {
    const { data } = await apiInstance.get<ContractFormSourcesResponse>(
      `${BASE_URL}/form-sources`
    )
    return data
  },

  /** 「제안서에서 가져오기」(B1p) — 수락한 보낸 건의 사본을 계약 칸 값으로 바꿔 준다(쓰기 없음) */
  getProposalImport: async (proposalSendId: number) => {
    const { data } = await apiInstance.get<ContractProposalImportResponse>(
      `${BASE_URL}/proposal-import`,
      { params: { proposalSendId } }
    )
    return data
  },

  getClauses: async () => {
    const { data } = await apiInstance.get<ContractClausesResponse>(
      `${BASE_URL}/clauses`
    )
    return data
  },

  /** 목록 조건을 함께 보내면 서버가 같은 조건 · 정렬로 `navigation`(이전 · 다음 계약 id)을 채운다 */
  getDetail: async (
    contractId: number,
    params: ContractDetailNavParams = {}
  ) => {
    const { data } = await apiInstance.get<ContractDetailResponse>(
      `${BASE_URL}/${contractId}`,
      { params: paramsToSearchParams(params) }
    )
    return data
  },

  getDocument: async (contractId: number, type: ContractDocumentType) => {
    const { data } = await apiInstance.get<ContractDocumentDownloadResponse>(
      `${BASE_URL}/${contractId}/documents/${type}`,
      // 체결 문서가 아직 업로드 전이면 404가 정상이다 — 토스트로 알릴 일이 아니다
      { suppressErrorToast: true }
    )
    return data
  },

  /** 빈 초안 생성(B1) — 조건은 임시저장(PUT)으로 채운다 */
  create: async (body: ContractCreateRequest) => {
    const { data } = await apiInstance.post<ContractCreateResponse>(
      BASE_URL,
      body
    )
    return data
  },

  /** 임시저장 — 전체 교체. 409 CONTRACT_MODIFIED_ELSEWHERE는 호출부가 직접 처리한다 */
  update: async (contractId: number, body: ContractUpdateRequest) => {
    const { data } = await apiInstance.put<ContractDetailResponse>(
      `${BASE_URL}/${contractId}`,
      body,
      { suppressErrorToast: true }
    )
    return data
  },

  delete: async (contractId: number) => {
    await apiInstance.delete(`${BASE_URL}/${contractId}`)
  },

  /** 상태를 바꾸지 않는 검증 — C3 모달의 경고 열거·재작성 직후 위반 표시에 쓴다 */
  validate: async (contractId: number) => {
    const { data } = await apiInstance.post<ContractValidationResponse>(
      `${BASE_URL}/${contractId}/validate`
    )
    return data
  },

  /** 검토 요청 — 400(hardViolations)·409(WARNING_MISMATCH)는 호출부가 직접 처리한다 */
  requestReview: async (
    contractId: number,
    body: ContractReviewRequestRequest
  ) => {
    const { data } = await apiInstance.post<ContractDetailResponse>(
      `${BASE_URL}/${contractId}/review-request`,
      body,
      { suppressErrorToast: true }
    )
    return data
  },

  cancelReviewRequest: async (contractId: number) => {
    const { data } = await apiInstance.post<ContractDetailResponse>(
      `${BASE_URL}/${contractId}/review-request/cancel`
    )
    return data
  },

  requestResend: async (contractId: number) => {
    const { data } = await apiInstance.post<ContractResendRequestResponse>(
      `${BASE_URL}/${contractId}/resend-request`
    )
    return data
  },

  /** [해지 요청](C9) — 계약 상태는 그대로(체결완료)고 처리 대기 요청이 생긴다 */
  requestTermination: async (
    contractId: number,
    body: ContractTerminationRequestBody
  ) => {
    const { data } = await apiInstance.post<ContractDetailResponse>(
      `${BASE_URL}/${contractId}/termination-request`,
      body
    )
    return data
  },

  /** 이 조건으로 새 계약 작성 — 새 초안이 만들어지고 원 계약은 그대로 남는다 */
  duplicate: async (contractId: number) => {
    const { data } = await apiInstance.post<ContractDuplicateResponse>(
      `${BASE_URL}/${contractId}/duplicate`
    )
    return data
  },
}
