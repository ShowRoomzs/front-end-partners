/**
 * 급한 일(16 홈 H1 · 요청서 AK-28)의 서버 대기 값 — 개발 모드에서만 쓴다.
 * 기한이 지난 송장 · 검수의 공구명 · 신청번호 · 기한과 취소 요청 응답 기한은 서버가 아직 주지 않는다.
 */
export const URGENT_DEV_MOCK = import.meta.env.DEV
  ? {
      shipOverdue: "수분 크림 공구 · 발송 기한 10.15",
      inspectOverdue: "CLM-3006 · 검수 기한 10.15",
      cancelRequest: { title: "취소 요청 응답 1건", sub: "수분 크림 공구" },
    }
  : null
