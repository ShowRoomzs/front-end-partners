/**
 * 운영팀 스레드에 붙는 요청 이름(결정 7-55 · 05b 맨 위 표 · AK-49 · AJ-51).
 *
 * 다른 화면에서 운영팀으로 오면 입력칸 위에 이름과 대상이 붙고, 보낼 때 서버에 `requestType` ·
 * `targetType` · `targetId`로 실린다. 이름은 화면이 붙이고 사람이 고르지 않는다.
 */
const REQUESTS = {
  PRODUCT_RELIST: { name: "상품 다시 진열 요청", targetType: "PRODUCT" },
  PRODUCT_STOP_SALE: { name: "상품 판매 중지 요청", targetType: "PRODUCT" },
  PRODUCT_INQUIRY_RESTORE: {
    name: "상품 문의 되돌리기 요청",
    targetType: "PRODUCT_INQUIRY",
  },
  CONTRACT_INQUIRY: { name: "계약 문의", targetType: "CONTRACT" },
  POST_REPORT: { name: "게시물 신고", targetType: "GROUP_BUY" },
  GROUP_BUY_SUSPENSION_OPINION: {
    name: "공구 중단 의견",
    targetType: "GROUP_BUY",
  },
  RETURN_INSPECTION_INQUIRY: { name: "반품 검수 문의", targetType: "CLAIM" },
  SANCTION_APPEAL: { name: "이용 정지 이의 신청", targetType: null },
  WITHDRAWAL_INQUIRY: { name: "탈퇴 문의", targetType: null },
} as const

export type OperatorRequestType = keyof typeof REQUESTS

export interface OperatorRequest {
  type: OperatorRequestType
  name: string
  /** 계약 · 공구 · 상품 · 문의 — 대상이 없는 요청은 null */
  target: { type: string; id: number; name: string } | null
}

export function operatorThreadPath(
  type: OperatorRequestType,
  target?: { id: number; name: string | null },
  /** 서버가 운영팀 스레드 id를 준 자리 */
  threadId?: number
): string {
  const params = new URLSearchParams(
    threadId ? { threadId: String(threadId) } : { operator: "1" }
  )
  params.set("request", type)
  if (target) {
    params.set("targetId", String(target.id))
    if (target.name) params.set("target", target.name)
  }
  return `/connections?${params.toString()}`
}

export function readOperatorRequest(
  searchParams: URLSearchParams
): OperatorRequest | null {
  const type = searchParams.get("request") as OperatorRequestType | null
  if (!type || !Object.hasOwn(REQUESTS, type)) return null
  const { name, targetType } = REQUESTS[type]
  const id = Number(searchParams.get("targetId"))
  return {
    type,
    name,
    target:
      targetType && id
        ? { type: targetType, id, name: searchParams.get("target") ?? "" }
        : null,
  }
}
