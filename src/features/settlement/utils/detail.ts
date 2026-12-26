import type {
  SettlementDetail,
  SettlementEvidenceType,
} from "@/features/settlement/types"
import { formatMonthDay } from "@/features/settlement/utils/format"
import {
  brandPayoutOf,
  creatorPayoutOf,
} from "@/features/settlement/utils/status"
import dayjs from "dayjs"

/** 받침이 있으면 「이」, 없으면 「가」 — 「소소뷰티가」 · 「글로우살롱이」. 한글이 아니면 「이(가)」 */
export function subjectOf(name: string) {
  const last = name.trim().charCodeAt(name.trim().length - 1)
  if (last >= 0xac00 && last <= 0xd7a3) {
    return `${name}${(last - 0xac00) % 28 === 0 ? "가" : "이"}`
  }
  return `${name}이(가)`
}

/** 정산 확인 기간 D-N — 마감일(KST 날짜)까지 남은 날. 당일은 D-day */
export function reviewDday(reviewDueAt: string) {
  const days = dayjs(reviewDueAt)
    .startOf("day")
    .diff(dayjs().startOf("day"), "day")
  return days > 0 ? `D-${days}` : "D-day"
}

/** 조정 협의 D-N — 서버 남은 영업일 */
export function businessDday(days: number | null) {
  if (days == null) return null
  return days > 0 ? `D-${days}` : "D-day"
}

/** 원천징수율 — 서버 라벨 「비사업자 · 원천징수 3.3%(…)」에서 읽는다(화면이 요율을 따로 들지 않는다) */
function withholdingRate(label: string) {
  return /원천징수\s*([\d.]+%)/.exec(label)?.[1] ?? null
}

/**
 * 원천징수 세액 — 서버가 세액을 따로 내리지 않아(원천징수영수증 행의 금액은 지급 총액) 인플루언서 지급 행 보조 줄
 * 「리워드 548,000 − 원천징수 18,084(3.3%)」에서 읽는다. 못 읽으면 null(금액 없이 그린다).
 */
export function withholdingAmountOf(detail: SettlementDetail) {
  const note = creatorPayoutOf(detail)?.note ?? ""
  const matched = /원천징수\s*([\d,]+)/.exec(note)
  return matched ? Number(matched[1].replace(/,/g, "")) : null
}

/** 증빙 유형 이름(세금계산서 / 현금영수증 / 원천징수) */
export const EVIDENCE_TYPE_LABEL: Record<SettlementEvidenceType, string> = {
  WITHHOLDING: "원천징수",
  TAX_INVOICE: "세금계산서",
  CASH_RECEIPT: "현금영수증",
}

/** 지급 정보 「세금 처리」 칸 — 「인플루언서 비사업자 · 원천징수 3.3%」 */
export function taxTreatmentText(detail: SettlementDetail) {
  const tax = detail.influencerTax
  switch (tax.evidenceType) {
    case "WITHHOLDING": {
      const rate = withholdingRate(tax.label)
      return `인플루언서 비사업자 · 원천징수${rate ? ` ${rate}` : ""}`
    }
    case "TAX_INVOICE":
      return "인플루언서 사업자 · 세금계산서"
    case "CASH_RECEIPT":
      return "인플루언서 간이과세(세금계산서 발급 불가) · 지출증빙용 현금영수증"
  }
}

/** 확정 사유 한 줄 — 「확인 기간 중 요청 없음」 · 「조정 합의 반영」 · 「합의 기한이 지나 원래 금액」 */
export function confirmReasonNote(detail: SettlementDetail) {
  switch (detail.dates.confirmReason) {
    case "AUTO":
      return "확인 기간 중 요청 없음"
    case "AGREED":
      return "조정 합의 반영"
    case "EXPIRED":
      return "합의 기한이 지나 원래 금액"
    default:
      return null
  }
}

/** 「06.19–06.24」 — 정산 생성일부터 확정일까지 */
export function reviewRange(detail: SettlementDetail) {
  const { createdAt, confirmedAt } = detail.dates
  return confirmedAt
    ? `${formatMonthDay(createdAt)}–${formatMonthDay(confirmedAt)}`
    : formatMonthDay(createdAt)
}

