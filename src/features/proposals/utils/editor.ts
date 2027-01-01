import type { ProposalSectionKey } from "@/features/proposals/utils/validate"
import type {
  ProposalItem,
  ProposalProductOption,
} from "@/features/proposals/types"

/** 카드 앵커 — 바로가기 · 「제안서 수정하러 가기」 */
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

/** 리워드율 입력 정리 — 「12.5」처럼 소수 첫째 자리까지만 */
export const cleanRateInput = (raw: string) =>
  /^\d{0,2}(?:\.\d?)?/.exec(raw.replace(/[^\d.]/g, ""))?.[0] ?? ""

/** 아직 상품을 고르지 않은 줄 */
export const emptyProposalItem = (): ProposalItem => ({
  productId: null,
  productName: "",
  imageUrl: null,
  regularPrice: 0,
  groupBuyPrice: null,
  rewardRate: null,
  introduction: "",
  options: [],
})

/** 진열 상품을 제안 상품 한 줄로 — 공구가 · 리워드 · 소개는 비운다(다른 상품으로 바꿔도 같다) */
export function toProposalItem(product: ProposalProductOption): ProposalItem {
  return {
    productId: product.productId,
    productName: product.productName,
    imageUrl: product.imageUrl,
    regularPrice: product.regularPrice,
    groupBuyPrice: null,
    rewardRate: null,
    introduction: "",
    options: product.options.map(option => ({ ...option })),
  }
}

/** 링크 코드 자리 값 — 저장하기 전 안내문. 실제 코드는 보낼 때 서버가 만든다 */
export const PREVIEW_LINK_CODE = "XXXXX"
