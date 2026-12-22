/*
  계정 이용 정지 — 상품 관리 문구(시안 ui-partner-15 rev.7 S2b · B10 · 해요체 Y-24).
  공통 문구(툴팁 · [운영팀에 소명하기])는 `@/features/suspension`에 있다.
*/

/** S2b 정지 중 `/product/register` 직접 진입 빈 상태 */
export const REGISTER_BLOCKED_TITLE =
  "계정 이용 정지 중에는 상품을 등록할 수 없어요"

export const REGISTER_BLOCKED_DESCRIPTION =
  "정지가 풀리면 다시 등록할 수 있어요"

/** B10 — 브랜드 요청 미진열 상품: 진열 복귀(미진열 → 진열)는 정지 중 막힌다 */
export const REDISPLAY_BLOCKED_NOTICE = {
  title: "계정 이용 정지 중에는 다시 진열할 수 없어요",
  body: "정지가 풀린 뒤 연결·소통의 SHOWROOMZ 운영팀 대화방에서 진열을 요청해 주세요. 상품 정보 수정과 재고 입력은 지금도 저장돼요.",
} as const
