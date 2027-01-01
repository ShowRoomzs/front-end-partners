/**
 * 03a 제안 서버 응답 · 요청 모양(back-end main 83b9d196 · 그대로 옮김).
 *
 * - `api/seller/proposal/controller/SellerProposalController.java` · `SellerProposalSendController.java`
 * - `domain/proposal/service/ProposalForm.java` · `ProposalSnapshotContent.java` · `ProposalSendability.java`
 * - `api/seller/proposal/dto/*` · `api/common/proposal/dto/ProposalSendDetailResponse.java` · `ProposalSendSummaryItem.java`
 *
 * 화면은 이 모양을 직접 쓰지 않고 `utils/serverMap.ts`가 `ProposalContent`(작성 카드 순서 모양)로 바꿔 쓴다.
 *
 * LocalDateTime 값은 UTC(…Z) 문자열 · LocalDate는 KST 날짜(yyyy-MM-dd)다.
 */

export type ServerSampleType = "ADVANCE" | "AFTER_CONFIRM" | "NONE"
/** 판매 방식(AK-81) — `ProposalSaleMethod` */
export type ServerSaleMethod = "SHOWROOM" | "EXTERNAL_LINK"
/** 회신 기한 종류(AK-89) — `ProposalReplyDeadlineType` */
export type ServerReplyDeadlineType = "DAYS" | "UNTIL_LINK_CLOSED"
export type ServerSampleFeeType = "FREE" | "PAID"

/** 보낸 길 — `ProposalSendChannel` */
export type ProposalSendChannel =
  | "CONNECTION_REQUEST"
  | "THREAD"
  | "PDF"
  | "LINK"
  | "GUIDE_TEXT"
  | "PUBLIC_LINK"

/** 보낸 건 상태 — `ProposalSendStatus`(기한이 지났는데 배치가 아직이면 EXPIRED로 내려온다) */
export type ProposalSendStatus =
  | "PENDING"
  | "LINK_OPENED"
  | "APPLIED"
  | "ACCEPTED"
  | "REJECTED"
  | "EXPIRED"
  | "CANCELED"

/** 제안서 작성 폼(`ProposalForm`) — 새로 만들기 · 고치기 · 복제 폼 · 초안이 같은 모양. 비운 칸은 null */
export interface ProposalFormDto {
  /** 고칠 때만 — 읽은 때의 버전(다르면 409 PROPOSAL_VERSION_CONFLICT) */
  version: number | null
  title: string | null
  replyDeadlineType: ServerReplyDeadlineType | null
  /** 7 · 14 · 30 — 「링크를 닫을 때까지」(UNTIL_LINK_CLOSED)면 null */
  replyDays: number | null
  contactName: string | null
  contactEmail: string | null
  contactPhone: string | null
  contactPhoneVisible: boolean | null
  /** 이 제안서의 브랜드 소개(300자) — 프로필은 바꾸지 않는다 */
  brandIntro: string | null
  achievements: string | null
  items: Array<ProposalFormItemDto> | null
  priceNegotiable: boolean | null
  consumerBenefit: string | null
  fixedFeeAmount: number | null
  /** 희망 공구 기간 글(30자) */
  periodText: string | null
  periodNegotiable: boolean | null
  sampleType: ServerSampleType | null
  sampleComposition: string | null
  /** 샘플이 없으면 null */
  sampleFeeType: ServerSampleFeeType | null
  /** 샘플 비용(원 · 배송비 포함) — PAID면 1원 이상 */
  sampleFee: number | null
  saleMethod: ServerSaleMethod | null
  preparedQuantity: number | null
  note: string | null
}

export interface ProposalFormItemDto {
  productId: number | null
  groupBuyPrice: number | null
  /** 리워드율(%) — 0.0 ~ 90.0 · 소수 첫째 자리까지 */
  rewardRate: number | null
  /** 상품 소개(100자 · 줄바꿈 가능) */
  introduction: string | null
}

/** 진열 상품(`ContractFormSourcesResponse.ProductOption`) — 계약 작성 재료와 같은 모양 */
export interface ProposalProductDto {
  productId: number
  productName: string
  regularPrice: number
  thumbnailUrl: string | null
  options: Array<{
    variantId: number
    variantName: string | null
    /** 옵션 정가(옵션가 포함) */
    regularPrice: number
    stock: number
    isRepresentative: boolean
  }>
}

