import { INPUT_CLASS } from "@/features/contracts/components/shared/styles"
import { cn } from "@/lib/utils"
import type { ProposalSectionKey } from "@/features/proposals/utils/validate"
import type {
  ProposalContent,
  ProposalFormSources,
  ProposalItem,
  ProposalProductOption,
} from "@/features/proposals/types"

/** 카드 앵커 — 바로가기 · 「채우러 가기」 · 「제안서 고치러 가기」 */
export const sectionAnchorId = (key: ProposalSectionKey) =>
  `proposal-section-${key}`

export function scrollToSection(key: ProposalSectionKey) {
  document
    .getElementById(sectionAnchorId(key))
    ?.scrollIntoView({ behavior: "smooth", block: "start" })
}

/** 숫자만 받는 입력값 정리 — 빈 칸이면 null */
export function toNumberOrNull(raw: string, maxDigits = 10): number | null {
  const digits = raw.replace(/\D/g, "").slice(0, maxDigits)
  return digits === "" ? null : Number(digits)
}

/** 소수 한 자리까지(리워드율) */
export function toRateOrNull(raw: string): number | null {
  const cleaned = raw.replace(/[^\d.]/g, "")
  if (cleaned === "") return null
  const value = Number(cleaned)
  return Number.isFinite(value) ? Math.round(value * 10) / 10 : null
}

export const NARROW_INPUT = cn(INPUT_CLASS, "w-16 text-right tabular-nums")

/** 진열 상품을 제안 상품 한 줄로 */
export function toProposalItem(product: ProposalProductOption): ProposalItem {
  return {
    productId: product.productId,
    productName: product.productName,
    imageUrl: product.imageUrl,
    regularPrice: product.regularPrice,
    groupBuyPrice: null,
    rewardRate: null,
    highlights: [],
    options: product.options.map(option => ({ ...option })),
  }
}

/** 기본 공구가 — 정가의 80%를 10원 단위로 내림 */
const defaultGroupBuyPrice = (regularPrice: number) =>
  Math.floor((regularPrice * 0.8) / 10) * 10

/**
 * 새 제안서 초안(P1a [첫 제안서 만들기] · [새 제안서]) — 브랜드 정보와 진열 상위 3개 상품으로 채운다.
 * 공구 기간은 미리 골라 두지 않는다(12.15 대표) — 고르기 전에는 [저장] [보내기]가 꺼진다.
 */
export function makeDraft(sources: ProposalFormSources): ProposalContent {
  const items = sources.products.slice(0, 3).map(product => ({
    ...toProposalItem(product),
    groupBuyPrice: defaultGroupBuyPrice(product.regularPrice),
    rewardRate: 15,
  }))
  return {
    title: items[0] ? `${items[0].productName} 공구 제안` : "",
    replyDays: 14,
    managerName: sources.managerName,
    managerEmail: sources.managerEmail,
    managerPhone: sources.managerPhone,
    showManagerPhone: false,
    brand: { ...sources.brand },
    achievement: null,
    items,
    negotiable: true,
    consumerBenefit: null,
    fixedFee: null,
    periodType: null,
    startDate: null,
    endDate: null,
    periodDays: null,
    periodNegotiable: true,
    sampleType: "BEFORE",
    sampleComposition: null,
    schedule: {
      sampleDays: null,
      draftDaysBeforeOpen: null,
      contractDaysBeforeOpen: null,
    },
    contentGuide: {
      feedCount: 0,
      reelsCount: 1,
      storyCount: 1,
      postTiming: "OPEN_DAY",
      teaserTiming: null,
      retentionDays: 30,
      emphasis: null,
      mustInclude: null,
      preReview: false,
      revisionCount: null,
      avoidExpressions: null,
      pricePublic: "ALLOWED",
      secondaryUse: false,
      secondaryUseMonths: null,
    },
    shipping: { ...sources.shipping },
    preparedQuantity: null,
    memo: null,
  }
}

/** 링크 코드 — 초대 API가 없어 제안서 번호로 만든 자리 값(서버가 만들면 바꾼다) */
export const previewLinkCode = (proposalId: number | null) =>
  proposalId === null ? "XXXXX" : `P${String(proposalId).padStart(4, "0")}`
