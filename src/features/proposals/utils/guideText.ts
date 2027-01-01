import { PROPOSAL_LINK_BASE } from "@/features/proposals/constants"
import {
  discountRate,
  formatNumber,
  formatWon,
  manwon,
  rangeLabel,
} from "@/features/proposals/utils/calc"
import { replyDueDate } from "@/features/proposals/utils/period"
import { proposalProductLabel } from "@/features/proposals/utils/summary"
import type { ProposalContent } from "@/features/proposals/types"

/** 받침이 있으면 「을」 — 숫자는 읽는 소리로(1 · 3 · 6 · 7 · 8 · 0) */
function withObjectParticle(text: string) {
  const last =
    text
      .trim()
      .replace(/[)\]」』"']+$/, "")
      .at(-1) ?? ""
  const code = last.charCodeAt(0) - 0xac00
  const hasFinal =
    code >= 0 && code <= 11171 ? code % 28 !== 0 : /[013678]/.test(last)
  return `${text}${hasFinal ? "을" : "를"}`
}

function sampleLine(content: ProposalContent) {
  if (!content.sampleType || content.sampleType === "NONE") return null
  const what = withObjectParticle(content.sampleComposition?.trim() || "샘플")
  const when = content.sampleType === "BEFORE" ? "제안 수락 후" : "계약 후"
  return content.sampleFee
    ? `- 샘플: ${what} ${when} 보내 드려요 (샘플 비용 ${formatWon(content.sampleFee)}, 배송비 포함)`
    : `- 샘플: ${what} ${when} 무료로 보내 드려요`
}

/**
 * P3a 안내문(DM · 문자 · 카톡에 붙이는 글) — 누구에게나 같은 글이다(AK-87). 저장한 제안서는 서버가 만든 같은 글을 쓰고,
 * 이 함수는 저장하기 전 미리보기에 쓴다. 문장은 서버 `ProposalGuideTextRenderer`와 같다.
 */
export function buildGuideText(
  content: ProposalContent,
  options: { code: string }
): string {
  const items = content.items.filter(item => item.productId !== null)
  const prices = items
    .map(item => item.groupBuyPrice)
    .filter((value): value is number => value !== null)
  const discounts = items
    .map(discountRate)
    .filter((value): value is number => value !== null)
  const maxDiscount = discounts.length ? Math.max(...discounts) : 0
  const rates = items
    .map(item => item.rewardRate)
    .filter((value): value is number => value !== null)
  const rateRange = rangeLabel(rates, String)?.replace(" ~ ", "~")
  const rewards = [
    rateRange ? `판매 금액의 ${rateRange}%` : null,
    content.fixedFee ? `고정 지급비 ${manwon(content.fixedFee)}` : null,
  ].filter(Boolean)
  const { shipping } = content
  const due = replyDueDate(content)

  return [
    "안녕하세요.",
    `${content.brand.brandName} MD ${content.managerName}입니다.`,
    "",
    "[공구 제안 내용]",
    `- 상품: ${proposalProductLabel(content)}`,
    prices.length > 0
      ? `- 공구가: ${formatWon(Math.min(...prices))}${items.length > 1 ? "부터" : ""}${
          maxDiscount > 0
            ? ` (정가 대비 ${items.length > 1 ? "최대 " : ""}${maxDiscount}% 할인)`
            : ""
        }`
      : null,
    rewards.length > 0 ? `- 리워드: ${rewards.join(" + ")}` : null,
    `- 희망 공구 기간: ${content.periodText.trim() || "아직 적지 않았어요"}${
      content.periodNegotiable ? ", 조율 가능" : ""
    }`,
    sampleLine(content),
    `- 배송: ${shipping.feeLabel.startsWith("무료") ? "무료배송" : `배송비 ${shipping.feeLabel.split(/ [(·]/)[0]}`}${
      shipping.dispatchBusinessDays === null
        ? ""
        : `, 공구 종료 후 ${formatNumber(shipping.dispatchBusinessDays)}영업일 이내 발송`
    }`,
    "",
    `판매는 ${
      content.saleMethod === "SHOWROOM"
        ? "쇼룸에서"
        : "저희 자사몰이나 스마트스토어의 공구 전용 링크로"
    } 하시면 돼요.`,
    "",
    "상품 소개와 자세한 조건은 아래 제안서에서 보실 수 있어요.",
    `${PROPOSAL_LINK_BASE}${options.code}`,
    "",
    `${due ? `${due.month() + 1}월 ${due.date()}일` : "마감 전"}까지 편하게 회신 주세요. 궁금한 점은 이 메시지로 물어보셔도 돼요.`,
    "감사합니다.",
  ]
    .filter((line): line is string => line !== null)
    .join("\n")
}
