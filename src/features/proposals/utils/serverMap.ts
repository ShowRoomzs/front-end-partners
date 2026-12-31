import { savedReward } from "@/common/utils/unitRewardInput"
import type {
  ProposalBrandDto,
  ProposalDetailDto,
  ProposalFormDto,
  ProposalFormItemDto,
  ProposalFormSourcesDto,
  ProposalListResponseDto,
  ProposalProductDto,
  ProposalRecipientDto,
  ProposalSendabilityDto,
  ProposalSendStatus,
  ProposalShippingDto,
  ProposalSnapshotDto,
  ServerPostTiming,
  ServerSampleType,
  ServerTeaserStory,
} from "@/features/proposals/serverTypes"
import type {
  ProposalBrand,
  ProposalContent,
  ProposalDetail,
  ProposalFormSources,
  ProposalItem,
  ProposalItemOption,
  ProposalListItem,
  ProposalPostTiming,
  ProposalProductOption,
  ProposalRecipient,
  ProposalRecipientStatus,
  ProposalReplyDays,
  ProposalSampleType,
  ProposalSendability,
  ProposalShipping,
  ProposalTeaserTiming,
} from "@/features/proposals/types"

/*
  서버 모양(serverTypes.ts) ↔ 화면 모양(types.ts). enum 이름이 다른 곳:
  샘플 ADVANCE ↔ BEFORE · 게시 시점 DAY_BEFORE ↔ DAY_BEFORE_OPEN · FREE ↔ ANYTIME · 예고 스토리 NONE ↔ null ·
  보낸 건 상태 PENDING ↔ WAITING.
*/

const SAMPLE_TO_VIEW: Record<ServerSampleType, ProposalSampleType> = {
  ADVANCE: "BEFORE",
  AFTER_CONFIRM: "AFTER_CONFIRM",
  NONE: "NONE",
}
const SAMPLE_TO_SERVER: Record<ProposalSampleType, ServerSampleType> = {
  BEFORE: "ADVANCE",
  AFTER_CONFIRM: "AFTER_CONFIRM",
  NONE: "NONE",
}
const POST_TIMING_TO_VIEW: Record<ServerPostTiming, ProposalPostTiming> = {
  OPEN_DAY: "OPEN_DAY",
  DAY_BEFORE: "DAY_BEFORE_OPEN",
  FREE: "ANYTIME",
}
const POST_TIMING_TO_SERVER: Record<ProposalPostTiming, ServerPostTiming> = {
  OPEN_DAY: "OPEN_DAY",
  DAY_BEFORE_OPEN: "DAY_BEFORE",
  ANYTIME: "FREE",
}

export const sampleTypeToView = (value: ServerSampleType | null | undefined) =>
  value ? SAMPLE_TO_VIEW[value] : null

const teaserToView = (
  value: ServerTeaserStory | null | undefined
): ProposalTeaserTiming | null => (value && value !== "NONE" ? value : null)

/** 보낸 건 상태 — PENDING(서버) = WAITING(화면) */
export const sendStatusToView = (
  status: ProposalSendStatus
): ProposalRecipientStatus => (status === "PENDING" ? "WAITING" : status)

const won = (value: number) => value.toLocaleString("ko-KR")

/** 제주 · 도서산간 추가 — 서버 PDF 문장(`ProposalPdfTemplate.surcharge`)과 같게 */
function surchargeLabel(jeju: number | null, remote: number | null) {
  const j = jeju !== null && jeju > 0
  const r = remote !== null && remote > 0
  if (j && r && jeju === remote) return `제주 · 도서산간 ${won(jeju)}원 추가`
  if (j && r) return `제주 ${won(jeju)}원 · 도서산간 ${won(remote)}원 추가`
  if (j) return `제주 ${won(jeju)}원 추가`
  if (r) return `도서산간 ${won(remote!)}원 추가`
  return null
}

