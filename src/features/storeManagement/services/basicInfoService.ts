import { apiInstance } from "@/common/lib/apiInstance"
import type { ChangeRequestBannerResponse } from "@/features/storeManagement/services/changeRequestService"
import type { Withdrawal } from "@/features/storeManagement/services/withdrawalService"

export type MarketStatus = "ACTIVE" | "SUSPENDED" | "WITHDRAWN" | string

export interface ReviewDocumentItem {
  documentType: string
  label: string
  fileUrl: string
  extension: string
}

/**
 * ⚠️ `string | null`인 필드는 백엔드 엔티티에서 DB 컬럼이 nullable인 값들이다
 * (`Seller`의 사업자 정보 전 항목, `Market.brandSiteUrl`).
 * 가입 심사 도중이거나 반려 시 파기(`purgePersonalDataOnRejection`)된 계정은
 * 실제로 null이 내려온다. 타입을 `string`으로 좁히면 그 null이 그대로 상태에 들어가
 * `.trim()`·`.length`에서 런타임 크래시가 난다 — 화면 진입 시 즉시 터졌던 원인이다.
 * null 가능 여부를 여기서 정확히 선언해 두고, 각 화면은 상태 초기화 시점에 `?? ""`로
 * 한 번만 정규화한다.
 */
export interface BusinessInfoResponse {
  brandName: string
  brandStatus: MarketStatus
  businessType: string | null
  marketName: string
  representativeName: string | null
  companyName: string | null
  businessRegistrationNumber: string | null
  businessCondition: string | null
  /** 사업장 주소 + 상세주소가 이미 결합된 단일 문자열 — 프론트에서 다시 분리하지 않는다 */
  businessAddress: string | null
  mailOrderRegNumber: string | null
  taxEmail: string | null
  /** 서버가 빈 값을 null로 저장한다(`normalizeBlank`) — 미입력 계정은 항상 null */
  brandSiteUrl: string | null
  /** 대표자 생년월일(1220 V-1) — 본인 화면에만 원문 `yyyy.MM.dd`. 미등록이면 null · 바꾸려면 변경 요청(V-4) */
  representativeBirthdate: string | null
  /**
   * 대표자 생년월일 등록 여부. false면 정산 지급이 「정산 정보 미입력」으로 보류될 수 있다(지급대행 서브몰 필수값).
   * 미등록일 때만 직접 수정으로 첫 입력을 받는다(서버: 등록된 값과 다르면 400 — 변경 요청으로).
   */
  representativeBirthdateRegistered: boolean
  reviewDocuments: Array<ReviewDocumentItem>
  /** 진행 중인 변경 요청이 없거나, 있어도 이미 확인(acknowledge)한 건이면 null */
  changeRequest: ChangeRequestBannerResponse | null
}

/**
 * 사업자 정보 직접 수정(`PATCH /v1/seller/basic-info/business`).
 * 사이트 링크는 브랜드 프로필 카드(`PUT /seller/basic-info/profile`)로 옮겼다 — 서버 5fe54620부터 `brandSiteUrl`을
 * 보내지 않으면(null) 그대로 둔다(`SellerBasicInfoDto.UpdateBusinessInfoRequest`). 이 화면은 보내지 않는다.
 */
export interface UpdateBusinessInfoRequest {
  taxEmail: string
  /** 보내지 않으면 그대로 · 빈 문자열이면 지움 — 사업자 정보 화면은 보내지 않는다 */
  brandSiteUrl?: string
  /** `yyyyMMdd` — 미등록 브랜드의 첫 입력만 받는다. 보내지 않거나 비우면 기존 값 유지 */
  representativeBirthdate?: string
}

export interface SettlementInfoResponse {
  bankName: string | null
  /** 뒤 6자리만 노출된 값 — 마스킹은 서버가 이미 처리해서 내려준다. 계좌 미등록이면 null */
  maskedAccountNumber: string | null
  accountHolder: string | null
  changeRequest: ChangeRequestBannerResponse | null
}

/** 4필드 모두 승인 후 온보딩에서 채워지는 값 — 그 전에는 null이다(`Market`의 shipping_* 컬럼) */
export interface ReturnAddress {
  recipientName: string | null
  recipientContact: string | null
  address: string | null
  detailAddress: string | null
}

export interface ManagerInfoResponse {
  managerName: string
  /** `Seller.phoneNumber` — nullable */
  managerContact: string | null
  csNumber: string
  returnAddress: ReturnAddress
}

export interface UpdateManagerInfoRequest {
  managerName: string
  managerContact: string
  csNumber: string
  recipientName: string
  recipientContact: string
  address: string
  detailAddress: string
}

/** 로그인 정보 잠금 — 탈퇴 신청 심사 중(4-I) */
export type IdentityLock = "WITHDRAWAL_PENDING"

