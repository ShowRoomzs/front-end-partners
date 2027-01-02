import { PROPOSAL_LIMITS } from "@/features/proposals/constants"
import type {
  ProposalBrandDto,
  ProposalContactDto,
  ProposalDetailDto,
  ProposalFormDto,
  ProposalFormOptionDto,
  ProposalFormSourcesDto,
  ProposalListResponseDto,
  ProposalProductDto,
  ProposalRecipientDto,
  ProposalSendabilityDto,
  ProposalSendStatus,
  ProposalShippingDto,
  ProposalSnapshotDto,
  ServerSampleType,
} from "@/features/proposals/serverTypes"
import type {
  ProposalBrand,
  ProposalContact,
  ProposalContent,
  ProposalDetail,
  ProposalFormSources,
  ProposalItem,
  ProposalItemOption,
  ProposalListItem,
  ProposalProductOption,
  ProposalRecipient,
  ProposalRecipientStatus,
  ProposalReplyDays,
  ProposalSampleType,
  ProposalSendability,
  ProposalShipping,
} from "@/features/proposals/types"
import { emptyProposalItem } from "@/features/proposals/utils/editor"
import { savedReward } from "@/common/utils/unitRewardInput"

/*
  서버 모양(serverTypes.ts) ↔ 화면 모양(types.ts). enum 이름이 다른 곳:
  샘플 ADVANCE ↔ BEFORE · 회신 기한 UNTIL_LINK_CLOSED ↔ UNTIL_CLOSED · 보낸 건 상태 PENDING ↔ WAITING.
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
export const sampleTypeToView = (value: ServerSampleType | null | undefined) =>
  value ? SAMPLE_TO_VIEW[value] : null

/** 보낸 건 상태 — 예전 전용 링크의 「링크 열림 · 가입 신청함」은 기다리는 중으로 본다(AK-86) */
export const sendStatusToView = (
  status: ProposalSendStatus
): ProposalRecipientStatus =>
  status === "PENDING" || status === "LINK_OPENED" || status === "APPLIED"
    ? "WAITING"
    : status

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

/** 배송(4) — 배송비 한 줄은 서버 PDF와 같은 문장으로 만든다 */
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

/** 공식 채널 주소 — 앞의 https:// 는 떼고 보인다(서버 PDF와 같게) */
const channelLabel = (url: string | null | undefined) =>
  url?.replace(/^https?:\/\//, "").replace(/\/$/, "") || null

/** 공식 채널 링크 — 웹 주소(http · https)일 때만. 그 밖의 값은 링크 없이 글자로 보인다 */
export function channelHref(url: string | null | undefined) {
  const value = url?.trim()
  if (!value || /\s/.test(value)) return null
  try {
    const { protocol, hostname, href } = new URL(
      /^[a-z][a-z\d+.-]*:/i.test(value) ? value : `https://${value}`
    )
    const isWeb = protocol === "http:" || protocol === "https:"
    return isWeb && hostname.includes(".") ? href : null
  } catch {
    return null
  }
}

export function brandFromDto(dto: ProposalBrandDto): ProposalBrand {
  return {
    brandName: dto.name,
    imageUrl: dto.logoUrl,
    siteUrl: channelLabel(dto.siteUrl),
    siteHref: channelHref(dto.siteUrl),
    description: dto.intro ?? "",
  }
}

/** 옵션 행 — 옵션 없는 상품은 이름 없는 한 줄. 공구가 칸이 대표 옵션의 값이라 대표를 맨 앞에 둔다 */
function optionsOfProduct(
  dto: ProposalProductDto,
  /** 저장한 리워드 — 없는 옵션은 아직 안 적은 것이다 */
  rewards: Array<ProposalFormOptionDto> = []
): Array<ProposalItemOption> {
  const rewardOf = new Map(rewards.map(row => [row.variantId, row.unitReward]))
  return (dto.options ?? [])
    .map(option => ({
      variantId: option.variantId,
      optionName: option.variantName ?? "",
      extraPrice: option.regularPrice - dto.regularPrice,
      representative: option.isRepresentative,
      ...savedReward(rewardOf.get(option.variantId)),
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

const asReplyDays = (
  value: number | null | undefined,
  untilClosed: boolean | null | undefined
): ProposalReplyDays =>
  untilClosed ? "UNTIL_CLOSED" : value === 7 || value === 30 ? value : 14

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
  },
  /** 새 제안서의 처음 값 — 이때만 소개를 프로필에서 가져온다(AK-79) */
  isDraft = false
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
        introduction: item.introduction ?? "",
        options: product ? optionsOfProduct(product, item.options ?? []) : [],
      },
    ]
  })

  return {
    title: form.title ?? "",
    replyDays: asReplyDays(
      form.replyDays,
      form.replyDeadlineType === "UNTIL_LINK_CLOSED"
    ),
    managerName: form.contactName ?? "",
    managerEmail: form.contactEmail ?? "",
    managerPhone: textOrNull(form.contactPhone),
    showManagerPhone:
      form.contactPhoneVisible === true &&
      textOrNull(form.contactPhone) !== null,
    brand: {
      ...brandFromDto(context.brand),
      description:
        form.brandIntro ??
        (isDraft
          ? (context.brand.intro ?? "").slice(
              0,
              PROPOSAL_LIMITS.brandDescription
            )
          : ""),
    },
    achievement: textOrNull(form.achievements),
    // 새 제안서는 빈 줄 하나로 시작한다(AK-73)
    items: items.length > 0 ? items : [emptyProposalItem()],
    negotiable: form.priceNegotiable === true,
    consumerBenefit: textOrNull(form.consumerBenefit),
    // 저장된 제안서의 null은 「없음」이다 — 새 제안서만 빈 칸으로 시작한다
    fixedFee: isDraft ? form.fixedFeeAmount : (form.fixedFeeAmount ?? 0),
    periodText: form.periodText ?? "",
    periodNegotiable: form.periodNegotiable === true,
    sampleType: sampleTypeToView(form.sampleType),
    sampleComposition: textOrNull(form.sampleComposition),
    sampleFee: form.sampleFeeType === "PAID" ? form.sampleFee : 0,
    saleMethod: form.saleMethod ?? "SHOWROOM",
    shipping: shippingFromDto(context.shipping),
    preparedQuantity: form.preparedQuantity,
    memo: textOrNull(form.note),
  }
}

