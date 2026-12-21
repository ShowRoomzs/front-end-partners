/**
 * 반품 · 교환 배송비 — MVP는 모든 브랜드 같은 금액(12-03 요청서 W · 12.13 대표 결정 · 파트너 약관 v1.2 제22조④).
 * 브랜드 입력 칸은 없고 온보딩 · 기본정보 배송·반품 정책에 읽기 전용으로 보여 준다(W-6).
 *
 * 서버에 이 값을 내려 주는 API가 아직 없다(W-1 플랫폼 설정값 요청) — 생기면 그 값으로 바꾼다.
 * 회수는 사유와 상관없이 소비자가 받았던 택배사로 착불이다(W-4).
 */
export const RETURN_DELIVERY_FEE = 3000
export const EXCHANGE_DELIVERY_FEE = 6000

export const formatWon = (value: number) => `${value.toLocaleString("ko-KR")}원`