export interface AccountInfoResponse {
  loginEmail: string
  /** 월 1회 제한 통과 ∧ 잠금 없음 — 잠금 중에도 false라 월 1회 문구는 잠금이 없을 때만 띄운다 */
  emailChangeable: boolean
  lastEmailChangedAt: string | null
  nextEmailChangeableAt: string | null
  /*
    아래 셋은 1021 백엔드에서 생긴 값이다.
  */
  passwordChangeable?: boolean
  identityLock?: IdentityLock | null
  /** 탈퇴 블록(4-F ~ 4-I) — 마켓이 없는 계정은 null */
  withdrawal?: Withdrawal | null
}

export interface ChangePasswordRequest {
  currentPassword: string
  newPassword: string
  newPasswordConfirm: string
}

export interface ChangeEmailRequest {
  currentPassword: string
  newEmail: string
}

/**
 * 배송·반품 정책(`GET /v1/seller/basic-info/delivery-policy` · 서버 SellerBasicInfoDto.DeliveryPolicyResponse).
 * 반품 · 교환 배송비는 모든 브랜드 같은 고정 금액(서버 설정값)이라 읽기만 한다 — 저장 요청에는 없다. 반품 수취 주소는 담당자·CS 탭.
 */
export interface DeliveryPolicyResponse {
  /** 발송 기한 N — 공구 마감 후 N영업일(주말·공휴일 제외 · 1~7) */
  shippingLeadDays: number
  /** 소비자 상품 상세에 자동 표시되는 문구 — 「공구 마감 후 3영업일 이내 발송 (주말·공휴일 제외)」 */
  shipDueText: string
  /** 미입력 계정은 null일 수 있다(`Market` 컬럼이 nullable) */
  defaultDeliveryFee: number | null
  /** 반품 배송비(편도 · 고정 3,000원) — 읽기 전용 · 서버 order.claim.return-delivery-fee */
  returnDeliveryFee?: number | null
  /** 교환 배송비(왕복 · 고정 6,000원) — 읽기 전용 · 서버 order.claim.exchange-delivery-fee */
  exchangeDeliveryFee?: number | null
  /** 없으면 null = 무료배송 없음 */
  freeShippingThreshold: number | null
  /**
   * 제주 추가비(V200 · 1021) — 응답에 없으면(undefined) 화면이 칸을 두지 않는다.
   * 그 값을 모르는 서버는 저장 요청에서 버리기 때문이다.
   */
  jejuSurcharge?: number | null
  /** 도서산간 추가비 — 제주 제외 */
  remoteAreaSurcharge: number | null
}

/** 네 값을 한 번에 저장 — 이후 접수되는 주문에만 적용(이미 접수된 주문은 주문 시점 값) */
export interface UpdateDeliveryPolicyRequest {
  /** 1~7 */
  shippingLeadDays: number
  defaultDeliveryFee: number
  /** 비우거나 0이면 무료배송 없음 — 서버가 0을 null로 저장한다(`UpdateDeliveryPolicyRequest`) */
  freeShippingThreshold: number | null
  /** 비우면(null) 0 — 서버가 제주 칸을 모르면 보내지 않는다 */
  jejuSurcharge?: number | null
  /** 비우면(null) 0 */
  remoteAreaSurcharge: number | null
}

export const basicInfoService = {
  getBusinessInfo: async () => {
    const { data } = await apiInstance.get<BusinessInfoResponse>(
      "/seller/basic-info/business"
    )
    return data
  },

  updateBusinessInfo: async (request: UpdateBusinessInfoRequest) => {
    await apiInstance.patch("/seller/basic-info/business", request)
  },

  getSettlementInfo: async () => {
    const { data } = await apiInstance.get<SettlementInfoResponse>(
      "/seller/basic-info/settlement"
    )
    return data
  },

  getManagerInfo: async () => {
    const { data } = await apiInstance.get<ManagerInfoResponse>(
      "/seller/basic-info/manager"
    )
    return data
  },

  updateManagerInfo: async (request: UpdateManagerInfoRequest) => {
    await apiInstance.put("/seller/basic-info/manager", request)
  },

  getDeliveryPolicy: async () => {
    const { data } = await apiInstance.get<DeliveryPolicyResponse>(
      "/seller/basic-info/delivery-policy"
    )
    return data
  },

  /**
   * 검증 실패는 400 `INVALID_INPUT` + 필드 문구(「발송 기한은 1~7영업일로 입력해 주세요.」 등) — 화면이 같은 규칙을
   * 먼저 막고, 그래도 오면 인터셉터가 서버 문구를 토스트로 띄운다.
   */
  updateDeliveryPolicy: async (request: UpdateDeliveryPolicyRequest) => {
    await apiInstance.put("/seller/basic-info/delivery-policy", request)
  },

  getAccountInfo: async () => {
    const { data } = await apiInstance.get<AccountInfoResponse>(
      "/seller/basic-info/account"
    )
    return data
  },

  changePassword: async (request: ChangePasswordRequest) => {
    await apiInstance.patch("/seller/basic-info/account/password", request)
  },

  changeEmail: async (request: ChangeEmailRequest) => {
    const { data } = await apiInstance.patch<AccountInfoResponse>(
      "/seller/basic-info/account/email",
      request
    )
    return data
  },
}
