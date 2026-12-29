/**
 * 운영팀 스레드에 붙는 요청 이름(결정 7-55 · 05b 맨 위 표 · AK-49 · AJ-51).
 *
 * 서버의 메시지 보내기는 아직 요청 종류 · 대상을 받지 않는다. 그래서 배포본은 지금처럼 운영팀 스레드만 열고,
 * 개발 모드에서만 입력칸 위에 이름과 대상을 붙인다(보내는 본문은 그대로다).
 */
export type OperatorRequestName =
  | "상품 다시 진열 요청"
  | "상품 판매 중지 요청"
  | "상품 문의 되돌리기 요청"
  | "계약 문의"
  | "게시물 신고"
  | "공구 중단 의견"
  | "반품 검수 문의"
  | "이용 정지 이의 신청"
  | "탈퇴 문의"

export interface OperatorRequest {
  name: string
  /** 계약 · 공구 · 상품 이름 */
  target: string | null
}

const OPERATOR_THREAD_PATH = "/connections?operator=1"

export function operatorThreadPath(
  name: OperatorRequestName,
  target?: string | null
): string {
  if (!import.meta.env.DEV) return OPERATOR_THREAD_PATH
  const params = new URLSearchParams({ operator: "1", request: name })
  if (target) params.set("target", target)
  return `/connections?${params.toString()}`
}

export function readOperatorRequest(
  searchParams: URLSearchParams
): OperatorRequest | null {
  const name = import.meta.env.DEV ? searchParams.get("request") : null
  return name ? { name, target: searchParams.get("target") } : null
}
