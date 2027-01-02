import Btn from "@/features/contracts/components/shared/Btn"
import {
  DocButton,
  DueBadge,
  PanelActions,
  PanelAmount,
  PanelCard,
  PanelDoc,
  PanelFile,
  PanelFine,
  PanelGroupTitle,
  PanelHistory,
  PanelStatus,
  PanelSteps,
  type PanelStepState,
} from "@/common/components/DetailLayout/DetailLayout"
import { useGetCompanyInfo } from "@/features/settlement/hooks/useSettlementQueries"
import { TAX_INVOICE_SUPPLIER_FALLBACK } from "@/features/settlement/constants/params"
import type {
  SettlementCashReceipt,
  SettlementDetail,
  SettlementTaxDocument,
} from "@/features/settlement/types"
import { subjectOf } from "@/common/utils/korean"
import {
  autoConfirmDate,
  businessDday,
  confirmReasonNote,
  historyOf,
  reviewDday,
  reviewRange,
  withholdingTextOf,
} from "@/features/settlement/utils/detail"
import { useAccountSuspension } from "@/features/suspension"
import {
  formatMinusWon,
  formatMonthDay,
  formatMonthDayTime,
  formatPlusWon,
  formatWon,
} from "@/features/settlement/utils/format"
import {
  brandPayoutOf,
  creatorPayoutOf,
  taxDepositOf,
  type SettlementView,
} from "@/features/settlement/utils/status"
import type { ReactNode } from "react"

/*
  정산 상세 오른쪽 고정 패널(ui-partner-13 rev.16) — 상태 문장(D-N) → (제출 파일) → 핵심 금액 → 단계 점 → 버튼 → 안내,
  그 아래 증빙 카드(문서별 [다운로드]) · 이력 카드. **행동 버튼은 여기에만** 둔다.
*/

export interface SettlementPanelActions {
  onRequestAdjustment: () => void
  onOpenThread: () => void
  onGoPerformance: () => void
  onGoAccount: () => void
  onConfirmCashReceipt: () => void
  onRejectCashReceipt: () => void
  onOpenCashReceipt: () => void
  onDownloadCashReceipt: () => void
  onDownloadDocument: (document: SettlementTaxDocument) => void
  isConfirming: boolean
  openingCashReceipt: boolean
  downloadingKey: string | null
}

type Step = { label: ReactNode; meta?: ReactNode; state: PanelStepState }

/** 현금영수증 미제출(D6d · 시안 `.wn`) 경고색 글자 */
const WARNING_TEXT = "font-semibold text-sz-warning-text"

interface StatusBlock {
  due?: ReactNode
  title: ReactNode
  sub?: ReactNode
  file?: ReactNode
  amountLabel: ReactNode
  amount: ReactNode
  amountRows: Array<
    { label: ReactNode; value: ReactNode; divided?: boolean } | null | false
  >
  steps: Array<Step>
  actions: ReactNode
  fine?: ReactNode
}

/** 패널 금액 아래 줄 — 확정 거래액 · 수수료 · 리워드 · 배송비 합계 · 차감 반영 */
function moneyRows(detail: SettlementDetail) {
  const b = detail.breakdown
  const shipping =
    b.consumerDeliveryFee +
    b.reshipFee.amount +
    (b.returnDeductionFee?.amount ?? 0) +
    (b.freightAdjustment?.amount ?? 0)
  return [
    { label: "확정 거래액", value: formatWon(b.confirmedSalesAmount) },
    {
      label: "수수료",
      value: formatMinusWon(b.pgFee.amount + b.platformFee.amount),
    },
    {
      label:
        detail.influencerTax.evidenceType === "TAX_INVOICE"
          ? "리워드 · 부가세 포함"
          : "리워드",
      value: formatMinusWon(b.rewardAmount + b.rewardVat.amount),
    },
    shipping !== 0 && {
      label: "배송비 합계",
      value: shipping > 0 ? formatPlusWon(shipping) : formatMinusWon(-shipping),
    },
    b.brandClawbackAmount > 0 && {
      label: "차감 반영",
      value: formatMinusWon(b.brandClawbackAmount),
    },
  ]
}

