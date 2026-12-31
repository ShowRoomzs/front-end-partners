import {
  FIXED_FEE_TRIGGER_LABEL,
  SECONDARY_USE_PERIOD_LABEL,
} from "@/features/contracts/constants/labels"
import { POST_COMPLETION_TEXT } from "@/features/contracts/constants/rules"
import type { ContractProductOption } from "@/features/contracts/types"
import {
  findProduct,
  type ContractFormValues,
  type ContractItemValues,
} from "@/features/contracts/utils/contractForm"
import { inclusiveDays } from "@/features/contracts/utils/datetime"
import { formatKRW, formatNumber } from "@/features/contracts/utils/format"
import dayjs from "dayjs"

export interface SummaryRow {
  label: string
  text: string
}

const DATE_TIME = "YYYY.MM.DD HH:mm"

/**
 * 「계약 내용 요약」 카드의 줄(시안 08 B1p). 빈 값은 줄을 만들지 않는다. 처음부터 골라져 있는 값
 * (2차 활용 · 사전 검수 · 샘플)은 다른 내용이 하나라도 있을 때만 붙는다 — 빈 화면은 안내 한 줄이어야 한다.
 */
export function contractSummaryRows(
  values: ContractFormValues,
  products: Array<ContractProductOption>,
  counterpartyName: string | null
): Array<SummaryRow> {
  const rows: Array<SummaryRow> = []
  const push = (label: string, text: string | null | undefined) => {
    if (text) rows.push({ label, text })
  }

  push("계약 상대", counterpartyName)
  push("공구명", values.title.trim())
  push("공구 기간", periodLine(values))
  push(
    "계약 상품",
    values.items
      .flatMap(item => {
        const name = findProduct(products, item.productId)?.productName
        return name ? [itemLine(name, item)] : []
      })
      .join("\n")
  )
  if (values.fixedFeeAmount === 0) {
    push("원고료(고정 지급)", "없음")
  } else if (values.fixedFeeAmount) {
    push(
      "원고료(고정 지급)",
      [
        formatKRW(values.fixedFeeAmount),
        values.fixedFeeTrigger &&
          FIXED_FEE_TRIGGER_LABEL[values.fixedFeeTrigger],
      ]
        .filter(Boolean)
        .join(" · ")
    )
  }
  const formats = [
    ["피드", values.contentFeedCount],
    ["릴스", values.contentReelsCount],
    ["스토리", values.contentStoryCount],
  ]
    .filter(([, count]) => count)
    .map(([label, count]) => `${label} ${count}`)
  if (formats.length > 0) {
    push("콘텐츠", `${formats.join(" · ")} · ${POST_COMPLETION_TEXT} 게시`)
  }

  const note = values.note.trim()
  if (rows.length > 0 || note) {
    push("2차 활용", secondaryUseLine(values))
    push("사전 검수", values.brandPreReview ? "있음" : "없음")
    push(
      "샘플",
      values.sampleProvided
        ? [
            values.sampleComposition.trim() || "제공",
            values.sampleFee === 0
              ? "무료"
              : values.sampleFee &&
                `${values.sampleFee.toLocaleString("ko-KR")}원(배송비 포함)`,
          ]
            .filter(Boolean)
            .join(" · ")
        : "제공 안 함"
    )
  }
  push("비고", note)
  return rows
}

function periodLine(values: ContractFormValues): string | null {
  if (!values.groupBuyStartAt) return null
  const start = dayjs(values.groupBuyStartAt)
  const end = values.groupBuyEndAt ? dayjs(values.groupBuyEndAt) : null
  return end
    ? `${start.format(DATE_TIME)} ~ ${end.format(DATE_TIME)} (${inclusiveDays(start, end)}일)`
    : `${start.format(DATE_TIME)} ~`
}

/** 「수분 크림 60ml · 22,400원 · 리워드 1개당 단품 3,360원, 2개 세트 7,260원 · 최소 단품 200개, 2개 세트 100개」 */
function itemLine(name: string, item: ContractItemValues): string {
  const rewards = item.options.flatMap(option =>
    option.unitReward
      ? [
          `${option.variantName ? `${option.variantName} ` : ""}${formatKRW(option.unitReward)}`,
        ]
      : []
  )
  const quantities = item.options.flatMap(option =>
    option.minQuantity
      ? [
          `${option.variantName ? `${option.variantName} ` : ""}${formatNumber(option.minQuantity)}개`,
        ]
      : []
  )
  return [
    name,
    item.groupBuyPrice !== null && formatKRW(item.groupBuyPrice),
    rewards.length > 0 && `리워드 1개당 ${rewards.join(", ")}`,
    quantities.length > 0 && `최소 ${quantities.join(", ")}`,
  ]
    .filter(Boolean)
    .join(" · ")
}

function secondaryUseLine(values: ContractFormValues): string | null {
  if (!values.secondaryUseAllowed) return "불허"
  const period =
    values.secondaryUsePeriodType === "UNLIMITED"
      ? SECONDARY_USE_PERIOD_LABEL.UNLIMITED
      : values.secondaryUseMonths
        ? `${values.secondaryUseMonths}개월`
        : null
  if (!period) return null
  // 옛 임시저장에 적어 둔 활용 범위 — 계약서에 들어가므로 요약에서 빠지면 안 된다
  const scope = values.secondaryUseScope.trim()
  return ["허용", period, scope && `범위 ${scope}`].filter(Boolean).join(" · ")
}
