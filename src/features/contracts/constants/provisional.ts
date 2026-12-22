/*
  【잠정】 문구 — 결정 노트 v0.2의 계약 항목 중 변호사 확인 뒤 바뀔 수 있는 것(시안 08 rev.9 → rev.22 해요체).
  바뀌면 이 파일만 고친다. 굵게 표시할 구절은 따로 떼어 둔다.
*/

/** 기-06 — 검토 통과 뒤 취소는 운영팀 직권만. 상대방 동의를 운영팀 대화방에서 확인한다(B4 계열 · B8) */
export const CANCEL_CONSENT_PHRASE = "상대방 동의를 운영팀 대화방에서 확인한 뒤"

/** 기-05 — 해지(성립 뒤 · 공구 오픈 전)는 운영팀이 상대 의사를 확인해 처리한다(C9 · B9) */
export const TERMINATION_HANDLER_PHRASE = "운영팀이 상대 의사를 확인해 처리"

/** 해지 요청 메모 — 서버 `ContractTerminationRequestRequest.memo` @Size(max = 1000) */
export const TERMINATION_MEMO_MAX_LENGTH = 1000

/**
 * 07 B5r · 08 B3r(12.20 · 요청서 Y-8) — 해지 요청을 보낸 뒤 패널 문장과 버튼 자리 문구.
 * 해지 요청은 취소할 수 없다(12.05 철회 기능 삭제).
 */
export const TERMINATION_PENDING_TEXT = {
  title: "해지 요청을 검토하고 있어요",
  sub: "운영팀이 인플루언서 의사를 확인하고 있어요",
  locked: "해지 요청은 취소할 수 없어요 · 반려되면 계약이 그대로 이어져요",
  toast: "해지를 요청했어요. 운영팀이 인플루언서 의사를 확인한 뒤 처리해요.",
}
