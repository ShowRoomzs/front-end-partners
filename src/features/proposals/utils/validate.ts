import { PROPOSAL_LIMITS } from "@/features/proposals/constants"
import { isRewardOver } from "@/common/utils/unitRewardInput"
import {
  earliestStartDate,
  isPeriodChosen,
  periodLength,
} from "@/features/proposals/utils/period"
import type { ProposalContent, ProposalItem } from "@/features/proposals/types"
import dayjs from "dayjs"

/** 바로가기 · 카드 순서 = 문서 섹션 순서 */
export type ProposalSectionKey =
  | "info"
  | "brand"
  | "intro"
  | "items"
  | "conditions"
  | "schedule"
  | "content"
  | "shipping"
  | "memo"

/** 상품 한 개의 오류 — 리워드는 옵션 줄 index마다 */
export interface ProposalItemErrors {
  price?: string
  rewards?: Record<number, string>
}

export interface ProposalErrors {
  title?: string
  manager?: string
  items?: string
  /** 상품 줄 index → 오류 */
  itemRows: Record<number, ProposalItemErrors>
  fixedFee?: string
  period?: string
  sample?: string
  content?: string
  memo?: string
}

/** 메모에 넣을 수 없는 것 — 전화번호 · 이메일 · 카카오톡 ID · 외부 링크(P2a) */
const CONTACT_PATTERNS = [
  /01[016789][-\s.]?\d{3,4}[-\s.]?\d{4}/,
  /[\w.+-]+@[\w-]+\.[\w.]+/,
  /(카톡|카카오톡|kakao|오픈채팅)/i,
  /(https?:\/\/|www\.)/i,
  /\b[\w-]+\.(com|co\.kr|kr|net|me|io|ly)\b/i,
]

export function hasContactInfo(text: string) {
  return CONTACT_PATTERNS.some(pattern => pattern.test(text))
}

/** 적는 동안 바로 보이는 오류(AK-114) — 공구가는 정가까지, 리워드는 옵션마다 판매가의 90%까지 */
export function itemLimitErrors(item: ProposalItem): ProposalItemErrors {
  const price = item.groupBuyPrice
  const row: ProposalItemErrors = {}
  if (price !== null && price > item.regularPrice)
    row.price = "정가 이하로 적어 주세요"
  item.options.forEach((option, index) => {
    if (isRewardOver(price, option))
      row.rewards = {
        ...row.rewards,
        [index]: "공구가의 90% 이하로 적어 주세요",
      }
  })
  return row
}

/** 저장할 때 검사(P2a) — 빈 칸 · 규칙 위반 */
export function validateProposal(content: ProposalContent): ProposalErrors {
  const errors: ProposalErrors = { itemRows: {} }
  const title = content.title.trim()
  if (title.length === 0) errors.title = "제목을 입력해 주세요"
  else if (title.length < PROPOSAL_LIMITS.titleMin)
    errors.title = "제목은 2자 이상 입력해 주세요"

  if (!content.managerName.trim() || !content.managerEmail.trim())
    errors.manager = "담당자 이름과 이메일을 입력해 주세요"

  if (content.items.length === 0)
    errors.items = "제안할 상품을 1개 이상 골라 주세요"
  content.items.forEach((item, index) => {
    const row = itemLimitErrors(item)
    if (item.groupBuyPrice === null) row.price = "공구가를 입력해 주세요"
    item.options.forEach((option, optionIndex) => {
      if (option.unitReward === null)
        row.rewards = {
          ...row.rewards,
          [optionIndex]: "리워드를 입력해 주세요",
        }
    })
    if (row.price || row.rewards) errors.itemRows[index] = row
  })

  if (content.fixedFee === null)
    errors.fixedFee = "원고료를 입력하거나 「없음」을 골라 주세요"

  if (!isPeriodChosen(content)) {
    errors.period = "공구 기간을 골라 주세요"
  } else {
    const days = periodLength(content)
    if (
      days !== null &&
      (days < PROPOSAL_LIMITS.periodMinDays ||
        days > PROPOSAL_LIMITS.periodMaxDays)
    ) {
      errors.period = "공구 기간은 3~30일로 골라 주세요"
    } else if (
      content.periodType === "DATES" &&
      content.startDate &&
      dayjs(content.startDate).isBefore(earliestStartDate(content), "day")
    ) {
      errors.period = "시작일은 회신 기한 7일 뒤부터 고를 수 있어요"
    }
  }

  if (!content.sampleType) errors.sample = "샘플을 골라 주세요"

  const guide = content.contentGuide
  if (guide.feedCount + guide.reelsCount + guide.storyCount < 1)
    errors.content = "콘텐츠 수량을 1개 이상 입력해 주세요"

  if (content.memo && hasContactInfo(content.memo))
    errors.memo =
      "전화번호 · 이메일 · 카카오톡 ID · 외부 링크는 넣을 수 없어요. 연락처는 제안서 정보의 담당자 칸에 넣어 주세요"

  return errors
}

/** 카드별 오류 수 — 바로가기 「오류 N」 */
export function sectionErrorCounts(
  errors: ProposalErrors
): Partial<Record<ProposalSectionKey, number>> {
  const itemErrors = Object.values(errors.itemRows).reduce(
    (sum, row) =>
      sum + (row.price ? 1 : 0) + Object.keys(row.rewards ?? {}).length,
    0
  )
  const counts: Partial<Record<ProposalSectionKey, number>> = {
    info: (errors.title ? 1 : 0) + (errors.manager ? 1 : 0),
    items: (errors.items ? 1 : 0) + itemErrors,
    conditions:
      (errors.fixedFee ? 1 : 0) +
      (errors.period ? 1 : 0) +
      (errors.sample ? 1 : 0),
    content: errors.content ? 1 : 0,
    memo: errors.memo ? 1 : 0,
  }
  return counts
}

export function totalErrorCount(errors: ProposalErrors) {
  return Object.values(sectionErrorCounts(errors)).reduce<number>(
    (sum, value) => sum + (value ?? 0),
    0
  )
}