/** 원천세가 정산금과 함께 들어올 때만 붙는 두 줄 — 「원천세로 낼 돈」 · 「입금 금액」 */
function depositRows(detail: SettlementDetail) {
  const tax = taxDepositOf(detail)
  if (tax === 0) return []
  return [
    { label: "원천세로 낼 돈", value: formatPlusWon(tax), divided: true },
    {
      label: "입금 금액",
      value: formatWon(detail.breakdown.brandPayoutAmount + tax),
    },
  ]
}

/** 현금영수증 흐름의 단계 — 정산 확인 → 지급 완료 → 현금영수증 제출 → 브랜드 확인(12.11 지급 후 제출) */
function cashReceiptSteps(
  detail: SettlementDetail,
  receipt: SettlementCashReceipt | null
): Array<Step> {
  const paidAt = detail.dates.paidAt
  const submitted = !!receipt?.submittedAt && receipt.status !== "PENDING_INPUT"
  const dueDate = receipt?.submitDueDate ?? null
  const overdue = !submitted && receipt?.submitOverdue === true
  const confirm: Step = (() => {
    switch (receipt?.status) {
      case "SUBMITTED":
        return {
          label: "브랜드 확인",
          meta: `${formatMonthDay(receipt.autoConfirmAt)}까지 · 지나면 자동`,
          state: "current",
        }
      case "REJECTED":
        return { label: "브랜드 확인", meta: "재제출 대기", state: "current" }
      case "VERIFIED":
        return {
          label: "브랜드 확인",
          meta: `${formatMonthDay(receipt.confirmedAt)}${receipt.confirmedBy === "AUTO" ? " · 자동" : ""}`,
          state: "current",
        }
      default:
        return { label: "브랜드 확인", meta: "—", state: "todo" }
    }
  })()
  return [
    {
      label: "정산 확인",
      meta: `${formatMonthDay(detail.dates.confirmedAt)} 확정`,
      state: "done",
    },
    {
      label: "지급 완료",
      meta: paidAt ? formatMonthDay(paidAt) : "—",
      state: paidAt ? "done" : "current",
    },
    overdue
      ? {
          // D6d — 시안 `li.w`(점 · 글자 모두 경고색)
          label: "현금영수증 제출",
          meta: "미제출",
          state: "warning",
        }
      : {
          label: "현금영수증 제출",
          meta: submitted
            ? formatMonthDay(receipt?.submittedAt ?? null)
            : dueDate
              ? `${formatMonthDay(dueDate)}까지`
              : "—",
          state: submitted ? "done" : paidAt ? "current" : "todo",
        },
    confirm,
  ]
}

