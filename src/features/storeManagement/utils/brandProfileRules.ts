/**
 * 브랜드 프로필(18 기본정보 4-A · 4-P1 ~ 4-P4 · 01 온보딩 맨 위) 입력 규칙 · 문구.
 * 쇼룸 스튜디오 「쇼룸 프로필」과 같은 구성이다(1220 Y-15).
 *
 * 이미지 규칙은 서버 `ImageService`의 MARKET 타입과 같다 — 최소 160×160 · 정사각 · 최대 20MB · JPG · PNG · GIF.
 * 서버는 정사각만 받으므로 위치 조정 창(ImageCropModal)이 원에 맞춘 정사각 이미지로 잘라서 올린다.
 */

export const BRAND_NAME_MIN = 2
export const BRAND_NAME_MAX = 20
export const BRAND_INTRO_MAX = 1000

export const PROFILE_IMAGE_MAX_BYTES = 20 * 1024 * 1024
export const PROFILE_IMAGE_MIN_PX = 160
export const PROFILE_IMAGE_EXT = ["jpg", "jpeg", "png", "gif"]
export const PROFILE_IMAGE_ACCEPT = ".jpg,.jpeg,.png,.gif"

export const PROFILE_IMAGE_HINT = "최소 160×160 · JPG · PNG · GIF · 최대 20MB"
export const BRAND_NAME_HINT = "2~20자 · 중복 불가"
export const BRAND_INTRO_HINT = "인플루언서에게 제안할 때 함께 보여요"
export const BRAND_INTRO_PLACEHOLDER = "어떤 브랜드인지 소개해 주세요"
export const BRAND_SITE_PLACEHOLDER = "https:// 포함 전체 주소"
export const BRAND_SITE_HINT =
  "상품 상세의 [사이트에서 보기] 버튼과 인플루언서가 보는 브랜드 정보에 연결돼요"

/** 시안 4-P3 오류 4종(브랜드명 중복 · 이미지 형식 · 용량 · 사이트 주소 형식) + 해상도 · 업로드 실패 */
export const BRAND_PROFILE_ERROR = {
  duplicateName: "이미 쓰고 있는 브랜드명이에요. 다른 이름을 넣어 주세요.",
  /** 서버 `BrandNamePolicy.FORMAT_MESSAGE` — 서버 문구가 없을 때의 대체값 */
  nameFormat: "브랜드명은 2~20자, 한글 · 영문 · 숫자 · 공백만 쓸 수 있어요.",
  imageType: "JPG · PNG · GIF 파일만 올릴 수 있어요.",
  imageSize: "20MB를 넘었어요. 20MB 이하 JPG · PNG · GIF 파일을 올려 주세요.",
  imageResolution: "160×160 이상인 이미지를 올려 주세요.",
  imageUpload: "이미지를 올리지 못했어요. 다시 시도해 주세요.",
  siteUrl: "http:// 또는 https://로 시작하는 주소를 넣어 주세요.",
} as const

/** 서버 `UpdateBrandProfileRequest.brandSiteUrl` 패턴과 같다(빈 값 허용) */
export const isValidSiteUrl = (value: string) =>
  /^$|^https?:\/\/.+$/.test(value.trim())

/** 브랜드명 길이 — 비었거나 길이가 맞지 않으면 문구 없이 [저장]만 막는다(시안 4-P3) */
export const isBrandNameLengthOk = (value: string) => {
  const length = value.trim().length
  return length >= BRAND_NAME_MIN && length <= BRAND_NAME_MAX
}

/** 파일을 고른 직후 검사 — 형식 · 용량. 통과하면 null */
export function checkProfileImageFile(file: File): string | null {
  const ext = file.name.split(".").pop()?.toLowerCase() ?? ""
  if (!PROFILE_IMAGE_EXT.includes(ext)) return BRAND_PROFILE_ERROR.imageType
  if (file.size > PROFILE_IMAGE_MAX_BYTES) return BRAND_PROFILE_ERROR.imageSize
  return null
}

/** 서버 업로드 실패 코드 → 화면 문구(ErrorCode: INVALID_FILE_TYPE · FILE_SIZE_EXCEEDED · IMAGE_*) */
export function imageUploadErrorMessage(code: string | null): string {
  switch (code) {
    case "INVALID_FILE_TYPE":
      return BRAND_PROFILE_ERROR.imageType
    case "FILE_SIZE_EXCEEDED":
      return BRAND_PROFILE_ERROR.imageSize
    case "IMAGE_RESOLUTION_TOO_LOW":
      return BRAND_PROFILE_ERROR.imageResolution
    default:
      return BRAND_PROFILE_ERROR.imageUpload
  }
}