export interface ProposalBrandDto {
  marketId: number
  name: string
  logoUrl: string | null
  siteUrl: string | null
  intro: string | null
}

export interface ProposalShippingDto {
  deliveryFee: number | null
  freeShippingThreshold: number | null
  jejuSurcharge: number | null
  remoteAreaSurcharge: number | null
  shippingLeadDays: number | null
}

/** 오늘 보낼 수 있는가 — 목록 · 상세가 싣고, 모든 보내기 API가 같은 판정으로 409를 던진다 */
export interface ProposalSendabilityDto {
  code: "OK" | "ITEMS_INVALID"
  invalidItems: Array<{
    productId: number
    name: string
    reason: "NOT_DISPLAYED" | "PRICE_ABOVE_REGULAR" | "PRODUCT_NOT_FOUND"
  }> | null
}

export interface ProposalListResponseDto {
  items: Array<{
    proposalId: number
    title: string
    thumbnails: Array<string | null>
    productCount: number
    acceptCount: number
    rejectCount: number
    modifiedAt: string
    sendability: ProposalSendabilityDto
  }>
  total: number
  limit: number
}

export interface ProposalFormSourcesDto {
  products: Array<ProposalProductDto>
  brand: ProposalBrandDto
  shipping: ProposalShippingDto
  contactDefaults: { name: string; email: string; phone: string | null }
  draft: ProposalFormDto
  liveCount: number
  limit: number
  /** 「공구 전용 링크로 판매」를 고를 수 있는가 — 링크에서 연락처를 받기 시작하기 전에는 false */
  externalLinkAvailable: boolean
}

export interface ProposalRecipientDto {
  /** 공용 링크에서 연락처를 남긴 사람은 null — `contactId`로 본다 */
  sendId: number | null
  contactId: number | null
  recipient: {
    type: "CREATOR" | "CONTACT" | "HANDLE" | "APPLICANT"
    creatorId: number | null
    handle: string | null
    name: string
    profileImageUrl: string | null
    unregistered: boolean
    withdrawn: boolean
  }
  channel: ProposalSendChannel
  sentAt: string
  status: ProposalSendStatus
  statusAt: string | null
  replyDeadlineAt: string | null
  /** 회신 기한이 「링크를 닫을 때까지」인가 */
  replyUntilClosed: boolean
  threadId: number | null
}

/** 연락처 창 — `GET /{proposalId}/contacts/{contactId}`. 보관 기한이 지나 지웠으면 404 */
export interface ProposalContactDto {
  contactId: number
  name: string
  /** 숫자만 */
  phone: string
  /** 앞의 @ 없이 */
  instagramId: string | null
  acceptedAt: string
  /** 보관 기한 — 남긴 날부터 6개월 */
  purgeAt: string
}

export interface ProposalDetailDto {
  proposalId: number
  version: number
  createdAt: string
  modifiedAt: string
  form: ProposalFormDto
  products: Array<ProposalProductDto>
  brand: ProposalBrandDto
  shipping: ProposalShippingDto
  sendability: ProposalSendabilityDto
  stats: { acceptCount: number; rejectCount: number }
  recentRecipients: Array<ProposalRecipientDto>
  recipientCount: number
  publicLink: {
    status: "NONE" | "OPEN" | "CLOSED"
    url: string | null
    /** 회신 마감(AK-124) — 「링크를 닫을 때까지」면 null. 지나도 `status`는 OPEN이다 */
    replyDeadlineAt: string | null
    /** 연 사람 · 가입 신청 · 거절(AK-86 · 94) — 닫은 링크와 새 링크를 합친 수 */
    openedCount: number
    appliedCount: number
    declinedCount: number
    /** 지금 닫으면 함께 마감되는 사람(AK-88) */
    waitingUntilClosedCount: number
    closedAt: string | null
  }
}

export interface ProposalSaveResponseDto {
  proposalId: number
  version: number
}

export interface ProposalRecipientListDto {
  tabs: Partial<
    Record<"ALL" | "WAITING" | "ACCEPTED" | "REJECTED" | "ENDED", number>
  >
  items: Array<ProposalRecipientDto>
  /** 공용 링크에서 가입하지 않고 거절한 사람 수 — 누구인지 모른다 */
  anonymousDeclineCount: number
}

export interface ProposalDeletePreviewDto {
  titles: Array<string>
  pendingRecipientCount: number
}

export interface ProposalGuideTextDto {
  text: string
  length: number
  overLimit: boolean
  limit: number
}

