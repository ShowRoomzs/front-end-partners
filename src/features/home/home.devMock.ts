/**
 * 급한 일(16 홈 H1 · 요청서 AK-28)의 서버 대기 값 — 개발 모드에서만 쓴다.
 * 기한이 지난 송장 · 검수의 공구명 · 신청번호 · 기한. 서버 홈 응답에 `urgent`가 생겼다 — 이으면 지운다.
 */
export const URGENT_DEV_MOCK = import.meta.env.DEV
  ? {
      shipOverdue: "수분 크림 공구 · 발송 기한 10.15",
      inspectOverdue: "CLM-3006 · 검수 기한 10.15",
    }
  : null
