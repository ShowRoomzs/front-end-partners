/**
 * 대표자 생년월일 — 결제대행사(KG이니시스) 지급대행 서브몰 등록 필수값.
 * 온보딩(01 · 필수)과 기본정보 관리 › 사업자 정보(18 · 직접 수정)가 같은 규칙을 쓴다.
 *
 * 서버 규칙(`RepresentativeBirthdates.normalize`): `yyyyMMdd` 또는 `yyyy-MM-dd` · 실제 있는 날짜 ·
 * 오늘 이후 · 1900년 이전이면 400. 화면은 8자리 숫자만 받고 그대로 보낸다.
 */

/**
 * 생년월일을 받을 사업자 유형. 12-03 요청서 I-9(12.10)에서 「모든 브랜드」로 정했다 — 법인을 빼기로
 * 바뀌면 여기만 `["일반과세자", "간이과세자"]`처럼 고친다.
 *
 * ⚠️ 온보딩 제출(`SellerCompleteRegistrationRequest.representativeBirthdate`)은 서버가 `@NotBlank`로
 * 받으므로, 온보딩에서 빼려면 서버도 같이 바뀌어야 한다. 온보딩 시점에는 화면이 사업자 유형을 모른다
 * (registerToken으로는 마켓 조회가 안 됨) — 그래서 유형을 모르면 필수로 본다.
 */
export const REPRESENTATIVE_BIRTHDATE_REQUIRED_FOR:
  | "ALL"
  | ReadonlyArray<string> = "ALL"

export function isRepresentativeBirthdateRequired(
  businessType?: string | null
): boolean {
  if (REPRESENTATIVE_BIRTHDATE_REQUIRED_FOR === "ALL") return true
  if (!businessType) return true
  return REPRESENTATIVE_BIRTHDATE_REQUIRED_FOR.includes(businessType)
}

export const BIRTHDATE_PLACEHOLDER = "8자리 숫자 (예: 19850315)"
export const BIRTHDATE_FORMAT_ERROR =
  "생년월일 8자리를 입력해 주세요. (예: 19850315)"
export const BIRTHDATE_REQUIRED_ERROR = "대표자 생년월일을 입력해 주세요."

/** 숫자 말고는 입력 즉시 걸러낸다(최대 8자리) */
export const sanitizeBirthdateInput = (value: string) =>
  value.replace(/\D/g, "").slice(0, 8)

/** 8자리 · 실제 날짜 · 1900년 이후 · 오늘 이전. 빈 값은 통과(필수 여부는 호출부가 따로 본다) */
export function validateBirthdate(value: string): true | string {
  if (!value) return true
  if (!/^\d{8}$/.test(value)) return BIRTHDATE_FORMAT_ERROR
  const year = Number(value.slice(0, 4))
  const month = Number(value.slice(4, 6))
  const day = Number(value.slice(6, 8))
  const date = new Date(year, month - 1, day)
  const isRealDate =
    date.getFullYear() === year &&
    date.getMonth() === month - 1 &&
    date.getDate() === day
  if (!isRealDate || year < 1900 || date.getTime() > Date.now()) {
    return BIRTHDATE_FORMAT_ERROR
  }
  return true
}
