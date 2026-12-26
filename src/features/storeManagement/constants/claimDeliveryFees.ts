/**
 * 반품 · 교환 배송비 — MVP는 모든 브랜드 같은 금액(12-03 요청서 W · 12.13 대표 결정 · 파트너 약관 v1.2 제22조④).
 * 브랜드 입력 칸은 없고 온보딩 · 기본정보 배송·반품 정책에 읽기 전용으로 보여 준다(W-6).
 *
 * 기본정보 배송·반품 정책은 서버 값(`returnDeliveryFee` · `exchangeDeliveryFee`)을 쓰고, 이 상수는 값이 없을 때의 대체값이다
 * (서버 설정 order.claim.return-delivery-fee · exchange-delivery-fee 기본값과 같다). 온보딩은 registerToken으로 읽을
 * 공개 API가 없어 이 상수를 쓴다(서버 5fe54620 기준).
 * 회수는 사유와 상관없이 소비자가 받았던 택배사로 착불이다(W-4).
 */
export const RETURN_DELIVERY_FEE = 3000
export const EXCHANGE_DELIVERY_FEE = 6000

export const formatWon = (value: number) => `${value.toLocaleString("ko-KR")}원`