function statusBlock(
  detail: SettlementDetail,
  view: SettlementView,
  actions: SettlementPanelActions
): StatusBlock {
  const { dates, breakdown: b } = detail
  const name = detail.influencer.showroomName
  const rows = moneyRows(detail)
  const performanceButton = (
    <Btn variant="secondary" onClick={actions.onGoPerformance}>
      성과 관리에서 보기
    </Btn>
  )
  const threadRecordButton = detail.adjustment &&
    detail.adjustment.status !== "OPEN" && (
      <Btn variant="secondary" onClick={actions.onOpenThread}>
        이슈 기록 보기
      </Btn>
    )

  switch (view) {
    case "REVIEWING":
      return {
        due: <DueBadge tone="info">{reviewDday(dates.reviewDueAt)}</DueBadge>,
        title: "금액을 확인해 주세요",
        sub: `${formatMonthDayTime(dates.reviewDueAt)}까지 조정을 요청할 수 있어요 · 요청이 없으면 다음 날 자동 확정돼요`,
        amountLabel: "내 수취액 · 확정 후 지급",
        amount: formatWon(b.brandPayoutAmount),
        amountRows: rows,
        steps: [
          {
            label: "정산 확인",
            meta: `${formatMonthDay(dates.reviewDueAt)}까지`,
            state: "current",
          },
          {
            label: "지급 예정",
            meta: `${formatMonthDay(autoConfirmDate(dates.reviewDueAt))} 확정`,
            state: "todo",
          },
          { label: "지급 완료", meta: "—", state: "todo" },
        ],
        actions: (
          <Btn
            variant="secondary"
            disabled={!detail.actions.canRequestAdjustment}
            onClick={actions.onRequestAdjustment}
          >
            정산 조정 요청
          </Btn>
        ),
        fine: "확인 기간 중 환불이 생기면 다시 계산되고 확인 기간이 새로 시작돼요",
      }

    case "ADJUSTING": {
      const adjustment = detail.adjustment
      const dday = businessDday(adjustment?.remainingBusinessDays ?? null)
      const title = (() => {
        switch (adjustment?.turn) {
          case "MY_TURN":
            return `${name} 제안에 답해 주세요`
          case "THEIR_TURN":
            return `${name}의 답을 기다리고 있어요`
          default:
            return adjustment?.turnLabel ?? "조정을 협의하고 있어요"
        }
      })()
      return {
        due: dday ? <DueBadge>{dday}</DueBadge> : undefined,
        title,
        sub: adjustment
          ? `합의 전까지 지급이 보류돼요 · ${formatMonthDay(adjustment.deadlineAt)}까지 합의가 없으면 원래 금액으로 확정돼요`
          : "합의 전까지 지급이 보류돼요",
        amountLabel: "내 수취액 · 원래 금액 기준",
        amount: formatWon(b.brandPayoutAmount),
        amountRows: [
          adjustment?.myLatestAmount != null && {
            label: "내 요청",
            value: formatWon(adjustment.myLatestAmount),
          },
          adjustment?.counterpartLatestAmount != null && {
            label: `${name} 제안`,
            value: formatWon(adjustment.counterpartLatestAmount),
          },
        ],
        steps: [
          {
            label: "정산 확인",
            meta: adjustment ? formatMonthDay(adjustment.openedAt) : "—",
            state: "done",
          },
          {
            label: "조정 협의",
            meta: adjustment
              ? `${formatMonthDay(adjustment.deadlineAt)}까지`
              : undefined,
            state: "current",
          },
          { label: "지급 예정", meta: "—", state: "todo" },
          { label: "지급 완료", meta: "—", state: "todo" },
        ],
        actions: (
          <Btn variant="primary" onClick={actions.onOpenThread}>
            이슈 열기
          </Btn>
        ),
      }
    }

    case "SCHEDULED": {
      const hold = detail.payoutHold
      const reason = confirmReasonNote(detail)
      return {
        title: hold
          ? hold.sanction
            ? "지급이 멈춰 있어요"
            : hold.label
          : `${formatMonthDay(dates.payoutDueDate)}에 들어와요`,
        sub: hold
          ? hold.sanction
            ? `정지가 풀린 다음 영업일에 ${formatWon(b.brandPayoutAmount)}이 들어와요`
            : hold.scheduleLabel
          : dates.confirmReason === "AUTO"
            ? `확인 기간 중 조정 요청이 없어 ${formatMonthDay(dates.confirmedAt)}에 자동 확정됐어요`
            : `${formatMonthDay(dates.confirmedAt)}에 확정됐어요${reason ? ` · ${reason}` : ""}`,
        amountLabel: b.clawbacks.length > 0 ? "이번 지급액" : "내 수취액",
        amount: formatWon(b.brandPayoutAmount),
        amountRows: [...rows, ...depositRows(detail)],
        steps: [
          { label: "정산 확인", meta: reviewRange(detail), state: "done" },
          {
            label: "지급 예정",
            meta: hold
              ? hold.sanction
                ? "정지 해제 뒤"
                : "보류"
              : formatMonthDay(dates.payoutDueDate),
            state: "current",
          },
          { label: "지급 완료", meta: "—", state: "todo" },
        ],
        actions: (
          <>
            {hold?.sanction && (
              <Btn variant="primary" onClick={actions.onGoAccount}>
                정산 정보 수정
              </Btn>
            )}
            {performanceButton}
            {threadRecordButton}
          </>
        ),
      }
    }

    case "FAILED": {
      // D7 — 서버 `payoutFailure`(브랜드 몫이 실패일 때만 · Y-14)
      const brand = brandPayoutOf(detail)
      const failure = detail.payoutFailure
      const failedAt = failure?.failedAt ?? brand?.dueDate ?? null
      return {
        title: "지급하지 못했어요",
        sub: `${failedAt ? `${formatMonthDay(failedAt)} ` : ""}입금이 은행에서 돌아왔어요 · 운영팀이 다시 보내요`,
        amountLabel: "보내지 못한 금액",
        amount: formatWon(
          failure?.amount ?? brand?.amount ?? b.brandPayoutAmount
        ),
        amountRows: [
          taxDepositOf(detail) > 0 && {
            label: "원천세로 낼 돈 포함",
            value: formatWon(taxDepositOf(detail)),
          },
          !!failure && { label: "사유", value: failure.reasonLabel },
        ],
        steps: [
          { label: "정산 확인", meta: reviewRange(detail), state: "done" },
          {
            label: "지급 예정",
            meta: formatMonthDay(brand?.dueDate ?? dates.payoutDueDate),
            state: "done",
          },
          { label: "지급 실패", meta: "재지급 예정", state: "failed" },
          { label: "지급 완료", meta: "—", state: "todo" },
        ],
        actions: (
          <Btn variant="primary" onClick={actions.onGoAccount}>
            정산 계좌 확인
          </Btn>
        ),
        fine: "계좌가 바뀌었으면 기본정보 관리 › 정산 계좌에서 변경을 요청해 주세요 · 다시 보내면 알림으로 알려드려요",
      }
    }

    case "PAID": {
      const receipt = detail.cashReceipt
      const cashFlow = detail.influencerTax.evidenceType === "CASH_RECEIPT"
      const paidDay = formatMonthDay(dates.paidAt)
      // 패널만 「조정 요청 없음」으로 풀어 적는다(지급 정보 카드는 「요청 없음」)
      const reason =
        dates.confirmReason === "AUTO"
          ? "확인 기간 중 조정 요청 없음"
          : confirmReasonNote(detail)
      const base: StatusBlock = {
        title: "지급이 완료됐어요",
        sub: [
          // 전부 취소돼 보낼 돈이 없으면 서버가 지급일 없이 끝낸다
          dates.paidAt
            ? `${paidDay}에 입금됐어요`
            : b.brandPayoutAmount <= 0 && "지급할 금액이 없는 정산이에요",
          reason,
        ]
          .filter(Boolean)
          .join(" · "),
        amountLabel: b.clawbacks.length > 0 ? "이번 지급액" : "내 수취액",
        amount: formatWon(b.brandPayoutAmount),
        amountRows: [...rows, ...depositRows(detail)],
        steps: [
          { label: "정산 확인", meta: reviewRange(detail), state: "done" },
          {
            label: "지급 예정",
            meta: `${formatMonthDay(dates.confirmedAt)} 확정`,
            state: "done",
          },
          { label: "지급 완료", meta: paidDay, state: "current" },
        ],
        actions: (
          <>
            {performanceButton}
            {threadRecordButton}
          </>
        ),
      }
      if (!cashFlow) return base

      const steps = cashReceiptSteps(detail, receipt)
      switch (receipt?.status) {
        case "SUBMITTED":
          return {
            ...base,
            title: "현금영수증을 확인해 주세요",
            sub: `지급은 ${paidDay}에 완료됐어요 · ${formatMonthDay(receipt.autoConfirmAt)}까지 확인이 없으면 자동으로 확인돼요`,
            file: (
              <PanelFile
                label="제출한 파일"
                name={receipt.attachmentName ?? "현금영수증"}
                meta={
                  receipt.submittedAt
                    ? `${formatMonthDayTime(receipt.submittedAt)} 제출`
                    : undefined
                }
                action={
                  <button
                    type="button"
                    disabled={actions.openingCashReceipt}
                    onClick={actions.onOpenCashReceipt}
                    className="mt-1 w-fit cursor-pointer text-left text-[12px] text-sz-accent-600 hover:underline disabled:cursor-wait disabled:text-sz-n-400"
                  >
                    {actions.openingCashReceipt ? "여는 중…" : "파일 보기"}
                  </button>
                }
              />
            ),
            steps,
            actions: receipt.canConfirm ? (
              <>
                <Btn
                  variant="primary"
                  isLoading={actions.isConfirming}
                  onClick={actions.onConfirmCashReceipt}
                >
                  확인
                </Btn>
                <Btn
                  variant="secondary"
                  disabled={actions.isConfirming}
                  onClick={actions.onRejectCashReceipt}
                >
                  반려
                </Btn>
              </>
            ) : (
              performanceButton
            ),
            fine: receipt.canConfirm
              ? "반려하면 사유가 인플루언서에게 그대로 전달돼요"
              : undefined,
          }
        case "REJECTED":
          return {
            ...base,
            // rev.17 D6c — 반려 뒤 다시 올리기를 기다릴 때도 제출 전과 같은 틀
            title: "현금영수증을 다시 기다리고 있어요",
            sub: `반려 사유를 ${name}에게 전달했어요 · 다시 올리면 확인을 요청드려요`,
            steps,
          }
        case "VERIFIED":
          return {
            ...base,
            sub:
              receipt.confirmedBy === "AUTO"
                ? `${paidDay}에 입금됐어요 · 현금영수증은 ${formatMonthDay(receipt.confirmedAt)}에 자동으로 확인됐어요`
                : `${paidDay}에 입금됐어요 · 현금영수증은 ${formatMonthDay(receipt.confirmedAt)}에 확인했어요`,
            steps,
            fine:
              receipt.confirmedBy === "AUTO"
                ? "직접 확인한 건은 「확인 완료」와 확인 일시로 표시돼요"
                : undefined,
          }
        default: {
          // D6c · D6d — 서버 제출 기한(`submitDueDate`)이 있을 때. 옛 규칙으로 아직 요청 전인 건(기한 null)은 기본 문장
          const dueDate = receipt?.submitDueDate ?? null
          if (dueDate && receipt?.submitOverdue) {
            return {
              ...base,
              due: <DueBadge>미제출</DueBadge>,
              title: "현금영수증이 아직 안 올라왔어요",
              sub: `제출 기한이 ${formatMonthDay(dueDate)}까지였어요 · 운영팀이 ${name}에게 연락해요`,
              steps,
              actions: performanceButton,
              fine: "기한이 지나도 올릴 수 있어요 · 올라오면 알림으로 알려드려요",
            }
          }
          if (dueDate) {
            return {
              ...base,
              title: "현금영수증을 기다리고 있어요",
              sub: `지급은 ${paidDay}에 완료됐어요 · ${subjectOf(name)} ${formatMonthDay(dueDate)}까지 올려요`,
              steps,
              actions: performanceButton,
              fine: "현금영수증이 올라오면 알림으로 알려드려요",
            }
          }
          return {
            ...base,
            sub: `${paidDay}에 입금됐어요 · ${subjectOf(name)} 현금영수증을 올리면 확인을 요청드려요`,
            steps,
          }
        }
      }
    }
  }
}

