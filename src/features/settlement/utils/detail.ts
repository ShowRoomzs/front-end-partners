export { subjectOf } from "@/common/utils/korean"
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

/** 원천징수율 — 서버 라벨 「비사업자 · 원천징수 2.2%(…)」에서 읽는다(화면이 요율을 따로 들지 않는다) */
function withholdingRate(label: string) {
  return /원천징수\s*([\d.]+%)/.exec(label)?.[1] ?? null
}

/** 원천징수율 안쪽 세율 — 라벨 「… 2.2%(소득세 2% · 지방소득세 0.2%)」에서 읽는다 */
function withholdingRates(label: string) {
  const income = /소득세\s*([\d.]+)%/.exec(
    label.replace(/지방소득세/g, "지방세")
  )
  const local = /지방소득세\s*([\d.]+)%/.exec(label)
  return income && local
    ? { income: Number(income[1]), local: Number(local[1]) }
    : null
}

/** 지급 경로 「원천세로 낼 돈」 보조 줄 — 「소득세 2% + 지방소득세 0.2%」. 세율을 못 읽으면 세금 처리 문장 */
export function withholdingRateText(detail: SettlementDetail) {
  const rates = withholdingRates(detail.influencerTax.label)
  return rates
    ? `소득세 ${rates.income}% + 지방소득세 ${rates.local}%`
    : taxTreatmentText(detail)
}

/**
 * 원천징수 금액 한 줄 — 「11,946원 · 소득세 10,860 + 지방소득세 1,086」. 세금별 금액은 원천징수영수증 행에 있다.
 * 옛 서버는 없어 같은 규칙(리워드 × 세율, 원 미만 버림)으로 나누고, 더한 값이 서버 합계와 다르면 합계만 적는다.
 */
export function withholdingTextOf(detail: SettlementDetail) {
  const total = detail.breakdown.withholdingAmount
  if (!total) return null
  const won = (value: number) => value.toLocaleString("ko-KR")
  const split = (income: number, local: number) =>
    `${won(total)}원 · 소득세 ${won(income)} + 지방소득세 ${won(local)}`
  const receipt = detail.taxDocuments?.find(
    document => document.type === "WITHHOLDING_RECEIPT"
  )
  if (receipt?.incomeTaxAmount != null && receipt.localIncomeTaxAmount != null)
    return split(receipt.incomeTaxAmount, receipt.localIncomeTaxAmount)
  const rates = withholdingRates(detail.influencerTax.label)
  if (rates) {
    const reward = detail.breakdown.rewardAmount
    // 세율은 소수 한 자리라 1000을 곱해 정수로 계산한다
    const part = (rate: number) =>
      Math.floor((reward * Math.round(rate * 10)) / 1000)
    const income = part(rates.income)
    const local = part(rates.local)
    if (income + local === total) return split(income, local)
  }
  return `${won(total)}원`
}

/** 증빙 유형 이름(세금계산서 / 현금영수증 / 원천징수) */
export const EVIDENCE_TYPE_LABEL: Record<SettlementEvidenceType, string> = {
  WITHHOLDING: "원천징수",
  TAX_INVOICE: "세금계산서",
  CASH_RECEIPT: "현금영수증",
}

/** 지급 정보 「세금 처리」 칸 — 「인플루언서 비사업자 · 원천징수 2.2%」 */
export function taxTreatmentText(detail: SettlementDetail) {
  const tax = detail.influencerTax
  switch (tax.evidenceType) {
    case "WITHHOLDING": {
      const rate = withholdingRate(tax.label)
      return `인플루언서 비사업자 · 원천징수${rate ? ` ${rate}` : ""}`
    }
    case "TAX_INVOICE":
      return "인플루언서 사업자(일반과세) · 세금계산서"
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
export function historyOf(
  detail: SettlementDetail,
  /** 내 계정이 정지된 시각 — 지급이 멈춘 정산에만 한 줄 남긴다(시안 15 S5) */
  suspendedAt: string | null = null
) {
  const items: Array<{ label: string; at: string }> = []
  const { dates, adjustment, cashReceipt } = detail
  items.push({ label: "모든 주문 완료 · 정산 생성", at: dates.createdAt })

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

  if (detail.payoutHold?.sanction && suspendedAt) {
    items.push({ label: "지급 멈춤 · 이용 정지", at: suspendedAt })
  }

  const creatorInvoice = detail.taxDocuments?.find(
    document => document.type === "CREATOR_TAX_INVOICE"
  )
  if (creatorInvoice?.status === "ISSUED" && creatorInvoice.issuedDate) {
    items.push({
      label: "인플루언서 세금계산서 확인",
      at: creatorInvoice.issuedDate,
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

  detail.taxDocuments?.forEach(document => {
    if (document.type === "BRAND_TAX_INVOICE_CREDIT" && document.issuedDate) {
      items.push({ label: "수정세금계산서 발행", at: document.issuedDate })
    }
  })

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