/** 확인 기간 마감 다음 날(자동 확정일) — 마감은 23:59:59라 1초 더한 날 */
export function autoConfirmDate(reviewDueAt: string) {
  return dayjs(reviewDueAt).add(1, "second").format("YYYY-MM-DD")
}

/**
 * 패널 이력(최신이 위) — 서버가 이력을 따로 내리지 않아 응답의 날짜로 조립한다.
 * 정산 생성 · 조정 요청/제안 · 확정 · 지급 · 지급 실패 · 현금영수증 미제출/제출/반려/확인.
 */
export function historyOf(detail: SettlementDetail) {
  const items: Array<{ label: string; at: string }> = []
  const { dates, adjustment, cashReceipt } = detail
  items.push({ label: "주문 전부 종결 · 정산 생성", at: dates.createdAt })

  adjustment?.proposals.forEach((proposal, index) => {
    const amount = `${proposal.rewardAmount.toLocaleString("ko-KR")}원`
    const who = proposal.mine ? "" : `${detail.influencer.showroomName} `
    items.push({
      label:
        index === 0
          ? `${who}정산 조정 요청 ${amount}`
          : `${proposal.mine ? "내" : detail.influencer.showroomName} 제안 ${amount}`,
      at: proposal.proposedAt,
    })
  })

  if (dates.confirmedAt) {
    const reason = dates.confirmReason === "AUTO" ? " · 요청 없음" : ""
    items.push({
      label: `정산 ${dates.confirmReasonLabel ?? "확정"}${reason}`,
      at: dates.confirmedAt,
    })
  }

  const brand = brandPayoutOf(detail)
  const creator = creatorPayoutOf(detail)
  const cashReceiptFlow = detail.influencerTax.evidenceType === "CASH_RECEIPT"
  if (brand?.status === "FAILED") {
    const failure = detail.payoutFailure
    const failedAt = failure?.failedAt ?? brand.dueDate
    if (failedAt) {
      items.push({
        label: `브랜드 몫 지급 실패${failure ? ` · ${failure.reasonLabel}` : ""}`,
        at: failedAt,
      })
    }
    if (creator?.status === "PAID" && creator.paidAt) {
      items.push({ label: "인플루언서 리워드 지급 완료", at: creator.paidAt })
    }
  } else if (brand?.status === "PAID" && brand.paidAt) {
    items.push({
      label: cashReceiptFlow ? "지급 완료 · 현금영수증 발급 요청" : "지급 완료",
      at: brand.paidAt,
    })
  }

  // D6d — 기한 다음 날(KST 날짜)부터 미제출(서버 `submitOverdue`). 이력 줄은 서버가 내리지 않아 기한으로 만든다(65 설계 3-3)
  if (
    cashReceipt?.status === "PENDING_INPUT" &&
    cashReceipt.submitOverdue &&
    cashReceipt.submitDueDate
  ) {
    items.push({
      label: "현금영수증 미제출 · 기한 지남",
      at: dayjs(cashReceipt.submitDueDate).add(1, "day").format("YYYY-MM-DD"),
    })
  }
  if (cashReceipt?.submittedAt) {
    items.push({ label: "현금영수증 파일 제출", at: cashReceipt.submittedAt })
  }
  if (cashReceipt?.rejectedAt) {
    items.push({ label: "현금영수증 반려", at: cashReceipt.rejectedAt })
  }
  if (cashReceipt?.status === "VERIFIED" && cashReceipt.confirmedAt) {
    items.push({
      label:
        cashReceipt.confirmedBy === "AUTO"
          ? "현금영수증 자동 확인"
          : "현금영수증 확인",
      at: cashReceipt.confirmedAt,
    })
  }

  return items
    .map((item, index) => ({ ...item, index }))
    .sort((a, b) => {
      const diff = dayjs(b.at).valueOf() - dayjs(a.at).valueOf()
      return diff !== 0 ? diff : b.index - a.index
    })
    .map(item => ({ label: item.label, at: formatMonthDay(item.at) }))
}
