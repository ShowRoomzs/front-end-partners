import type { ClaimDetailResponse } from "@/features/claims/types"

/**
 * 일부 반려로 갈라진 건의 원래 접수 id — 아니면 null.
 * 접수번호는 서버가 「CLM-{id}」로 만든다(SellerClaimQueryService). 응답에 id가 따로 없어 번호에서 읽는다.
 */
export function splitClaimIdOf(detail: ClaimDetailResponse) {
  const id = detail.rejection?.splitFromClaimNumber?.match(/^CLM-(\d+)$/)?.[1]
  return id ? Number(id) : null
}
