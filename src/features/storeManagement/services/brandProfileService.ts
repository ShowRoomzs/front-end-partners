import { apiInstance } from "@/common/lib/apiInstance"
import { fileService } from "@/common/services/fileService"

/**
 * 브랜드 프로필(18 기본정보 › 계정 4-A · 1220 Y-15) — 서버 `SellerBasicInfoController`(origin/main 5fe54620).
 *
 * - 조회 `GET /v1/seller/basic-info/profile` · 저장 `PUT /v1/seller/basic-info/profile`
 *   (`SellerBasicInfoDto.BrandProfileResponse` · `UpdateBrandProfileRequest`) — 운영팀 검토 없이 바로 반영된다.
 * - 저장은 카드 전체를 덮어쓴다(빈 값 = 지움). 이미지 · 소개 · 사이트를 바꾸지 않아도 지금 값을 그대로 보낸다.
 * - 브랜드명 중복 확인 `GET /v1/seller/basic-info/profile/check-name?marketName=` — 내 브랜드의 지금 이름은 쓸 수 있다.
 * - 브랜드명 규칙(서버 `BrandNamePolicy`) = 2~20자 · 한글 · 영문 · 숫자 · 공백. 어기면 400 `INVALID_BRAND_NAME_FORMAT`,
 *   중복이면 400 `DUPLICATE_MARKET_NAME`.
 */

/** `SellerBasicInfoDto.BrandProfileResponse` */
export interface BrandProfileResponse {
  /** 없으면 null(회색 기본 원) */
  marketImageUrl: string | null
  marketName: string
  /** 최대 1,000자 · 없으면 null */
  marketDescription: string | null
  /** 없으면 null */
  brandSiteUrl: string | null
}

/** `SellerBasicInfoDto.UpdateBrandProfileRequest` — 카드 값 전체(빈 문자열 = 지움) */
export interface UpdateBrandProfileRequest {
  marketImageUrl: string
  marketName: string
  marketDescription: string
  brandSiteUrl: string
}

/** `SellerBasicInfoDto.BrandNameCheckResponse` */
export interface BrandNameCheckResponse {
  available: boolean
  code: "AVAILABLE" | "DUPLICATE" | "INVALID_FORMAT" | (string & {})
  /** 칸 아래 문구 — 서버가 정한다 */
  message: string
}

const BASE = "/seller/basic-info/profile"

export const brandProfileService = {
  get: async () => {
    const { data } = await apiInstance.get<BrandProfileResponse>(BASE)
    return data
  },

  /** 실패 문구는 카드가 칸 아래 · 버튼 위에 직접 붙인다(전역 토스트 끔) */
  update: async (request: UpdateBrandProfileRequest) => {
    const { data } = await apiInstance.put<BrandProfileResponse>(
      BASE,
      request,
      { suppressErrorToast: true }
    )
    return data
  },

  checkName: async (marketName: string) => {
    const { data } = await apiInstance.get<BrandNameCheckResponse>(
      `${BASE}/check-name`,
      { params: { marketName }, suppressErrorToast: true }
    )
    return data
  },

  /** 위치 조정을 마친 정사각 이미지 — MARKET 타입(최소 160×160 · 정사각 · 20MB 서버 검사) */
  uploadImage: async (file: File) => {
    const data = (await fileService.upload(file, "MARKET", {
      suppressErrorToast: true,
    })) as { imageUrl: string }
    return data.imageUrl
  },
}