/** 배송(7) — 배송비 한 줄은 서버 PDF와 같은 문장으로 만든다 */
export function shippingFromDto(
  dto: Partial<ProposalShippingDto> | null | undefined
): ProposalShipping {
  const fee = dto?.deliveryFee ?? null
  let feeLabel = "—"
  if (fee !== null) {
    feeLabel = fee <= 0 ? "무료" : `${won(fee)}원`
    const threshold = dto?.freeShippingThreshold ?? null
    if (fee > 0 && threshold !== null && threshold > 0) {
      feeLabel += ` (${won(threshold)}원 이상 무료)`
    }
    const extra = surchargeLabel(
      dto?.jejuSurcharge ?? null,
      dto?.remoteAreaSurcharge ?? null
    )
    if (extra) feeLabel += ` · ${extra}`
  }
  return { feeLabel, dispatchBusinessDays: dto?.shippingLeadDays ?? null }
}

export function brandFromDto(dto: ProposalBrandDto): ProposalBrand {
  return {
    brandName: dto.name,
    imageUrl: dto.logoUrl,
    siteUrl: dto.siteUrl,
    description: dto.intro ?? "",
  }
}

/** 옵션 행 — 옵션 없는 상품은 이름 없는 한 줄. 공구가 칸이 대표 옵션의 값이라 대표를 맨 앞에 둔다 */
function optionsOfProduct(
  dto: ProposalProductDto,
  saved: ProposalFormItemDto["options"] = null
): Array<ProposalItemOption> {
  return (dto.options ?? [])
    .map(option => ({
      variantId: option.variantId,
      optionName: option.variantName ?? "",
      extraPrice: option.regularPrice - dto.regularPrice,
      representative: option.isRepresentative,
      ...savedReward(
        saved?.find(row => row.variantId === option.variantId)?.unitReward
      ),
    }))
    .sort((a, b) => Number(b.representative) - Number(a.representative))
}

export function productFromDto(dto: ProposalProductDto): ProposalProductOption {
  return {
    productId: dto.productId,
    productName: dto.productName,
    imageUrl: dto.thumbnailUrl,
    regularPrice: dto.regularPrice,
    options: optionsOfProduct(dto),
  }
}

const textOrNull = (value: string | null | undefined) =>
  value && value.trim() !== "" ? value : null

const asReplyDays = (value: number | null | undefined): ProposalReplyDays =>
  value === 7 || value === 30 ? value : 14

const asRetention = (value: number | null | undefined) =>
  value === 30 || value === 60 || value === 90 ? value : null

const asRevision = (value: number | null | undefined) =>
  value === 1 || value === 2 ? value : null

/**
 * 서버 폼 → 화면 내용. 상품 이름 · 사진 · 정가 · 옵션은 폼에 없어 상품 목록(상세의 `products` ·
 * 작성 재료의 진열 상품)에서 찾는다.
 */
