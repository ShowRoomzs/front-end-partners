/*
  계정 이용 정지 · 상대 계정 보류 문구 — 시안 ui-partner-15 rev.9 S4a · S4b · R1.
  상태 배지는 그대로 두고 오른쪽 패널의 상태 문장이 보류를 말한다(긴 안내 띠 없음).
  명칭(기-01)이 【잠정】이라 바뀌면 이 파일과 `@/features/suspension`의 copy만 고친다.
*/

/** S4a — 정지 전에 써 둔 초안: 열람 · 삭제만 */
export const DRAFT_SUSPENDED_STATUS = {
  title: "지금은 고칠 수 없어요",
  sub: "정지가 풀리면 이어서 작성할 수 있어요",
  fine: "내용 보기와 삭제는 할 수 있어요",
} as const

/**
 * 정지 보류 패널 문장 — 남은 날은 내 정지(S4b)일 때만 안다(`signingMineSub`).
 * 상대 정지는 언제 멈췄는지 서버가 주지 않아 「남은 기한부터」로 쓴다.
 */
export const HOLD_STATUS = {
  /** S4b — 내 정지 · 서명 진행중 */
  signingMine: {
    title: "계약 성립이 보류됐어요",
    sub: "서명 기한이 멈춰 있어요 · 정지가 풀리면 남은 기한부터 다시 세요",
    fine: "전자서명 링크는 그대로 열리지만, 정지 중에는 운영팀이 계약 성립 처리를 하지 않아요",
  },
  /** R1 — 상대 정지 · 서명 진행중. 정지 사실 · 사유는 내리지 않는다(「상대 계정 사정」) */
  signingCounterparty: {
    title: "계약 성립이 잠시 보류됐어요",
    sub: "상대 계정 사정이에요 · 서명 기한은 멈춰 있어요",
    fine: "풀리면 남은 기한부터 다시 세고 알림으로 알려 드려요 · 기다리기 어려우면 운영팀 스레드에 문의해 주세요",
  },
  /** 공구 생성 대기 · 보류 — 시안에 없는 경우라 쇼룸 스튜디오와 같은 말로 쓴다 */
  creationMine: {
    title: "공구 생성이 보류됐어요",
    sub: "계약은 성립했어요 · 정지가 풀리면 이어서 공구가 만들어져요",
    fine: null,
  },
  creationCounterparty: {
    title: "공구 생성이 잠시 보류됐어요",
    sub: "상대 계정 사정이에요 · 풀리면 알림으로 알려 드려요",
    fine: null,
  },
} as const

/** S4b — 기한은 정지된 순간 멈추므로 그날 기준 남은 날을 적는다. 모르면 기본 문장 */
export const signingMineSub = (remainingDays: number | null) =>
  remainingDays !== null && remainingDays > 0
    ? `서명 기한이 멈춰 있어요 · 정지가 풀리면 남은 ${remainingDays}일부터 다시 세요`
    : HOLD_STATUS.signingMine.sub

export const HOLD_DUE_LABEL = "보류"
/** 내 서명 칸(S4b · R1) */
export const MY_SIGN_PAUSED = "서명 대기 · 기한 멈춤"