/* ─────────────── 증빙 ─────────────── */

function brandInvoiceStatus(document: SettlementTaxDocument) {
  if (document.status === "ISSUED") {
    return `${formatMonthDay(document.issuedDate)} 발행 완료`
  }
  return document.dueDate
    ? `${formatMonthDay(document.dueDate)}까지 발행`
    : "발행 대기"
}

/** 「공급가액 115,840 + 부가세 11,584」 — 차감(수정세금계산서)은 「공급가액 −960 · 부가세 −96」 */
function supplyVatText(supply: number, vat: number) {
  const text = (value: number) =>
    `${value < 0 ? "−" : ""}${Math.abs(value).toLocaleString("ko-KR")}`
  return `공급가액 ${text(supply)} + 부가세 ${text(vat)}`
}

function cashReceiptStatus(receipt: SettlementCashReceipt) {
  switch (receipt.status) {
    case "SUBMITTED":
      return `확인 필요 · ${formatMonthDay(receipt.autoConfirmAt)} 지나면 자동 확인`
    case "REJECTED":
      return "반려 · 재제출 대기"
    case "VERIFIED":
      return receipt.confirmedBy === "AUTO"
        ? `${formatMonthDay(receipt.confirmedAt)} 자동 확인`
        : `${formatMonthDay(receipt.confirmedAt)} 확인 완료`
    default:
      // D6c · D6d — 서버 제출 기한 · 미제출 판정 그대로. 기한이 없으면(옛 규칙 · 요청 전) 기본 글자
      if (receipt.submitDueDate && receipt.submitOverdue)
        return (
          <span className={WARNING_TEXT}>
            미제출 · {formatMonthDay(receipt.submitDueDate)} 지남
          </span>
        )
      if (receipt.submitDueDate)
        return `${formatMonthDay(receipt.submitDueDate)}까지 제출`
      return "인플루언서 발급 대기"
  }
}

