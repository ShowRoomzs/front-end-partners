/**
 * 03a 제안 서버 응답 · 요청 모양(back-end main 5fe54620 · 그대로 옮김).
 *
 * - `api/seller/proposal/controller/SellerProposalController.java` · `SellerProposalSendController.java`
 * - `domain/proposal/service/ProposalForm.java` · `ProposalSnapshotContent.java` · `ProposalSendability.java`
 * - `api/seller/proposal/dto/*` · `api/common/proposal/dto/ProposalSendDetailResponse.java` · `ProposalSendSummaryItem.java`
 *
 * 화면은 이 모양을 직접 쓰지 않고 `utils/serverMap.ts`가 `ProposalContent`(작성 카드 순서 모양)로 바꿔 쓴다.
 * LocalDateTime 값은 UTC(…Z) 문자열 · LocalDate는 KST 날짜(yyyy-MM-dd)다.
 */

export type ServerPeriodType = "DATES" | "DAYS"
export type ServerSampleType = "ADVANCE" | "AFTER_CONFIRM" | "NONE"
export type ServerPostTiming = "OPEN_DAY" | "DAY_BEFORE" | "FREE"
export type ServerTeaserStory = "NONE" | "TWO_DAYS_BEFORE" | "DAY_BEFORE"
export type ServerPriceDisclosure = "ALLOWED" | "LINK_ONLY"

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
  replyDays: number | null
  contactName: string | null
  contactEmail: string | null
  contactPhone: string | null
  contactPhoneVisible: boolean | null
  /** 브랜드 소개를 고쳤을 때만 — null = 손대지 않음 · 빈 문자열 = 지움 */
  brandIntro: string | null
  /** 화면이 읽은 소개 해시(brand.introHash) — brandIntro와 함께 */
  brandIntroBase: string | null
  achievements: string | null
  items: Array<ProposalFormItemDto> | null
  priceNegotiable: boolean | null
  consumerBenefit: string | null
  fixedFeeAmount: number | null
  periodType: ServerPeriodType | null
  periodStartDate: string | null
  periodEndDate: string | null
  periodDays: number | null
  periodNegotiable: boolean | null
  sampleType: ServerSampleType | null
  sampleComposition: string | null
  schedSampleOffsetDays: number | null
  schedDraftDaysBefore: number | null
  schedContractDaysBefore: number | null
  contentFeedCount: number | null
  contentReelsCount: number | null
  contentStoryCount: number | null
  postTiming: ServerPostTiming | null
  teaserStory: ServerTeaserStory | null
  postRetentionDays: number | null
  highlights: string | null
  mustInclude: string | null
  avoidExpressions: string | null
  preReview: boolean | null
  revisionCount: number | null
  priceDisclosure: ServerPriceDisclosure | null
  secondaryUse: boolean | null
  secondaryUseMonths: number | null
  preparedQuantity: number | null
  note: string | null
}

export interface ProposalFormItemDto {
  productId: number | null
  groupBuyPrice: number | null
  /**
   * 옵션별 1개당 리워드(원 · AK-116) — 옵션 없는 상품도 한 줄. 서버 이름이 다르면 여기와 `serverMap.ts`만 바꾼다
   */
  options: Array<{ variantId: number; unitReward: number | null }> | null
  features: Array<string> | null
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
  introHash: string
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
  code: "OK" | "PERIOD_PASSED" | "DEADLINE_AFTER_START" | "ITEMS_INVALID"
  replyDeadlineIfSentToday: string | null
  replyDeadlineDateIfSentToday: string | null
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
}

export interface ProposalRecipientDto {
  sendId: number
  recipient: {
    type: "CREATOR" | "HANDLE" | "APPLICANT"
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
  threadId: number | null
  /** 공용 링크에서 수락하며 남긴 연락처(AK-122) — 이름은 가정 */
  contact?: {
    name: string
    phone: string
    instagramHandle: string | null
  } | null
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
  /** 답을 기다리는 사람 수(AK-120) — 이름은 가정 */
  waitingCount?: number
  publicLink: {
    status: "NONE" | "OPEN" | "CLOSED"
    url: string | null
    applicantCount: number
    closedAt: string | null
    /** 회신 마감 · 마감 여부(AK-124) — 이름은 가정 */
    replyDeadlineAt?: string | null
    expired?: boolean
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

export interface ProposalInviteRequestDto {
  handle: string | null
  message: string | null
  channel: Extract<ProposalSendChannel, "PDF" | "LINK" | "GUIDE_TEXT">
}

export interface ProposalInviteResponseDto {
  code: string
  url: string
  kind: "DEDICATED" | "PUBLIC"
  sendId: number | null
  /** 복사한 날부터 새로 센 회신 마감(AK-124) — 이름은 가정 */
  replyDeadlineAt?: string | null
  guideText: ProposalGuideTextDto | null
  registeredCreator: {
    creatorId: number
    showroomName: string
    relation: "NONE" | "REQUESTED" | "CONNECTED"
  } | null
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

/** 보낸 때 사본(`ProposalSnapshotContent`) — 빈 칸은 응답에서 빠진다 */
export interface ProposalSnapshotDto {
  schemaVersion?: number
  proposalId?: number
  title?: string
  replyDays?: number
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
    unitReward?: number
    features?: Array<string>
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
    fixedFeeAmount?: number
    period?: {
      type?: ServerPeriodType
      start?: string
      end?: string
      days?: number
      negotiable?: boolean
    }
    sample?: { type?: ServerSampleType; composition?: string }
  }
  schedule?: {
    sampleOffsetDays?: number
    draftDaysBefore?: number
    contractDaysBefore?: number
    sampleOffsetCustom?: boolean
    draftCustom?: boolean
    contractCustom?: boolean
  }
  content?: {
    feed?: number
    reels?: number
    story?: number
    postTiming?: ServerPostTiming
    teaserStory?: ServerTeaserStory
    postRetentionDays?: number
    highlights?: string
    mustInclude?: string
    preReview?: boolean
    revisionCount?: number
    avoidExpressions?: string
    priceDisclosure?: ServerPriceDisclosure
    secondaryUse?: boolean
    secondaryUseMonths?: number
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
  statusAt: string | null
  /** 보낸 뒤 마지막으로 수정한 때(AK-121 「12.15 수정」) — 이름은 가정 */
  contentModifiedAt?: string | null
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
  title: string
  sentAt: string
  channel: ProposalSendChannel
  status: ProposalSendStatus
  replyDeadlineAt: string | null
  statusAt: string | null
  contentModifiedAt?: string | null
  productCount: number
  minGroupBuyPrice: number | null
  maxDiscountRate: number | null
  fixedFeeAmount: number | null
  periodText: string | null
  sampleType: ServerSampleType | null
  deliveryFee: number | null
}