/** 화면 내용 → 서버 폼(만들기 · 고치기) */
export function contentToForm(
  content: ProposalContent,
  version: number | null
): ProposalFormDto {
  const isUntilClosed = content.replyDays === "UNTIL_CLOSED"
  const hasSample = content.sampleType !== null && content.sampleType !== "NONE"
  return {
    version,
    title: content.title.trim(),
    replyDeadlineType: isUntilClosed ? "UNTIL_LINK_CLOSED" : "DAYS",
    replyDays: isUntilClosed ? null : (content.replyDays as number),
    contactName: content.managerName.trim(),
    contactEmail: content.managerEmail.trim(),
    contactPhone: textOrNull(content.managerPhone?.trim()),
    contactPhoneVisible: content.showManagerPhone,
    brandIntro: content.brand.description.trim(),
    achievements: textOrNull(content.achievement?.trim()),
    items: content.items.map(item => ({
      productId: item.productId,
      groupBuyPrice: item.groupBuyPrice,
      options: item.options.flatMap(option =>
        option.variantId === null
          ? []
          : [{ variantId: option.variantId, unitReward: option.unitReward }]
      ),
      introduction: textOrNull(item.introduction.trim()),
    })),
    priceNegotiable: content.negotiable,
    consumerBenefit: textOrNull(content.consumerBenefit?.trim()),
    fixedFeeAmount: content.fixedFee,
    periodText: content.periodText.trim(),
    periodNegotiable: content.periodNegotiable,
    sampleType: content.sampleType
      ? SAMPLE_TO_SERVER[content.sampleType]
      : null,
    sampleComposition: hasSample
      ? textOrNull(content.sampleComposition?.trim())
      : null,
    sampleFeeType: !hasSample
      ? null
      : content.sampleFee === 0
        ? "FREE"
        : "PAID",
    sampleFee: hasSample && content.sampleFee !== 0 ? content.sampleFee : null,
    saleMethod: content.saleMethod,
    preparedQuantity: content.preparedQuantity,
    note: textOrNull(content.memo?.trim()),
  }
}

/**
 * 받는 사람에게 보이는 값이 같은가 — 제목 · 회신 기한 · 보이지 않는 전화번호만 바꿨으면 같다.
 * 서버도 이때는 보낸 제안서를 바꾸지 않는다(`ProposalRevisionService`).
 */
export function isSameForRecipients(a: ProposalContent, b: ProposalContent) {
  const visible = (content: ProposalContent) => {
    const form = contentToForm(content, null)
    return JSON.stringify({
      ...form,
      title: null,
      replyDeadlineType: null,
      replyDays: null,
      contactPhone: form.contactPhoneVisible ? form.contactPhone : null,
    })
  }
  return visible(a) === visible(b)
}

export function sendabilityFromDto(
  dto: ProposalSendabilityDto | null | undefined
): ProposalSendability {
  return {
    code: dto?.code ?? "OK",
    invalidItems: dto?.invalidItems ?? [],
  }
}

/** 숫자만 온 번호 — 「010-1234-5678」 */
const phoneLabel = (phone: string) =>
  phone.replace(/^(\d{3})(\d{4})(\d{4})$/, "$1-$2-$3")

