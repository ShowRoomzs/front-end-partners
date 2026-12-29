/**
 * 비사업자 원천징수율 — 서버가 세율을 주지 않는 화면(계약 · 공구 상세)에서만 쓴다(요청서 AI-30).
 * 2027.01.01부터 지급하는 리워드는 2.2%, 그 전에 지급한 건은 3.3%.
 */
export const WITHHOLDING_RATE_BREAKDOWN = "소득세 2% + 지방소득세 0.2%"

const NEW_RATE_FROM = "2027-01-01"

/** `paidOn` — 이미 지급한 날(YYYY-MM-DD…). 아직이거나 모르면 비운다 */
export function withholdingRateText(paidOn?: string | null) {
  return paidOn && paidOn.slice(0, 10) < NEW_RATE_FROM ? "3.3%" : "2.2%"
}
