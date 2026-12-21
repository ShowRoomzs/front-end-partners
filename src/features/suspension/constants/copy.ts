/*
  계정 이용 정지 문구 — 시안 ui-partner-15-suspension rev.7(S1 · S1a 한 줄 배너 · Z9 해요체) · Y-24.
  기-01 · 기-02 · 기-03이 모두 【잠정】이라 변호사 확인 뒤 바뀔 수 있다 — 문구는 여기 한 곳에서만 고친다.
*/

/** 기-01 【잠정】 명칭 */
export const SUSPENSION_NAME = "계정 이용 정지"

export const SUSPENSION_COPY = {
  /** S1 한 줄 배너 제목 */
  bannerTitle: "계정 이용이 정지됐어요",
  /** 「사유 {사유} · 2026.10.08 ~ 11.07 (30일)」의 앞말 */
  reasonLabel: "사유",
  expand: "자세히",
  collapse: "접기",
  appealButton: "운영팀에 소명하기",

  /* S1a [자세히] 펼침 — 왼쪽 이름 · 오른쪽 내용 */
  rowSuspendedAt: "정지 일시",
  rowAutoRelease: "자동 해제",
  autoReleaseSuffix: "기간이 끝나면 자동으로 풀려요",
  /** 기간 없는 정지(종료일 null) — 시안에 없는 경우라 새로 썼다 */
  autoReleaseNone: "운영팀이 해제할 때까지 이어져요",
  rowAppeal: "이의 신청",
  /** 기-02 【잠정】 — 영업일 수는 서버 `term.appealBusinessDays`. 없으면 결정 노트 값(3) */
  appealDeadline: (date: string) => `${date}까지`,
  appealDeadlineRule: (days: number | undefined) =>
    `통지 후 ${days ?? 3}영업일까지`,
  /** 시안은 「운영팀 채널」이지만 파트너센터 호칭은 「운영팀 대화방」(1220 1장 · Y-12) */
  appealWhere: "운영팀 대화방에서 받아요",
  /** 운영팀이 상세 사유를 적었을 때만 */
  rowOperatorNote: "운영팀 안내",
  rowBlocked: "못 하는 일",
  blocked:
    "상품 등록 · 미진열 상품 다시 진열 · 계약 작성과 검토 요청 · 연결 요청 · 공구 기간 연장 요청",
  rowAllowed: "그대로 되는 일",
  /** 기-03 【잠정】 정지 중 탈퇴 허용 — 조건은 기본정보 관리 4-G2와 같다 */
  allowed:
    "주문 처리 · 반품·교환 · 문의 답변 · 진행 중 공구 판매 · 정산 조회 · 탈퇴 신청",
  /** 지급 정지 사유(정산 정보 불일치 · 사업자 정보 허위 기재)일 때만 */
  rowPayout: "정산 지급",
  payoutHeld: "정산은 확정까지 진행돼요 · 정지가 풀리면 다음 영업일에 지급돼요",
  payoutHeldLink: "정산 정보 수정하기",

  /** 탑바 브랜드명 뒤 칩 */
  chip: "정지",
  /** 진입 버튼은 숨기지 않고 비활성 + 이 말풍선(Y-24 · DS v1.4 6) */
  blockedTooltip: "계정 이용 정지 중에는 이용할 수 없어요",
  /** 기간 없는 정지 — 배너 기간 자리 */
  untilReleased: "해제 시까지",
} as const

/** URL 직접 진입 빈 상태(S2b) — `계정 이용 정지 중에는 {기능}을 이용할 수 없어요` */
export const SUSPENDED_EMPTY_TITLE = (featureWithParticle: string) =>
  `계정 이용 정지 중에는 ${featureWithParticle} 이용할 수 없어요`