export function recipientFromDto(dto: ProposalRecipientDto): ProposalRecipient {
  const { recipient } = dto
  return {
    key:
      dto.contactId !== null
        ? `contact-${dto.contactId}`
        : `send-${dto.sendId}`,
    contactId: dto.contactId,
    creatorId: recipient.creatorId,
    showroomName: recipient.type === "HANDLE" ? null : recipient.name,
    instagramHandle:
      (dto.contact?.instagramId ?? recipient.handle)?.replace(/^@+/, "") ??
      null,
    phone: dto.contact ? phoneLabel(dto.contact.phone) : null,
    profileImageUrl: recipient.profileImageUrl,
    method: dto.channel,
    sentAt: dto.sentAt,
    status: sendStatusToView(dto.status),
    decidedAt: sendStatusToView(dto.status) === "WAITING" ? null : dto.statusAt,
    threadId: dto.threadId,
    withdrawn: recipient.withdrawn,
  }
}

export function contactFromDto(dto: ProposalContactDto): ProposalContact {
  return {
    name: dto.name,
    phone: phoneLabel(dto.phone),
    instagramHandle: dto.instagramId,
    acceptedAt: dto.acceptedAt,
    purgeAt: dto.purgeAt,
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
    updatedAt: item.modifiedAt,
  }
}

export function detailFromDto(dto: ProposalDetailDto): ProposalDetail {
  return {
    proposalId: dto.proposalId,
    version: dto.version,
    content: formToContent(dto.form, dto),
    createdAt: dto.createdAt,
    updatedAt: dto.modifiedAt,
    recipients: dto.recentRecipients.map(recipientFromDto),
    recipientCount: dto.recipientCount,
    stats: {
      accepted: dto.stats.acceptCount,
      rejected: dto.stats.rejectCount,
    },
    waitingCount: dto.waitingCount ?? 0,
    hasOpenPublicLink: dto.hasOpenPublicLink === true,
    sendability: sendabilityFromDto(dto.sendability),
    publicLink:
      dto.publicLink.status === "NONE"
        ? null
        : {
            open: dto.publicLink.status === "OPEN",
            openedCount: dto.publicLink.openedCount,
            appliedCount: dto.publicLink.appliedCount,
            declinedCount: dto.publicLink.declinedCount,
            closingCount: dto.publicLink.waitingUntilClosedCount,
            closedAt: dto.publicLink.closedAt,
            replyDeadlineAt: dto.publicLink.replyDeadlineAt,
            expired: dto.publicLink.deadlinePassed === true,
          },
  }
}

export function sourcesFromDto(
  dto: ProposalFormSourcesDto
): ProposalFormSources {
  return {
    products: dto.products.map(productFromDto),
    draft: formToContent(dto.draft, dto, true),
    liveCount: dto.liveCount,
    limit: dto.limit,
    externalLinkAvailable: dto.externalLinkAvailable === true,
  }
}

/** 보낸 때 사본 → 화면 내용(문서 · 패널 요약용 · 읽기만) */
export function snapshotToContent(
  snapshot: ProposalSnapshotDto
): ProposalContent {
  const conditions = snapshot.conditions ?? {}
  const period = conditions.period ?? {}
  const items: Array<ProposalItem> = (snapshot.items ?? []).map(item => {
    const regularPrice = item.regularPrice ?? 0
    const options = item.options ?? []
    return {
      productId: item.productId ?? 0,
      productName: item.name ?? "",
      imageUrl: item.thumbnailUrl ?? null,
      regularPrice,
      groupBuyPrice: item.groupBuyPrice ?? null,
      introduction: item.introduction ?? "",
      // 1개당 금액은 사본에 적힌 그대로 — 옵션 줄이 없으면 상품의 가장 낮은 금액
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
                ...savedReward(item.unitRewardMin),
              },
            ],
    }
  })
  return {
    title: snapshot.name ?? "",
    replyDays: asReplyDays(snapshot.replyDays, snapshot.replyUntilClosed),
    managerName: snapshot.contact?.name ?? "",
    managerEmail: snapshot.contact?.email ?? "",
    managerPhone: snapshot.contact?.phone ?? null,
    // 사본은 「보여 주기」를 켠 때만 전화번호를 싣는다
    showManagerPhone: Boolean(snapshot.contact?.phone),
    brand: {
      brandName: snapshot.brand?.name ?? "",
      imageUrl: snapshot.brand?.logoUrl ?? null,
      siteUrl: channelLabel(snapshot.brand?.siteUrl),
      siteHref: channelHref(snapshot.brand?.siteUrl),
      description: snapshot.brand?.intro ?? "",
    },
    achievement: snapshot.brand?.achievements ?? null,
    items,
    negotiable: snapshot.priceNegotiable === true,
    consumerBenefit: snapshot.consumerBenefit ?? null,
    fixedFee: conditions.fixedFeeAmount ?? null,
    periodText: period.text ?? "",
    periodNegotiable: period.negotiable === true,
    sampleType: sampleTypeToView(conditions.sample?.type),
    sampleComposition: conditions.sample?.composition ?? null,
    sampleFee: conditions.sample?.fee ?? 0,
    saleMethod: snapshot.saleMethod ?? "SHOWROOM",
    shipping: shippingFromDto(snapshot.shipping),
    preparedQuantity: snapshot.shipping?.preparedQuantity ?? null,
    memo: snapshot.note ?? null,
  }
}