export function formToContent(
  form: ProposalFormDto,
  context: {
    products: Array<ProposalProductDto>
    brand: ProposalBrandDto
    shipping: ProposalShippingDto
  }
): ProposalContent {
  const items: Array<ProposalItem> = (form.items ?? []).flatMap(item => {
    if (item.productId === null) return []
    const product = context.products.find(
      candidate => candidate.productId === item.productId
    )
    return [
      {
        productId: item.productId,
        productName: product?.productName ?? "",
        imageUrl: product?.thumbnailUrl ?? null,
        regularPrice: product?.regularPrice ?? 0,
        groupBuyPrice: item.groupBuyPrice,
        highlights: item.features ?? [],
        options: product ? optionsOfProduct(product, item.options) : [],
      },
    ]
  })

  return {
    title: form.title ?? "",
    replyDays: asReplyDays(form.replyDays),
    managerName: form.contactName ?? "",
    managerEmail: form.contactEmail ?? "",
    managerPhone: textOrNull(form.contactPhone),
    showManagerPhone: form.contactPhoneVisible === true,
    brand: brandFromDto(context.brand),
    achievement: textOrNull(form.achievements),
    items,
    negotiable: form.priceNegotiable === true,
    consumerBenefit: textOrNull(form.consumerBenefit),
    fixedFee: form.fixedFeeAmount,
    periodType: form.periodType,
    startDate: form.periodStartDate,
    endDate: form.periodEndDate,
    periodDays: form.periodDays,
    periodNegotiable: form.periodNegotiable === true,
    sampleType: sampleTypeToView(form.sampleType),
    sampleComposition: textOrNull(form.sampleComposition),
    schedule: {
      sampleDays: form.schedSampleOffsetDays,
      draftDaysBeforeOpen: form.schedDraftDaysBefore,
      contractDaysBeforeOpen: form.schedContractDaysBefore,
    },
    contentGuide: {
      feedCount: form.contentFeedCount ?? 0,
      reelsCount: form.contentReelsCount ?? 0,
      storyCount: form.contentStoryCount ?? 0,
      postTiming: form.postTiming
        ? POST_TIMING_TO_VIEW[form.postTiming]
        : "OPEN_DAY",
      teaserTiming: teaserToView(form.teaserStory),
      retentionDays: asRetention(form.postRetentionDays),
      emphasis: textOrNull(form.highlights),
      mustInclude: textOrNull(form.mustInclude),
      preReview: form.preReview === true,
      revisionCount: asRevision(form.revisionCount),
      avoidExpressions: textOrNull(form.avoidExpressions),
      pricePublic: form.priceDisclosure ?? "ALLOWED",
      secondaryUse: form.secondaryUse === true,
      secondaryUseMonths: form.secondaryUseMonths,
    },
    shipping: shippingFromDto(context.shipping),
    preparedQuantity: form.preparedQuantity,
    memo: textOrNull(form.note),
  }
}

/**
 * 화면 내용 → 서버 폼(만들기 · 고치기).
 * 브랜드 소개는 **고쳤을 때만** `brandIntro` + 읽은 때의 해시를 보낸다(그 사이 프로필이 바뀌었으면 409).
 */
export function contentToForm(
  content: ProposalContent,
  options: {
    version: number | null
    /** 읽은 때의 소개 · 해시 */
    originalIntro: string
    introHash: string
  }
): ProposalFormDto {
  const guide = content.contentGuide
  const introChanged = content.brand.description !== options.originalIntro
  const isDates = content.periodType === "DATES"
  const isDays = content.periodType === "DAYS"
  return {
    version: options.version,
    title: content.title.trim(),
    replyDays: content.replyDays,
    contactName: content.managerName.trim(),
    contactEmail: content.managerEmail.trim(),
    contactPhone: textOrNull(content.managerPhone?.trim()),
    contactPhoneVisible: content.showManagerPhone,
    brandIntro: introChanged ? content.brand.description : null,
    brandIntroBase: introChanged ? options.introHash : null,
    achievements: textOrNull(content.achievement?.trim()),
    items: content.items.map(item => {
      const features = item.highlights.map(line => line.trim()).filter(Boolean)
      return {
        productId: item.productId,
        groupBuyPrice: item.groupBuyPrice,
        options: item.options.flatMap(option =>
          option.variantId === null
            ? []
            : [{ variantId: option.variantId, unitReward: option.unitReward }]
        ),
        features: features.length > 0 ? features : null,
      }
    }),
    priceNegotiable: content.negotiable,
    consumerBenefit: textOrNull(content.consumerBenefit?.trim()),
    fixedFeeAmount: content.fixedFee,
    periodType: content.periodType,
    periodStartDate: isDates ? content.startDate : null,
    periodEndDate: isDates ? content.endDate : null,
    periodDays: isDays ? content.periodDays : null,
    periodNegotiable: content.periodNegotiable,
    sampleType: content.sampleType
      ? SAMPLE_TO_SERVER[content.sampleType]
      : null,
    sampleComposition:
      content.sampleType === "NONE"
        ? null
        : textOrNull(content.sampleComposition?.trim()),
    schedSampleOffsetDays: content.schedule.sampleDays,
    schedDraftDaysBefore: content.schedule.draftDaysBeforeOpen,
    schedContractDaysBefore: content.schedule.contractDaysBeforeOpen,
    contentFeedCount: guide.feedCount,
    contentReelsCount: guide.reelsCount,
    contentStoryCount: guide.storyCount,
    postTiming: POST_TIMING_TO_SERVER[guide.postTiming],
    teaserStory: guide.teaserTiming ?? "NONE",
    postRetentionDays: guide.retentionDays,
    highlights: textOrNull(guide.emphasis?.trim()),
    mustInclude: textOrNull(guide.mustInclude?.trim()),
    avoidExpressions: textOrNull(guide.avoidExpressions?.trim()),
    preReview: guide.preReview,
    revisionCount: guide.preReview ? guide.revisionCount : null,
    priceDisclosure: guide.pricePublic,
    secondaryUse: guide.secondaryUse,
    secondaryUseMonths: guide.secondaryUse ? guide.secondaryUseMonths : null,
    preparedQuantity: content.preparedQuantity,
    note: textOrNull(content.memo?.trim()),
  }
}

