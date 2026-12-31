/*
  계약 입력 규칙(§25-6·§25-7) — 서버 `ContractValidator`와 같은 값이다.
  여기 값은 즉시 피드백·달력 잠금용이고, 검토 요청 시 서버가 전부 다시 본다.
*/

/** 공구 시작 일시 하한 — 검토 요청일 + 7일(H5). 서명·게시물 등록·오픈 승인 리드타임 */
export const LEAD_DAYS = 7
/** 공구 기간 3~30일(H4) — 양끝 포함 일수 */
export const MIN_PERIOD_DAYS = 3
export const MAX_PERIOD_DAYS = 30

export const TITLE_MIN_LENGTH = 2
export const TITLE_MAX_LENGTH = 40
export const NOTE_MAX_LENGTH = 500

/**
 * 계약 상품 최대 10개 — 하드 차단(12.15 대표 · 시안 B1c · 요청서 AC). 10개면 [+ 상품 추가]가 막힌다.
 * 서버는 임시저장은 받고 검토 요청 때만 위반(ITEM_COUNT_LIMIT · ContractValidator)으로 막는다.
 * 11개 이상이 저장돼 있던 초안은 화면도 오류로 막는다.
 */
export const MAX_CONTRACT_ITEMS = 10

/** 게시 유지 — 계약서 제8조③에 30일로 고정(AK-110). 고르지 않고 저장할 때 그대로 보낸다 */
export const DEFAULT_POST_RETENTION_DAYS = 30
/** 샘플 구성 40자(계약서 제12조 표) */
export const SAMPLE_COMPOSITION_MAX_LENGTH = 40
/** 2차 활용 범위(계약서 제9조 · 서버 `@Size(max = 200)`) — 비우면 「따로 정하지 않음」 */
export const SECONDARY_USE_SCOPE_MAX_LENGTH = 200

/** 게시 완료 — 고르지 않고 글로만 보여 준다(AK-110) */
export const POST_COMPLETION_TEXT = "공동구매 종료 이전까지"

/** 원고료(고정 지급) — 0원 허용 · 최대 1,000만원 */
export const FIXED_FEE_MAX = 10_000_000
/** 리워드율 0~90% · 0.1% 단위(H3) */
export const REWARD_RATE_MAX = 90
/** 공구가 10원 단위(H2) */
export const PRICE_UNIT = 10

/** 달력 모달 시각 — 분은 5분 단위 드롭다운 */
export const MINUTE_STEP = 5
export const DEFAULT_START_TIME = { hour: 10, minute: 0 }
/**
 * 공구 종료 시각 23:59(12.11 대표 · 요청서 K-1) — 종료 모달만 분 목록에 59를 더하고(모든 시에서) 기본값은 23:59.
 * 서버가 HH:59:59까지 결제분을 공구 주문으로 센다(K-2).
 */
export const END_EXTRA_MINUTE = 59
export const DEFAULT_END_TIME = { hour: 23, minute: 59 }

export const SECONDARY_USE_DEFAULT_MONTHS = 12

/** 경고 임계값 — 화면 표시(할인율 문구 등)용. 판정 자체는 서버 `/validate`가 한다 */
export const WARNING_PERIOD_DAYS = 14

/** 경고 미리보기 임계값 — 서버 `ContractWarningCode` W1 · W2 · W4 · W6과 같은 값(W3은 위 14일) */
export const WARNING_DISCOUNT_RATE = 70
export const WARNING_REWARD_RATE = 40
export const WARNING_START_AFTER_DAYS = 60
export const WARNING_FIXED_FEE = 1_000_000

/** 결제 수수료(제출 규격 AK-23 · 확정) — 서버 `settlement.pgFeeRate`는 아직 null로 온다 */
export const PG_FEE_TEXT = "PG · 3.0% · 부가세 포함"
