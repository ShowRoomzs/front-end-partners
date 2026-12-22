import type { PageResponse } from "@/common/types/page"
import type {
  ClaimDetailResponse,
  ClaimListItem,
  ClaimSameBoxItem,
} from "@/features/claims/types"

/*
  반품·교환 DEV 목업 — 서버에 아직 없는 값만 채운다(배포본에는 들어가지 않는다:
  claimService가 `import.meta.env.DEV` 분기 안에서 동적으로 불러온다). 서버가 값을 주기 시작하면
  (undefined가 아니면) 손대지 않는다.

  - 반려 이의 `dispute`(요청서 N-1 · 11 A6 · D4) — 반려 보류 첫 행은 「이의 접수」, 반려 뒤 환불로 닫힌 건은 「이의 인용」
  - 같은 박스 신청 `sameBoxClaims`(요청서 O-1 · 11 B2c) — 회수 묶음이 2건 이상이면 다른 신청 한 건을 지어 낸다
*/

const MOCK_DISPUTED_AT = "2026-08-24T01:12:00Z"
const MOCK_ACCEPTED_AT = "2026-08-26T06:40:00Z"

export function withClaimListDevMock(
  page: PageResponse<ClaimListItem>
): PageResponse<ClaimListItem> {
  let disputeGiven = false
  return {
    ...page,
    content: page.content.map(row => {
      if (row.dispute !== undefined) return row
      if (row.status === "REJECT_HOLD" && !disputeGiven) {
        disputeGiven = true
        return {
          ...row,
          dispute: {
            disputedAt: MOCK_DISPUTED_AT,
            acceptedAt: null,
            deadlinePaused: true,
          },
        }
      }
      return { ...row, dispute: null }
    }),
  }
}

export function withClaimDetailDevMock(
  detail: ClaimDetailResponse
): ClaimDetailResponse {
  const { summary } = detail
  let next = detail

  if (summary.dispute === undefined) {
    const rejectedThenRefunded =
      summary.outcome?.code === "REFUNDED" &&
      detail.history.some(item => item.eventType === "INSPECTION_REJECTED")
    next = {
      ...next,
      summary: {
        ...summary,
        dispute: rejectedThenRefunded
          ? {
              disputedAt: MOCK_DISPUTED_AT,
              acceptedAt: MOCK_ACCEPTED_AT,
              deadlinePaused: false,
            }
          : summary.status === "REJECT_HOLD"
            ? {
                disputedAt: MOCK_DISPUTED_AT,
                acceptedAt: null,
                deadlinePaused: true,
              }
            : null,
      },
    }
  }

  if (detail.sameBoxClaims === undefined) {
    const collection = summary.collection
    const siblings: Array<ClaimSameBoxItem> =
      collection && collection.size > 1
        ? [
            {
              claimId: null,
              claimNumber:
                collection.leadClaimNumber !== summary.claimNumber
                  ? collection.leadClaimNumber
                  : `${summary.claimNumber}-B`,
              productName: "같은 박스 다른 상품(DEV 목업)",
              optionName: "단품",
              exchangeOptionName: null,
              quantity: 1,
              status: "RECEIVED",
              statusLabel: "검수 대기",
            },
          ]
        : []
    next = { ...next, sameBoxClaims: siblings }
  }
  return next
}
