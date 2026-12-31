import { PROPOSAL_LIMITS } from "@/features/proposals/constants"
import { isRewardOver } from "@/common/utils/unitRewardInput"
import type { ProposalContent, ProposalItem } from "@/features/proposals/types"

/** 바로가기 · 카드 순서 = 문서 섹션 순서 */
export type ProposalSectionKey =
  | "info"
  | "brand"
  | "items"
  | "conditions"
  | "shipping"
  | "memo"

/** 상품 한 개의 오류 — 리워드는 옵션 줄 index마다 */
export interface ProposalItemErrors {
  product?: string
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
  sampleFee?: string
  memo?: string
}

/** 비고에 넣을 수 없는 것 — 전화번호 · 이메일 · 카카오톡 ID · 외부 링크(P2a) */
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

/** 샘플 비용 — 무료(0)이거나 1원 이상 적었다 */
export const isSampleFeeFilled = (content: ProposalContent) =>
  content.sampleFee !== null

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
    if (item.productId === null) {
      errors.itemRows[index] = { product: "상품을 선택해 주세요" }
      return
    }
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

  if (!content.periodText.trim()) errors.period = "희망 공구 기간을 적어 주세요"

  if (!content.sampleType) errors.sample = "샘플 제공을 골라 주세요"
  else if (content.sampleType !== "NONE" && !isSampleFeeFilled(content))
    errors.sampleFee = "샘플 비용을 적어 주세요"

  if (content.memo && hasContactInfo(content.memo))
    errors.memo =
      "전화번호 · 이메일 · 카카오톡 ID · 외부 링크는 넣을 수 없어요. 연락처는 제안서 정보의 담당자 칸에 넣어 주세요"

  return errors
}

/** 카드별로 남은 필수 칸 수(P2) — 상품 카드는 하나라도 비면 1 */
export function missingCount(
  key: ProposalSectionKey,
  content: ProposalContent
): number {
  switch (key) {
    case "info":
      return (
        (content.title.trim().length >= PROPOSAL_LIMITS.titleMin ? 0 : 1) +
        (content.managerName.trim() && content.managerEmail.trim() ? 0 : 1)
      )
    case "items":
      return content.items.length === 0 ||
        content.items.some(
          item =>
            item.productId === null ||
            item.groupBuyPrice === null ||
            item.options.some(option => option.unitReward === null)
        )
        ? 1
        : 0
    case "conditions":
      return (
        (content.fixedFee === null ? 1 : 0) +
        (content.periodText.trim() ? 0 : 1) +
        (content.sampleType ? 0 : 1) +
        (content.sampleType &&
        content.sampleType !== "NONE" &&
        !isSampleFeeFilled(content)
          ? 1
          : 0)
      )
    default:
      return 0
  }
}

/** 남은 필수 칸 전체 */
export const missingTotal = (content: ProposalContent) =>
  (["info", "items", "conditions"] as const).reduce(
    (sum, key) => sum + missingCount(key, content),
    0
  )

/** 카드별 오류 수 — 바로가기 「오류 N」 */
export function sectionErrorCounts(
  errors: ProposalErrors
): Partial<Record<ProposalSectionKey, number>> {
  const itemErrors = Object.values(errors.itemRows).reduce(
    (sum, row) =>
      sum +
      (row.product ? 1 : 0) +
      (row.price ? 1 : 0) +
      Object.keys(row.rewards ?? {}).length,
    0
  )
  const counts: Partial<Record<ProposalSectionKey, number>> = {
    info: (errors.title ? 1 : 0) + (errors.manager ? 1 : 0),
    items: (errors.items ? 1 : 0) + itemErrors,
    conditions:
      (errors.fixedFee ? 1 : 0) +
      (errors.period ? 1 : 0) +
      (errors.sample ? 1 : 0) +
      (errors.sampleFee ? 1 : 0),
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
