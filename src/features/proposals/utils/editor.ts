import { INPUT_CLASS } from "@/features/contracts/components/shared/styles"
import { cn } from "@/lib/utils"
import type { ProposalSectionKey } from "@/features/proposals/utils/validate"
import type {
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

/** 링크 코드 자리 값 — 미리보기 문서의 QR · 주소 칸. 실제 코드는 보낼 때 서버가 만든다 */
export const PREVIEW_LINK_CODE = "XXXXX"
