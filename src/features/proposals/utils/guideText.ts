import {
  PROPOSAL_LINK_BASE,
  SAMPLE_LABEL,
} from "@/features/proposals/constants"
import {
  discountRate,
  formatNumber,
  rewardRateRangeLabel,
} from "@/features/proposals/utils/calc"
import {
  koreanDay,
  periodLength,
  replyDueDate,
} from "@/features/proposals/utils/period"
import { proposalProductLabel } from "@/features/proposals/utils/summary"
import type { ProposalContent } from "@/features/proposals/types"
import dayjs from "dayjs"

/** 원고료(고정 지급) — 「30만 원」 */
function manwon(amount: number) {
  if (amount % 10000 === 0) return `${formatNumber(amount / 10000)}만 원`
  return `${formatNumber(amount)}원`
}

/**
 * P3c 안내문(DM · 메신저에 붙이는 글) — 실제 공구 제안 DM 모양(12.16).
 * 받는 사람을 안 넣으면 「안녕하세요.」 · 메시지를 안 쓰면 제안 이유 문단이 빠진다 · 메모는 넣지 않는다 · 이모지 없음.
 */
export function buildGuideText(
  content: ProposalContent,
  options: { recipient?: string | null; message?: string | null; code: string }
): string {
  const recipient = options.recipient?.trim()
  const message = options.message?.trim()
  const lines: Array<string> = []

  lines.push(recipient ? `안녕하세요, ${recipient} 님.` : "안녕하세요.")
  lines.push(`${content.brand.brandName} ${content.managerName}입니다.`)
  if (message) {
    lines.push("")
    lines.push(message)
  }
  lines.push("")
  lines.push("[공구 제안 내용]")
  lines.push(`- 상품: ${proposalProductLabel(content)}`)

  const prices = content.items
    .map(item => item.groupBuyPrice)
    .filter((value): value is number => value !== null)
  const discounts = content.items
    .map(discountRate)
    .filter((value): value is number => value !== null)
  if (prices.length > 0) {
    const maxDiscount = discounts.length ? Math.max(...discounts) : null
    lines.push(
      `- 공구가: ${formatNumber(Math.min(...prices))}원부터${
        maxDiscount ? ` (정가 대비 최대 ${maxDiscount}% 할인)` : ""
      }`
    )
  }
  const rate = rewardRateRangeLabel(content)
  if (rate) {
    lines.push(
      `- 리워드: 판매 금액의 ${rate}${
        content.fixedFee
          ? ` + 원고료(고정 지급) ${manwon(content.fixedFee)}`
          : ""
      }`
    )
  }
  const days = periodLength(content)
  if (content.periodType === "DATES" && content.startDate && content.endDate) {
    const start = dayjs(content.startDate)
    const end = dayjs(content.endDate)
    const endLabel =
      start.month() === end.month()
        ? `${end.date()}일(${koreanDay(end).split("(")[1]}`
        : koreanDay(end)
    lines.push(
      `- 기간: ${koreanDay(start)} ~ ${endLabel}, ${days}일${
        content.periodNegotiable ? " (조율 가능)" : ""
      }`
    )
  } else if (content.periodType === "DAYS" && days) {
    lines.push(`- 기간: ${days}일 · 날짜는 협의해요`)
  }
  if (content.sampleType && content.sampleType !== "NONE") {
    lines.push(
      content.sampleComposition
        ? `- 샘플: ${content.sampleComposition}${
            content.sampleType === "BEFORE"
              ? "를 먼저 보내 드려요"
              : "를 공구 확정 뒤 보내 드려요"
          }`
        : `- 샘플: ${SAMPLE_LABEL[content.sampleType]}`
    )
  }
  lines.push(
    `- 배송: ${content.shipping.feeLabel.startsWith("무료") ? "무료배송" : content.shipping.feeLabel}${content.shipping.dispatchBusinessDays === null ? "" : `, 공구 종료 후 ${content.shipping.dispatchBusinessDays}영업일 이내 발송`}`
  )
  lines.push(
    "판매는 쇼룸 링크로 하시면 되고, 결제 · 주문 · 교환 · 반품 응대는 브랜드에서 맡아요."
  )
  lines.push("")
  lines.push("상품 소개와 자세한 조건은 아래 제안서에서 보실 수 있어요.")
  lines.push(`${PROPOSAL_LINK_BASE}${options.code}`)
  lines.push("")
  const due = replyDueDate(content)
  lines.push(
    `${due.month() + 1}월 ${due.date()}일까지 편하게 회신 주세요. 궁금한 점은 이 메시지로 물어보셔도 돼요.`
  )
  lines.push("감사합니다.")
  lines.push(`${content.brand.brandName} ${content.managerName} 드림`)
  return lines.join("\n")
}