export function sendabilityFromDto(
  dto: ProposalSendabilityDto | null | undefined
): ProposalSendability {
  return {
    code: dto?.code ?? "OK",
    replyDeadlineDate: dto?.replyDeadlineDateIfSentToday ?? null,
    invalidItems: dto?.invalidItems ?? [],
  }
}

export function recipientFromDto(dto: ProposalRecipientDto): ProposalRecipient {
  const { recipient } = dto
  return {
    recipientId: dto.sendId,
    creatorId: recipient.creatorId,
    // 미가입(@아이디)은 이름 대신 아이디로 보인다
    showroomName: recipient.type === "HANDLE" ? null : recipient.name,
    instagramHandle: recipient.handle?.replace(/^@+/, "") ?? null,
    profileImageUrl: recipient.profileImageUrl,
    registered: !recipient.unregistered,
    method: dto.channel,
    sentAt: dto.sentAt,
    status: sendStatusToView(dto.status),
    decidedAt: dto.status === "PENDING" ? null : dto.statusAt,
    threadId: dto.threadId,
    withdrawn: recipient.withdrawn,
    contact: dto.contact ?? null,
  }
}

export function listItemFromDto(
  item: ProposalListResponseDto["items"][number]
): ProposalListItem {
  return {
    proposalId: item.proposalId,
    title: item.title,
    productCount: item.productCount,
    productThumbnails: item.thumbnails ?? [],
    acceptedCount: item.acceptCount,
    rejectedCount: item.rejectCount,
    periodExpired: item.sendability.code !== "OK",
    updatedAt: item.modifiedAt,
  }
}

export function detailFromDto(dto: ProposalDetailDto): ProposalDetail {
  return {
    proposalId: dto.proposalId,
    version: dto.version,
    content: formToContent(dto.form, dto),
    brandIntroHash: dto.brand.introHash,
    createdAt: dto.createdAt,
    updatedAt: dto.modifiedAt,
    recipients: dto.recentRecipients.map(recipientFromDto),
    recipientCount: dto.recipientCount,
    stats: {
      accepted: dto.stats.acceptCount,
      rejected: dto.stats.rejectCount,
    },
    waitingCount: dto.waitingCount ?? 0,
    sendability: sendabilityFromDto(dto.sendability),
    publicLink:
      dto.publicLink.status === "NONE"
        ? null
        : {
            open: dto.publicLink.status === "OPEN",
            appliedCount: dto.publicLink.applicantCount,
            closedAt: dto.publicLink.closedAt,
            replyDeadlineAt: dto.publicLink.replyDeadlineAt ?? null,
            expired: dto.publicLink.expired === true,
          },
  }
}

export function sourcesFromDto(
  dto: ProposalFormSourcesDto
): ProposalFormSources {
  return {
    brand: brandFromDto(dto.brand),
    brandIntroHash: dto.brand.introHash,
    managerName: dto.contactDefaults.name,
    managerEmail: dto.contactDefaults.email,
    managerPhone: dto.contactDefaults.phone,
    shipping: shippingFromDto(dto.shipping),
    products: dto.products.map(productFromDto),
    draft: formToContent(dto.draft, dto),
    liveCount: dto.liveCount,
    limit: dto.limit,
  }
}