/**
 * 증빙 카드 — SHOWROOMZ 세금계산서(+ 수정세금계산서) · 인플루언서 증빙(유형별 한 줄: 원천징수영수증 /
 * 인플루언서 세금계산서 / 인플루언서 현금영수증). 원천징수의무자는 브랜드라 원천징수영수증(발행자 보관용)도
 * 브랜드가 받는다(12.11 · 요청서 R-1 · R-2) — 서버 `taxDocuments[]`의 `WITHHOLDING_RECEIPT` 행.
 */
function EvidenceCard(props: {
  detail: SettlementDetail
  brandName: string
  actions: SettlementPanelActions
}) {
  const { detail, brandName, actions } = props
  const documents = detail.taxDocuments
  const { data: company } = useGetCompanyInfo()
  const supplier = company ?? TAX_INVOICE_SUPPLIER_FALLBACK
  const supplierTitle = `공급자 ${supplier.name} · 대표 ${supplier.representative} · ${supplier.registrationNumber}`
  const brandDocs =
    documents?.filter(
      doc =>
        doc.type === "BRAND_TAX_INVOICE" ||
        doc.type === "BRAND_TAX_INVOICE_CREDIT"
    ) ?? []
  const creatorPaid = creatorPayoutOf(detail)?.status === "PAID"
  // 확정 전에는 문서 행이 없어 수수료(부가세 포함)에서 나눈다 — 공급가액은 원 미만 버림(서버 규칙)
  const fee =
    detail.breakdown.pgFee.amount + detail.breakdown.platformFee.amount
  const feeSupply = Math.floor((fee * 10) / 11)
  // 문서 번호가 없으면(원천징수영수증 생성 전) 받을 수 없다 — 시안처럼 막힌 [다운로드]만 둔다
  const downloadButton = (document: SettlementTaxDocument) => (
    <DocButton
      disabled={!document.downloadable || document.documentId == null}
      loading={
        document.documentId != null &&
        actions.downloadingKey === `doc-${document.documentId}`
      }
      onClick={() => actions.onDownloadDocument(document)}
    />
  )

  const creatorRow = (() => {
    switch (detail.influencerTax.evidenceType) {
      case "WITHHOLDING": {
        // 서버 행(R-1) — 생성 전 NOT_ISSUED(documentId null 가능) · 생성 뒤 GENERATED + downloadable
        const receipt = documents?.find(
          doc => doc.type === "WITHHOLDING_RECEIPT"
        )
        const issued = receipt?.status === "GENERATED" && receipt.downloadable
        // 행의 금액(totalAmount)은 지급 총액(리워드)이라 원천징수 세액은 정산 금액에서 읽는다
        const withheld = withholdingTextOf(detail)
        return (
          <PanelDoc
            name="원천징수영수증"
            title={`원천징수의무자 ${brandName}`}
            status={
              issued
                ? `${formatMonthDay(receipt.issuedDate)} 발급 · 발행자 보관용`
                : creatorPaid && detail.status === "PAID"
                  ? "발급 준비 중이에요"
                  : "지급 완료 뒤 발급"
            }
            detail={withheld ?? undefined}
            action={
              receipt ? (
                downloadButton(receipt)
              ) : (
                <DocButton disabled title="준비 중이에요" />
              )
            }
          />
        )
      }
      case "TAX_INVOICE": {
        const invoice = documents?.find(
          doc => doc.type === "CREATOR_TAX_INVOICE"
        )
        return (
          <PanelDoc
            name="인플루언서 세금계산서"
            status={
              invoice
                ? invoice.status === "ISSUED"
                  ? `${formatMonthDay(invoice.issuedDate)} 확인 완료`
                  : "운영팀 확인 중"
                : creatorPaid
                  ? "준비 중이에요"
                  : "운영팀이 확인한 뒤 지급돼요"
            }
            detail={
              invoice
                ? supplyVatText(invoice.supplyAmount, invoice.vatAmount)
                : undefined
            }
            action={
              invoice ? (
                downloadButton(invoice)
              ) : (
                <DocButton disabled title="준비 중이에요" />
              )
            }
          />
        )
      }
      case "CASH_RECEIPT": {
        const receipt = detail.cashReceipt
        return (
          <PanelDoc
            name="인플루언서 현금영수증"
            status={receipt ? cashReceiptStatus(receipt) : "지급 완료 뒤 제출"}
            detail={
              receipt
                ? [
                    formatWon(receipt.amount),
                    receipt.purpose,
                    receipt.submittedAt &&
                      `제출일 ${formatMonthDay(receipt.submittedAt)}`,
                  ]
                    .filter(Boolean)
                    .join(" · ")
                : undefined
            }
            action={
              receipt?.status === "VERIFIED" && receipt.attachmentName ? (
                <DocButton
                  loading={actions.downloadingKey === "cash-receipt"}
                  onClick={actions.onDownloadCashReceipt}
                />
              ) : undefined
            }
          />
        )
      }
    }
  })()

  return (
    <PanelCard>
      <PanelGroupTitle>증빙</PanelGroupTitle>
      {brandDocs.length === 0 ? (
        <PanelDoc
          name="SHOWROOMZ 세금계산서"
          title={supplierTitle}
          status="확정 후 발행"
          detail={supplyVatText(feeSupply, fee - feeSupply)}
          action={<DocButton disabled />}
        />
      ) : (
        brandDocs.map(document => (
          <PanelDoc
            key={document.documentId}
            name={
              document.type === "BRAND_TAX_INVOICE_CREDIT"
                ? "수정세금계산서"
                : "SHOWROOMZ 세금계산서"
            }
            title={supplierTitle}
            status={brandInvoiceStatus(document)}
            detail={supplyVatText(document.supplyAmount, document.vatAmount)}
            action={downloadButton(document)}
          />
        ))
      )}
      {creatorRow}
    </PanelCard>
  )
}

export function SettlementPanel(props: {
  detail: SettlementDetail
  view: SettlementView
  brandName: string
  actions: SettlementPanelActions
}) {
  const { detail, view, brandName, actions } = props
  const block = statusBlock(detail, view, actions)
  const { sanction } = useAccountSuspension()
  return (
    <>
      <PanelCard>
        <PanelStatus title={block.title} sub={block.sub} due={block.due} />
        {block.file}
        <PanelAmount
          label={block.amountLabel}
          amount={block.amount}
          rows={block.amountRows}
        />
        <PanelSteps steps={block.steps} />
        <PanelActions>{block.actions}</PanelActions>
        {block.fine && <PanelFine>{block.fine}</PanelFine>}
      </PanelCard>
      <EvidenceCard detail={detail} brandName={brandName} actions={actions} />
      <PanelHistory items={historyOf(detail, sanction?.suspendedAt)} />
    </>
  )
}
