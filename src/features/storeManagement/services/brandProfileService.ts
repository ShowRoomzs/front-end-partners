import { apiInstance } from "@/common/lib/apiInstance"
import { fileService } from "@/common/services/fileService"

/**
 * 브랜드 프로필(18 기본정보 › 계정 4-A · 1220 Y-15) — 서버에 따로 「브랜드 프로필 API」는 없고 이미 있는 두 곳을 묶는다.
 *
 * - 이미지 · 브랜드명 · 소개 = `GET/PATCH /v1/seller/markets/me`(`MarketDto.MarketProfileResponse` ·
 *   `UpdateMarketProfileRequest`). 운영팀 검토 없이 바로 반영된다.
 * - 브랜드 사이트 링크 = `PATCH /v1/seller/basic-info/business`의 `brandSiteUrl`(사업자 정보 직접 수정과 같은 요청).
 *
 * ⚠️ 서버 현재 규칙(origin/main 835c5a2e)이 시안보다 좁다 — 요청서 Y-15로 고쳐 달라고 한 것:
 * - `marketName` = 한글만 · 공백 불가(`^[가-힣]+$`) → 영문 · 숫자 브랜드명은 400
 * - `marketDescription` = 30자 · 줄바꿈 불가 → 30자를 넘거나 줄을 바꾸면 400
 * 화면은 시안 규칙(2~20자 · 1,000자)으로 받고, 서버가 거절하면 서버 문구를 그대로 보여 준다.
 */

export interface SnsLink {
  snsType: string
  snsUrl: string
}

/** `MarketDto.MarketProfileResponse`에서 이 화면이 쓰는 값만 */
export interface BrandProfileResponse {
  marketName: string
  marketDescription: string | null
  marketImageUrl: string | null
  snsLinks: Array<SnsLink> | null
}

/**
 * `UpdateMarketProfileRequest` — null(보내지 않음)이면 서버가 그 값을 그대로 둔다.
 * 단 `snsLinks`는 서버가 매번 지우고 다시 넣으므로(`clearSnsLinks`) 지금 값을 그대로 다시 보내야 한다.
 * 이미지 삭제 = 빈 문자열(null은 「그대로」라서 지울 수 없다).
 */
export interface UpdateBrandProfileRequest {
  marketName?: string
  marketDescription?: string
  marketImageUrl?: string
  snsLinks: Array<SnsLink>
}

export const brandProfileService = {
  get: async () => {
    const { data } =
      await apiInstance.get<BrandProfileResponse>("/seller/markets/me")
    return data
  },

  /** 실패 문구는 카드가 칸 아래 · 버튼 위에 직접 붙인다(전역 토스트 끔) */
  update: async (request: UpdateBrandProfileRequest) => {
    await apiInstance.patch("/seller/markets/me", request, {
      suppressErrorToast: true,
    })
  },

  /** 사이트 링크만 바꾼다 — 같은 요청의 세금계산서 이메일은 지금 값을 그대로, 생년월일은 보내지 않는다(그대로 유지) */
  updateSiteUrl: async (taxEmail: string, brandSiteUrl: string) => {
    await apiInstance.patch(
      "/seller/basic-info/business",
      { taxEmail, brandSiteUrl },
      { suppressErrorToast: true }
    )
  },

  /** 위치 조정을 마친 정사각 이미지 — MARKET 타입(최소 160×160 · 정사각 · 20MB 서버 검사) */
  uploadImage: async (file: File) => {
    const data = (await fileService.upload(file, "MARKET", {
      suppressErrorToast: true,
    })) as { imageUrl: string }
    return data.imageUrl
  },
}