/** 공용 링크 복사 · 새 링크 — 복사한 날부터 새로 센 회신 마감과 안내문이 함께 온다(AK-124) */
export interface ProposalInviteResponseDto {
  code: string
  url: string
  /** 「링크를 닫을 때까지」면 null */
  replyDeadlineAt: string | null
  guideText: ProposalGuideTextDto
}

export interface ProposalThreadSendRequestDto {
  creatorId: number
  message: string | null
  /** 03a 보내기 창 · A16 창에서 연결 요청 presign으로 올린 첨부 */
  stagedAttachmentIds: Array<number> | null
  attachmentIds: Array<number> | null
  clientMessageId: string
}

export interface ProposalThreadSendResponseDto {
  sendId: number
  threadId: number
  messageId: number
  created: boolean
}

/**
 * 보낸 때 사본(`ProposalSnapshotContent` v2) — 빈 칸은 응답에서 빠진다.
 * 개편 전에 보낸 사본도 서버가 읽을 때 이 모양으로 옮겨 준다(공구 기간은 글로 · 특장점은 상품 소개로).
 */
export interface ProposalSnapshotDto {
  schemaVersion?: number
  proposalId?: number
  /** 인플루언서와 함께 보는 이름 — 「수분 크림 60ml 외 2종 공구 제안」 */
  name?: string
  saleMethod?: ServerSaleMethod
  replyDays?: number
  replyUntilClosed?: boolean
  contact?: { name?: string; email?: string; phone?: string }
  brand?: {
    marketId?: number
    name?: string
    logoUrl?: string
    siteUrl?: string
    intro?: string
    achievements?: string
  }
  items?: Array<{
    productId?: number
    name?: string
    thumbnailUrl?: string
    regularPrice?: number
    groupBuyPrice?: number
    discountRate?: number
    rewardRate?: number
    unitReward?: number
    introduction?: string
    options?: Array<{
      variantId?: number
      name?: string
      optionPrice?: number
      regularPrice?: number
      groupBuyPrice?: number
      unitReward?: number
      representative?: boolean
    }>
    optionPricesDiffer?: boolean
  }>
  priceNegotiable?: boolean
  consumerBenefit?: string
  conditions?: {
    rewardRateMin?: number
    rewardRateMax?: number
    fixedFeeAmount?: number
    period?: { text?: string; negotiable?: boolean }
    /** fee — 0 · 없음이면 무료 */
    sample?: { type?: ServerSampleType; composition?: string; fee?: number }
  }
  shipping?: ProposalShippingDto & { preparedQuantity?: number | null }
  note?: string
}

/** 연결 요청 첨부(`ConnectionRequestAttachmentItem`) */
export interface ConnectionRequestAttachmentDto {
  attachmentId: number
  status: "PENDING" | "UPLOADED" | "REJECTED"
  name: string
  sizeBytes: number
  contentType: string
}

/** 보낸 제안 한 건(`ProposalSendDetailResponse`) — 파트너센터 판 */
export interface ProposalSendDetailDto {
  sendId: number
  proposalId: number
  status: ProposalSendStatus
  channel: ProposalSendChannel
  sentAt: string
  replyDeadlineAt: string | null
  replyUntilClosed: boolean
  statusAt: string | null
  recipient: {
    type: string
    id: number | null
    name: string
    imageUrl: string | null
    withdrawn: boolean
  } | null
  threadId: number | null
  connectionRequestId: number | null
  attachments: Array<ConnectionRequestAttachmentDto> | null
  content: ProposalSnapshotDto
  actions: {
    canRespond: boolean
    answerInRequestInbox: boolean
    canCancel: boolean
    canCreateContract: boolean
  }
}

/** 스레드 제안 패널 한 줄(`ProposalSendSummaryItem`) */
export interface ProposalSendSummaryDto {
  sendId: number
  proposalId: number
  /** 담은 상품으로 만든 이름 */
  name: string
  saleMethod: ServerSaleMethod
  sentAt: string
  channel: ProposalSendChannel
  status: ProposalSendStatus
  replyDeadlineAt: string | null
  replyUntilClosed: boolean
  statusAt: string | null
  productCount: number
  minGroupBuyPrice: number | null
  maxDiscountRate: number | null
  rewardRateMin: number | null
  rewardRateMax: number | null
  fixedFeeAmount: number | null
  periodText: string | null
  sampleType: ServerSampleType | null
  deliveryFee: number | null
}
