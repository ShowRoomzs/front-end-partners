/**
 * 아직 배포본에 없는 기능을 적은 장의 글 — 키는 사진 파일 이름.
 *
 * guideContent.ts는 전달본 글 그대로 두고, 배포본에서만 그 문장을 뺀 글로 바꿔 보인다(개발 모드는 전달본 글).
 * 기능이 배포되면 그 줄을 지운다.
 */
export const GUIDE_PENDING_DESC: Readonly<Record<string, string>> = {}