/** 보낸 때 사본 → 화면 내용(문서 · 패널 요약용 · 읽기만) */
export function snapshotToContent(
  snapshot: ProposalSnapshotDto
): ProposalContent {
  const conditions = snapshot.conditions ?? {}
  const period = conditions.period ?? {}
  const schedule = snapshot.schedule ?? {}
  const guide = snapshot.content ?? {}
  const items: Array<ProposalItem> = (snapshot.items ?? []).map(item => {
    const regularPrice = item.regularPrice ?? 0
    const options = item.options ?? []
    return {
      productId: item.productId ?? 0,
      productName: item.name ?? "",
      imageUrl: item.thumbnailUrl ?? null,
      regularPrice,
      groupBuyPrice: item.groupBuyPrice ?? null,
      highlights: item.features ?? [],
      // 예전에 보낸 사본에도 옵션마다 1개당 금액이 있다 — 옵션 줄이 없으면 상품 금액 하나
      options:
        options.length > 0
          ? options.map(option => ({
              variantId: option.variantId ?? null,
              optionName: option.name ?? "",
              extraPrice:
                option.optionPrice ??
                (option.regularPrice ?? regularPrice) - regularPrice,
              representative: option.representative === true,
              ...savedReward(option.unitReward),
            }))
          : [
              {
                variantId: null,
                optionName: "",
                extraPrice: 0,
                representative: true,
                ...savedReward(item.unitReward),
              },
            ],
    }
  })
  return {
    title: snapshot.title ?? "",
    replyDays: asReplyDays(snapshot.replyDays),
    managerName: snapshot.contact?.name ?? "",
    managerEmail: snapshot.contact?.email ?? "",
    managerPhone: snapshot.contact?.phone ?? null,
    // 사본은 「보여 주기」를 켠 때만 전화번호를 싣는다
    showManagerPhone: Boolean(snapshot.contact?.phone),
    brand: {
      brandName: snapshot.brand?.name ?? "",
      imageUrl: snapshot.brand?.logoUrl ?? null,
      siteUrl: snapshot.brand?.siteUrl ?? null,
      description: snapshot.brand?.intro ?? "",
    },
    achievement: snapshot.brand?.achievements ?? null,
    items,
    negotiable: snapshot.priceNegotiable === true,
    consumerBenefit: snapshot.consumerBenefit ?? null,
    fixedFee: conditions.fixedFeeAmount ?? null,
    periodType: period.type ?? null,
    startDate: period.start ?? null,
    endDate: period.end ?? null,
    periodDays: period.days ?? null,
    periodNegotiable: period.negotiable === true,
    sampleType: sampleTypeToView(conditions.sample?.type),
    sampleComposition: conditions.sample?.composition ?? null,
    schedule: {
      sampleDays: schedule.sampleOffsetCustom
        ? (schedule.sampleOffsetDays ?? null)
        : null,
      draftDaysBeforeOpen: schedule.draftCustom
        ? (schedule.draftDaysBefore ?? null)
        : null,
      contractDaysBeforeOpen: schedule.contractCustom
        ? (schedule.contractDaysBefore ?? null)
        : null,
    },
    contentGuide: {
      feedCount: guide.feed ?? 0,
      reelsCount: guide.reels ?? 0,
      storyCount: guide.story ?? 0,
      postTiming: guide.postTiming
        ? POST_TIMING_TO_VIEW[guide.postTiming]
        : "OPEN_DAY",
      teaserTiming: teaserToView(guide.teaserStory),
      retentionDays: asRetention(guide.postRetentionDays),
      emphasis: guide.highlights ?? null,
      mustInclude: guide.mustInclude ?? null,
      preReview: guide.preReview === true,
      revisionCount: asRevision(guide.revisionCount),
      avoidExpressions: guide.avoidExpressions ?? null,
      pricePublic: guide.priceDisclosure ?? "ALLOWED",
      secondaryUse: guide.secondaryUse === true,
      secondaryUseMonths: guide.secondaryUseMonths ?? null,
    },
    shipping: shippingFromDto(snapshot.shipping),
    preparedQuantity: snapshot.shipping?.preparedQuantity ?? null,
    memo: snapshot.note ?? null,
  }
}
