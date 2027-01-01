/*
  계정 이용 정지 공용 모듈 — 화면별 차단(상품 · 공구 · 계약 · 정산 · 운영팀 채널)은 이 입구로만 가져다 쓴다.

  - useAccountSuspension()  내 정지 상태(isSuspended · sanction). 실패는 정지 아님으로 읽는다
  - <SuspensionBanner />    모든 페이지 탑바 아래 배너(정지가 아니면 null)
  - <SuspensionChip />      탑바 브랜드명 옆 「정지」 칩
  - <SanctionHoldBadge hold={row.hold} />  공구명 옆 보류 배지(서버 SanctionHoldView)
  - holdShortLabel(hold)    「성립 보류」처럼 보류 이름만(계약 목록 · 홈)
  - <SuspendedEmptyState feature="상품 등록" />  URL 직접 진입 차단 화면
  - <SuspensionBlockedTip blocked>  꺼진 버튼을 감싸 말풍선 「이용 정지 중에는 이용할 수 없어요」
  - SUSPENSION_COPY.blockedTooltip  같은 문구(title 속성 등에 직접 쓸 때)
*/
export { default as SanctionHoldBadge } from "./components/SanctionHoldBadge"
export { default as SuspendedEmptyState } from "./components/SuspendedEmptyState"
export { default as SuspensionBlockedTip } from "./components/SuspensionBlockedTip"
export { default as SuspensionBanner } from "./components/SuspensionBanner"
export { default as SuspensionChip } from "./components/SuspensionChip"
export { SUSPENSION_COPY, SUSPENSION_NAME } from "./constants/copy"
export {
  ACCOUNT_STATUS_QUERY_KEY,
  useAccountSuspension,
  type AccountSuspension,
} from "./hooks/useAccountSuspension"
export type {
  MemberAccountSanction,
  MemberAccountStatusResponse,
  MemberSanctionTerm,
  SanctionHoldView,
} from "./types"
export { holdShortLabel } from "./utils/format"
export { appealPath } from "./utils/paths"
