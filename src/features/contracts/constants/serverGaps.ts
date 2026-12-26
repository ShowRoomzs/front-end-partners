/**
 * [제안서에서 가져오기](07 B1 · B1p) — 서버 제안서 API가 없다(요청서 AB절 · 03a와 같은 판단).
 * DEV에서만 `proposals.devMock.ts`를 읽어 보여 주고, 배포본은 줄째 숨긴다(수락한 제안서가 없을 때와 같은 모습).
 */
export const SHOW_PROPOSAL_IMPORT = import.meta.env.DEV
