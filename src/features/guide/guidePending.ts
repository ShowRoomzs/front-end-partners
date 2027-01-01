/**
 * 아직 배포본에 없는 기능을 적은 장의 글 — 키는 사진 파일 이름.
 *
 * guideContent.ts는 전달본 글 그대로 두고, 배포본에서만 그 문장을 뺀 글로 바꿔 보인다(개발 모드는 전달본 글).
 * 기능이 배포되면 그 줄을 지운다.
 */
export const GUIDE_PENDING_DESC: Readonly<Record<string, string>> = {
  // 답변 기한(AK-45 · AJ-30)
  "g-inq-01.webp":
    "소비자가 상품 상세에서 남긴 문의가 모여요. 오래 기다린 문의가 위에 와요. 탭으로 답변 대기 · 답변 완료 · 삭제 요청을 나눠 봐요.",
}
