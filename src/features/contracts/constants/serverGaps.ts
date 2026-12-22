/*
  1220 계약 새 칸 — 서버 확인(back-end origin/main 835c5a2e · origin/feat/add e5b3b2c5, 12-22):
  `ContractUpdateRequest`에 postRetentionDays · sampleProvided · sampleComposition이 없고
  `FixedFeeTrigger`에 CONTRACT_SIGNED가 없다(백엔드 계획 2-5 · V241 · J-1 예정).
  서버가 모르는 값을 보내면 enum 400이 나므로, 서버가 받기 전까지는:
  - 배포본: 칸을 그리지 않고 요청에도 넣지 않는다(기존 동작 그대로)
  - DEV: 칸을 그리고 값은 `contracts.devMock.ts`(모듈 저장소)에만 남긴다
  서버가 받으면 아래 값을 true로 바꾸면 요청에 실리고 DEV 저장소는 쓰지 않는다.
*/

/** 서버가 1220 새 칸(게시 유지 · 샘플 · 지급 시점 「계약 체결 후」)을 받는가 */
export const CONTRACT_1220_SERVER_FIELDS = false

/** 화면에 1220 새 칸을 그리는가 — 서버가 받거나 개발 서버일 때 */
export const SHOW_CONTRACT_1220_FIELDS =
  CONTRACT_1220_SERVER_FIELDS || import.meta.env.DEV

/**
 * [제안서에서 가져오기](07 B1 · B1p) — 서버 제안서 API가 없다(요청서 AB절 · 03a와 같은 판단).
 * DEV에서만 `proposals.devMock.ts`를 읽어 보여 주고, 배포본은 줄째 숨긴다(수락한 제안서가 없을 때와 같은 모습).
 */
export const SHOW_PROPOSAL_IMPORT = import.meta.env.DEV
