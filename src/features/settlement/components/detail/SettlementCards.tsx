import { usePolicyValues } from "@/common/hooks/usePolicyValues"
import Pagination from "@/common/components/Pagination/Pagination"
import { usePaginationInfo } from "@/common/hooks/usePaginationInfo"
import {
  CellSub,
  Em,
  InfoGrid,
  K3_TABLE,
  K3_TBODY,
  K3_TD,
  K3_TH,
  K3Card,
} from "@/common/components/DetailLayout/DetailLayout"
import {
  SETTLEMENT_ACCOUNT_PATH,
  STATEMENT_PAGE_SIZE,
} from "@/features/settlement/constants/params"
import { useGetBusinessInfo } from "@/features/storeManagement/hooks/useGetBusinessInfo"
import {
  useGetSettlementItems,
  useGetWithholdingMonths,
} from "@/features/settlement/hooks/useSettlementQueries"
import type {
  SettlementDetail,
  SettlementItem,
  SettlementPayout,
  SettlementReshipFee,
} from "@/features/settlement/types"
import { subjectOf } from "@/common/utils/korean"
import { isRateReward } from "@/common/utils/unitReward"
import {
  confirmReasonNote,
  taxTreatmentText,
  withholdingRateText,
} from "@/features/settlement/utils/detail"
import {
  formatFullDate,
  formatMinusWon,
  formatMonthDay,
  formatMonthDayTime,
  formatPercent,
  formatPlusWon,
  formatWon,
  ratioToPercent,
} from "@/features/settlement/utils/format"
import {
  brandPayoutOf,
  creatorPayoutOf,
  taxDepositOf,
  type SettlementView,
} from "@/features/settlement/utils/status"
import { cn } from "@/lib/utils"
import dayjs from "dayjs"
import { Loader2 } from "lucide-react"
import { useState, type ReactNode } from "react"
import { Link } from "react-router-dom"

/*
  정산 상세 왼쪽 카드(ui-partner-13 rev.16 · 스튜디오 10과 같은 틀).
  순서: (할 일이 있는 카드 — 조정 내역 · 현금영수증) → 금액 → 지급 경로 → 정산 명세 → 지급 정보.
  카드마다 한 줄 결론(15/600) · 줄 설명 한 줄 · **버튼은 오른쪽 패널에만**(명세 다운로드 · 펼침 같은 글자 링크는 카드 아래 줄).
*/

type CardProps = {
  detail: SettlementDetail
  view: SettlementView
  brandName: string
}

/* ─────────────── 금액 표(시안 `.wf`) ─────────────── */

type WfKind = "plain" | "minus" | "sub" | "tot"

function WfRow(props: {
  kind?: WfKind
  label: ReactNode
  note?: ReactNode
  amount: ReactNode
  /** 금액 옆 회색 보조(조정 내역의 「−58,800」) */
  diff?: ReactNode
}) {
  const { kind = "plain", label, note, amount, diff } = props
  return (
    <tr
      className={cn(
        "[&>td]:border-b [&>td]:border-sz-n-100 [&>td]:py-[9px]",
        kind === "sub" &&
          "[&>td]:border-t [&>td]:border-t-sz-n-200 [&>td]:font-semibold [&>td]:text-sz-n-900",
        kind === "tot" &&
          "[&>td]:border-b-0 [&>td]:border-t-2 [&>td]:border-t-sz-n-900 [&>td]:pt-3 [&>td]:text-[16px] [&>td]:font-bold [&>td]:text-sz-n-900"
      )}
    >
      <td className="text-sz-n-700">
        {label}
        {note !== undefined && (
          <small className="mt-0.5 block text-[12px] font-normal text-sz-n-500">
            {note}
          </small>
        )}
      </td>
      <td
        className={cn(
          "whitespace-nowrap text-right font-medium tabular-nums",
          kind === "minus" ? "text-sz-n-600" : "text-sz-n-900"
        )}
      >
        {amount}
        {diff !== undefined && (
          <i className="ml-2 text-[12px] font-normal not-italic text-sz-n-500">
            {diff}
          </i>
        )}
      </td>
    </tr>
  )
}

function WfTable({ children }: { children: ReactNode }) {
  return (
    <table className="w-full border-collapse text-[12px]">
      <tbody className="[&>tr:last-child>td]:border-b-0">{children}</tbody>
    </table>
  )
}

/**
 * 리워드 계산식 — %로 서명한 계약은 서명한 그대로 %, 금액으로 정한 계약은 1개당 리워드 × 확정 수량(AK-114).
 * 한 가지 금액이고 명세로 센 값이 서버 금액과 같을 때만 「2,000원 × 274개」로 풀어 적는다.
 */
function rewardFormulaOf(
  detail: SettlementDetail,
  originalRewardAmount: number
): { signedRate: boolean; text: string } {
  const { items } = detail
  if (items.some(isRateReward)) {
    const rates = new Set(items.map(item => item.rewardRate))
    const [rate] = rates
    return {
      signedRate: true,
      text:
        rates.size === 1 && typeof rate === "number"
          ? formatPercent(rate)
          : "리워드율",
    }
  }
  const units = new Set(items.map(item => item.unitReward))
  const [unit] = units
  const quantity = items.reduce((sum, item) => sum + item.settledQuantity, 0)
  return {
    signedRate: false,
    text:
      units.size === 1 &&
      typeof unit === "number" &&
      unit * quantity === originalRewardAmount
        ? `${formatWon(unit)} × ${quantity.toLocaleString("ko-KR")}개`
        : "1개당 리워드 × 확정 수량",
  }
}

/* ─────────────── 조정 내역(D4 · 할 일 카드) ─────────────── */

/**
 * 조정 내역 — 조회 전용. 응답(동의 · 다른 금액 제안)은 이슈 스레드에서만 하고 버튼은 패널의 [이슈 열기].
 * 서버는 종결(합의 · 기한 만료) 뒤에도 이력으로 내려 준다.
 */
export function AdjustmentHistoryCard({ detail }: CardProps) {
  const adjustment = detail.adjustment
  if (!adjustment) return null
  const name = detail.influencer.showroomName
  const open = adjustment.status === "OPEN"
  const original = adjustment.originalRewardAmount
  const formula = rewardFormulaOf(detail, original)
  const last = adjustment.proposals.at(-1)

  const lead = (() => {
    if (adjustment.status === "AGREED" && adjustment.agreedRewardAmount != null)
      return (
        <>
          리워드 <Em>{formatWon(adjustment.agreedRewardAmount)}</Em>으로
          합의했어요
        </>
      )
    if (adjustment.status === "EXPIRED")
      return (
        <>
          합의 기한이 지나 원래 금액 <Em>{formatWon(original)}</Em>으로
          확정됐어요
        </>
      )
    if (last && !last.mine && adjustment.myLatestAmount != null) {
      const gap = last.rewardAmount - adjustment.myLatestAmount
      return (
        <>
          {subjectOf(name)} <Em>{formatWon(last.rewardAmount)}</Em>을 제안했어요
          {gap !== 0 &&
            ` · 내 요청보다 ${formatWon(Math.abs(gap))} ${gap > 0 ? "많아요" : "적어요"}`}
        </>
      )
    }
    if (last && !last.mine)
      return (
        <>
          {subjectOf(name)} <Em>{formatWon(last.rewardAmount)}</Em>을 요청했어요
        </>
      )
    if (last)
      return (
        <>
          <Em>{formatWon(last.rewardAmount)}</Em>을 요청했어요 · {name}의 답을
          기다리고 있어요
        </>
      )
    return adjustment.turnLabel
  })()

  return (
    <K3Card
      title="조정 내역"
      aside="조회 전용"
      lead={lead}
      foot={
        open
          ? `동의 · 다른 금액 제안${adjustment.requesterType === "SELLER" ? " · 요청 철회는" : "은"} 이슈에서 할 수 있어요 · 운영팀은 열람만 해요`
          : "대화 기록은 이슈에 남아 있어요"
      }
    >
      <WfTable>
        <WfRow
          label="원래 리워드"
          note={
            formula.signedRate
              ? formula.text === "리워드율"
                ? undefined
                : `계약 리워드율 ${formula.text}`
              : formula.text
          }
          amount={formatWon(original)}
        />
        {adjustment.proposals.map((proposal, index) => {
          const diff = proposal.rewardAmount - original
          const who = proposal.mine
            ? index === 0
              ? "내 요청"
              : "내 제안"
            : `${name} ${index === 0 ? "요청" : "제안"}`
          return (
            <WfRow
              key={proposal.seq}
              label={`${who}${index === adjustment.proposals.length - 1 && index > 0 ? " · 최근" : ""}`}
              // 상대가 보낸 제안은 날짜만 — 사유는 이슈 대화에 있다
              note={[
                formatMonthDay(proposal.proposedAt),
                proposal.mine && proposal.reason,
              ]
                .filter(Boolean)
                .join(" · ")}
              amount={formatWon(proposal.rewardAmount)}
              diff={
                diff === 0
                  ? undefined
                  : `${diff > 0 ? "+" : "−"}${Math.abs(diff).toLocaleString("ko-KR")}`
              }
            />
          )
        })}
        {adjustment.finalRewardAmount != null && (
          <WfRow
            kind="sub"
            label="최종 리워드"
            amount={formatWon(adjustment.finalRewardAmount)}
          />
        )}
      </WfTable>
    </K3Card>
  )
}

/* ─────────────── 현금영수증(D6 · D6c · D6d · 할 일 카드) ─────────────── */

/**
 * 확인 전 상태(D6 · D6a · D6c · D6d · 반려 뒤 재제출 대기)의 적격증빙 안내 — rev.17 · 요청서 S-4 ⑥.
 * 세무사 확인 목록(S-6)에 있어 답에 따라 문구만 바뀐다.
 */
const CASH_RECEIPT_TAX_NOTICE =
  "현금영수증을 받지 못하면 적격증빙 미수취 가산세가 생길 수 있어요. 해당 여부는 세무사에게 확인해 주세요."

/**
 * 인플루언서 현금영수증 — 간이과세(발급 불가) 건 · 지급 뒤 제출(12.11 순서 변경). 확인 · 반려 버튼은 패널에.
 * - D6 확인 대기 · 반려 뒤 재제출 대기: 맨 위에 둔다(지금처럼)
 * - D6c 제출 전(기한 안) · D6d 미제출(기한 지남, 한 번도 안 올림): 서버 제출 기한(`submitDueDate`) ·
 *   미제출 판정(`submitOverdue` · 1222 S-4)이 있을 때. 옛 규칙으로 아직 요청 전인 건(기한 null)은 카드가 없다
 */
export function CashReceiptCard({ detail, brandName }: CardProps) {
  const receipt = detail.cashReceipt
  if (!receipt) return null
  const dueDate = receipt.submitDueDate
  const waiting = receipt.status === "PENDING_INPUT" && dueDate !== null
  if (
    receipt.status !== "SUBMITTED" &&
    receipt.status !== "REJECTED" &&
    !waiting
  )
    return null
  const name = detail.influencer.showroomName
  const josa = subjectOf(name).slice(name.length)
  const rejected = receipt.status === "REJECTED"
  const overdue = waiting && receipt.submitOverdue === true

  const lead = (() => {
    if (rejected)
      return <>반려했어요 · {subjectOf(name)} 다시 올리면 확인을 요청드려요</>
    if (waiting)
      return (
        <>
          <Em>{name}</Em>
          {josa}{" "}
          {overdue
            ? "아직 현금영수증을 올리지 않았어요"
            : "현금영수증을 준비하고 있어요"}
        </>
      )
    return (
      <>
        <Em>{name}</Em>
        {josa} 올린 현금영수증을 확인해 주세요
      </>
    )
  })()

  return (
    <K3Card
      title="현금영수증"
      aside={receipt.purpose}
      lead={lead}
      foot={
        receipt.status === "SUBMITTED" ? (
          <>
            금액 · 사업자등록번호 · 용도가 맞는지 봐 주세요
            <br />
            {CASH_RECEIPT_TAX_NOTICE}
          </>
        ) : (
          CASH_RECEIPT_TAX_NOTICE
        )
      }
    >
      <InfoGrid
        rows={[
          {
            label: "금액",
            value: `${formatWon(receipt.amount)} · 리워드 전액`,
          },
          { label: "용도", value: receipt.purpose },
          waiting && {
            label: "제출 기한",
            value: `${formatFullDate(dueDate)} · ${overdue ? "지났어요" : "지급일부터 5일 이내"}`,
          },
          !!receipt.submittedAt && {
            label: "제출일",
            value: formatFullDate(receipt.submittedAt),
          },
          {
            label: "발급 대상",
            value: <ReceiptTarget brandName={brandName} />,
          },
          !!receipt.attachmentName && {
            label: "파일",
            value: receipt.attachmentName,
          },
          rejected &&
            !!receipt.rejectReason && {
              label: "반려 사유",
              value: receipt.rejectReason,
            },
        ]}
      />
    </K3Card>
  )
}

/** 현금영수증 발급 대상 — 「○○ 브랜드 · 123-45-67890」. 번호를 못 읽으면 브랜드명만 */
function ReceiptTarget({ brandName }: { brandName: string }) {
  const { data } = useGetBusinessInfo()
  return [brandName, data?.businessRegistrationNumber]
    .filter(Boolean)
    .join(" · ")
}

/* ─────────────── 금액 ─────────────── */

/**
 * 정산 금액 분해(브랜드 축 · 계산 순서) — 서버 `breakdown` 그대로. 0원 · 0건인 가산 줄은 그리지 않는다
 * (취소 · 반품 · 수수료 줄은 0이어도 남긴다 — 나중에 생겨도 새 항목처럼 보이지 않게).
 */
export function AmountCard({ detail, view }: CardProps) {
  const b = detail.breakdown
  const evidence = detail.influencerTax.evidenceType
  const pgRate = ratioToPercent(b.pgFee.rate)
  const platformRate = ratioToPercent(b.platformFee.rate)
  const platformNormalRate = ratioToPercent(b.platformFee.normalRate)
  const formula = rewardFormulaOf(detail, b.originalRewardAmount)
  const rewardChanged = b.originalRewardAmount !== b.rewardAmount
  const hasClawback = b.clawbacks.length > 0

  const rewardNote = [
    formula.signedRate ? `확정 거래액 × ${formula.text}` : formula.text,
    view === "ADJUSTING"
      ? "원래 금액"
      : rewardChanged
        ? `원래 ${formatWon(b.originalRewardAmount)} · 조정 합의 반영`
        : evidence === "TAX_INVOICE"
          ? "부가세 포함 · 사업자"
          : evidence === "CASH_RECEIPT"
            ? "간이과세(세금계산서 발급 불가) · 원천징수 없이 전액"
            : "계약 확정값",
  ].join(" · ")

  const lead = (() => {
    if (view === "REVIEWING")
      return (
        <>
          모든 주문이 구매확정되거나 취소 · 환불돼{" "}
          <Em>{formatWon(b.brandPayoutAmount)}</Em>으로 확정됐어요
        </>
      )
    if (view === "ADJUSTING")
      return (
        <>
          원래 금액 기준 내 수취액은 <Em>{formatWon(b.brandPayoutAmount)}</Em>
          이에요
        </>
      )
    if (hasClawback) {
      const head = `내 수취액 ${formatWon(b.brandPayoutBeforeClawback)}에서 지난 환불 ${formatWon(b.brandClawbackAmount)}을`
      if (view === "FAILED")
        return (
          <>
            {head} 뺀 <Em>{formatWon(b.brandPayoutAmount)}</Em>을 다시 보내요
          </>
        )
      return (
        <>
          {head} 빼고 <Em>{formatWon(b.brandPayoutAmount)}</Em>이{" "}
          {view === "PAID" ? "들어왔어요" : "들어와요"}
        </>
      )
    }
    return (
      <>
        확정 거래액 <Em>{formatWon(b.confirmedSalesAmount)}</Em>에서 수수료와
        리워드가 빠졌어요
      </>
    )
  })()

  return (
    <K3Card
      title="금액"
      aside={
        view === "REVIEWING"
          ? "확정 금액"
          : view === "ADJUSTING"
            ? "원래 금액"
            : "확정"
      }
      lead={lead}
      foot={
        hasClawback
          ? "지급 완료 후 환불이 생기면 다음 정산에서 차감돼요 · 인플루언서 리워드는 차감하지 않아요 · 원고료(고정 지급)는 여기 포함되지 않아요"
          : "원고료(고정 지급)는 브랜드가 직접 지급해 여기 포함되지 않아요 · 불량 · 오배송 회수 운임은 브랜드 부담이라 정산에 들어가지 않아요"
      }
    >
      <WfTable>
        <WfRow label="총 주문 금액" amount={formatWon(b.grossOrderAmount)} />
        <WfRow
          kind="minus"
          label={`취소 ${b.cancel.count}건`}
          amount={formatMinusWon(b.cancel.amount)}
        />
        <WfRow
          kind="minus"
          label={`반품 ${b.return.count}건`}
          amount={formatMinusWon(b.return.amount)}
        />
        {b.deliveryException.count > 0 && (
          <WfRow
            kind="minus"
            label={`배송 예외 ${b.deliveryException.count}건`}
            amount={formatMinusWon(b.deliveryException.amount)}
          />
        )}
        <WfRow
          kind="sub"
          label="확정 거래액"
          amount={formatWon(b.confirmedSalesAmount)}
        />
        <WfRow
          kind="minus"
          label="결제 수수료"
          note={`PG · ${formatPercent(pgRate)} · 부가세 포함`}
          amount={formatMinusWon(b.pgFee.amount)}
        />
        <WfRow
          kind={b.platformFee.amount > 0 ? "minus" : "plain"}
          label="플랫폼 수수료"
          note={
            platformRate === platformNormalRate
              ? formatPercent(platformRate)
              : `베타 기간 ${formatPercent(platformRate)}`
          }
          amount={formatMinusWon(b.platformFee.amount)}
        />
        <WfRow
          kind="minus"
          label="인플루언서 리워드"
          note={rewardNote}
          amount={formatMinusWon(b.rewardAmount)}
        />
        {b.rewardVat.amount > 0 && (
          <WfRow
            kind="minus"
            label="리워드 부가세"
            note={formatPercent(ratioToPercent(b.rewardVat.rate))}
            amount={formatMinusWon(b.rewardVat.amount)}
          />
        )}
        {b.consumerDeliveryFee > 0 && (
          <WfRow
            label="배송비"
            note="소비자 결제분"
            amount={formatPlusWon(b.consumerDeliveryFee)}
          />
        )}
        {b.reshipFee.amount > 0 && (
          <WfRow
            label="교환 · 재발송 배송비"
            note={`${reshipCountText(b.reshipFee)} · 소비자 결제분`}
            amount={formatPlusWon(b.reshipFee.amount)}
          />
        )}
        {b.returnDeductionFee && b.returnDeductionFee.count > 0 && (
          <WfRow
            label="반품 시 뺀 배송비"
            note={`단순 변심 ${b.returnDeductionFee.count}건 · 환불액에서 뺀 반품 · 최초 배송비`}
            amount={formatPlusWon(b.returnDeductionFee.amount)}
          />
        )}
        {b.freightAdjustment && b.freightAdjustment.count > 0 && (
          <WfRow
            label="운임 정산"
            note={`책임 변경 ${b.freightAdjustment.count}건`}
            amount={
              b.freightAdjustment.amount < 0
                ? formatMinusWon(-b.freightAdjustment.amount)
                : formatPlusWon(b.freightAdjustment.amount)
            }
          />
        )}
        <WfRow
          kind="tot"
          label="내 수취액"
          amount={formatWon(b.brandPayoutBeforeClawback)}
        />
        {b.clawbacks.map(clawback => (
          <WfRow
            key={clawback.clawbackNumber}
            kind="minus"
            label="차감 반영"
            note={[
              clawback.orderNumber,
              clawback.originGroupBuyTitle,
              clawback.reasonLabel,
            ]
              .filter(Boolean)
              .join(" · ")}
            amount={formatMinusWon(clawback.amount)}
          />
        ))}
        {hasClawback && (
          <WfRow
            kind="tot"
            label="이번 지급액"
            amount={formatWon(b.brandPayoutAmount)}
          />
        )}
      </WfTable>
    </K3Card>
  )
}

/** 「교환 8건 · 반려 1건」 — 건수를 나눠 받지 못하면 합계 */
function reshipCountText(fee: SettlementReshipFee) {
  const counts = [
    ["교환", fee.exchangeCount],
    ["반려", fee.rejectCount],
    ["사유 번복", fee.overturnCount],
  ].filter(([, count]) => count)
  return counts.length > 0
    ? counts.map(([label, count]) => `${label} ${count}건`).join(" · ")
    : `교환 · 반려 ${fee.count}건`
}

/* ─────────────── 지급 경로 ─────────────── */

/** 「10.12 지급 예정」 · 「06.29 지급 완료」 — 날짜가 없으면 서버 라벨만 */
function payoutStatusText(payout: SettlementPayout) {
  if (payout.status === "FAILED") return "지급 실패 · 재지급 예정"
  if (payout.status === "PAID" && payout.paidAt) {
    return `${formatMonthDay(payout.paidAt)} 지급 완료`
  }
  if (payout.hold?.sanction) return "정지 해제 뒤 지급"
  if (
    (payout.status === "SCHEDULED" || payout.status === "REQUESTED") &&
    payout.dueDate
  ) {
    return `${formatMonthDay(payout.dueDate)} 지급 예정`
  }
  if (payout.hold) return payout.hold.scheduleLabel
  return payout.statusLabel
}

/**
 * 지급 경로 — 소비자 결제금은 PG에서 브랜드 · 인플루언서에게 직접 나뉜다. 리워드 지급 의무는 브랜드에 있고
 * SHOWROOMZ가 위임받아 대신 보낸다.
 */
export function PayoutRouteCard({ detail, view, brandName }: CardProps) {
  const payouts = detail.payouts
  const b = detail.breakdown
  const brand = brandPayoutOf(detail)
  const creator = creatorPayoutOf(detail)
  const platform = payouts?.find(payout => payout.payee === "PLATFORM")
  const tax = taxDepositOf(detail)
  const taxNote = tax > 0 ? `(원천세 ${formatWon(tax)} 포함)` : ""
  // 옛 서버 상세에는 신고 · 납부 기한이 없어 원천세 신고 자료의 달 목록에서 읽는다 — 리워드를 지급한 달에만 있다
  const paidMonth =
    detail.withholdingReportDueDate === undefined &&
    tax > 0 &&
    creator?.status === "PAID" &&
    creator.paidAt
      ? dayjs(creator.paidAt).format("YYYY-MM")
      : null
  const { data: withholdingMonths } = useGetWithholdingMonths(!!paidMonth)
  const taxDueDate =
    detail.withholdingReportDueDate ??
    withholdingMonths?.find(item => item.month === paidMonth)?.dueDate

  if (!payouts || view === "REVIEWING" || view === "ADJUSTING") {
    if (view === "ADJUSTING" && b.rewardVat.amount === 0)
      return <HeldRouteCard detail={detail} brandName={brandName} />
    return (
      <K3Card title="지급 경로" aside="지급 대행 SHOWROOMZ">
        <div className="py-1 text-[12px] text-sz-n-500">
          {view === "ADJUSTING"
            ? "합의 전까지 모든 몫이 보류돼요 · 정산이 확정되면 표시돼요"
            : "정산이 확정되면 표시돼요"}
        </div>
      </K3Card>
    )
  }

  const lead = (() => {
    if (view === "FAILED" && brand)
      return (
        <>
          {brandName} 몫 <Em>{formatWon(brand.amount)}</Em>
          {taxNote}을 보내지 못했어요
          {creator?.status === "PAID" &&
            creator.paidAt &&
            ` · 인플루언서 ${formatWon(creator.amount)}은 ${formatMonthDay(creator.paidAt)}에 지급됐어요`}
        </>
      )
    if (!brand) return undefined
    // 이용 정지(시안 15 S5) — 인플루언서 몫은 예정대로, 브랜드 몫만 멈춘다
    if (view === "SCHEDULED" && detail.payoutHold?.sanction)
      return (
        <>
          {creator?.dueDate &&
            `인플루언서 ${formatWon(creator.amount)}은 ${formatMonthDay(creator.dueDate)}에 지급되고, `}
          {brandName} <Em>{formatWon(brand.amount)}</Em>
          {taxNote}은 정지가 풀린 다음 영업일에 지급돼요
        </>
      )
    const paid = view === "PAID"
    const date = paid ? brand.paidAt : brand.dueDate
    return (
      <>
        {brandName} <Em>{formatWon(brand.amount)}</Em>
        {taxNote}
        {creator && `, 인플루언서 ${formatWon(creator.amount)}`}
        {date
          ? `이 ${formatMonthDay(date)}에 ${paid ? "지급됐어요" : "지급돼요"}`
          : paid
            ? "이 지급됐어요"
            : "이 지급돼요"}
      </>
    )
  })()

  return (
    <K3Card
      title="지급 경로"
      aside="지급 대행 SHOWROOMZ"
      lead={lead}
      foot="리워드는 브랜드가 지급하는 금액이고 SHOWROOMZ가 위임받아 대신 보내요"
    >
      <table className={K3_TABLE}>
        <thead>
          <tr>
            <th className={K3_TH}>받는 쪽</th>
            <th className={cn(K3_TH, "text-right")}>금액</th>
            <th className={cn(K3_TH, "w-1/3 text-right")}>상태</th>
          </tr>
        </thead>
        <tbody className={K3_TBODY}>
          {brand && (
            <tr>
              <td className={K3_TD}>
                {brandName} · 정산 계좌
                <CellSub>
                  {b.brandClawbackAmount > 0
                    ? `내 수취액 − 차감 ${b.brandClawbackAmount.toLocaleString("ko-KR")}`
                    : "확정 거래액 − 수수료 − 리워드"}
                </CellSub>
              </td>
              <td className={cn(K3_TD, "text-right tabular-nums")}>
                <b className="font-semibold text-sz-n-900">
                  {formatWon(brand.amount - tax)}
                </b>
              </td>
              <td className={cn(K3_TD, "text-right")}>
                <span
                  className={cn(
                    brand.status === "FAILED" &&
                      "font-semibold text-sz-danger-text"
                  )}
                >
                  {payoutStatusText(brand)}
                </span>
              </td>
            </tr>
          )}
          {brand && tax > 0 && (
            <tr>
              <td className={K3_TD}>
                {brandName} · 원천세로 낼 돈
                <CellSub>{withholdingRateText(detail)}</CellSub>
              </td>
              <td className={cn(K3_TD, "text-right tabular-nums")}>
                {formatWon(tax)}
              </td>
              <td className={cn(K3_TD, "text-right")}>
                {taxDueDate
                  ? `${formatMonthDay(taxDueDate)}까지 신고 · 납부`
                  : "브랜드가 신고 · 납부"}
              </td>
            </tr>
          )}
          {creator && (
            <tr>
              <td className={K3_TD}>
                인플루언서 · {creator.label}
                <CreatorRewardNote detail={detail} note={creator.note} />
              </td>
              <td className={cn(K3_TD, "text-right tabular-nums")}>
                {formatWon(creator.amount)}
              </td>
              <td className={cn(K3_TD, "text-right")}>
                {payoutStatusText(creator)}
              </td>
            </tr>
          )}
          {platform && platform.amount > 0 && (
            <tr>
              <td className={K3_TD}>
                {platform.label}
                {platform.note && <CellSub>{platform.note}</CellSub>}
              </td>
              <td className={cn(K3_TD, "text-right tabular-nums")}>
                {formatWon(platform.amount)}
              </td>
              <td className={cn(K3_TD, "text-right")}>
                {payoutStatusText(platform)}
              </td>
            </tr>
          )}
          <FeeRow detail={detail} />
        </tbody>
      </table>
    </K3Card>
  )
}

/** 인플루언서 몫 설명 — 세액은 위 줄과 증빙에 있어 방식만 적는다. 리워드 부가세가 따로 붙던 옛 정산은 서버 글 그대로 */
function CreatorRewardNote(props: {
  detail: SettlementDetail
  note?: string | null
}) {
  const { detail, note } = props
  if (detail.breakdown.rewardVat.amount > 0) {
    return note ? <CellSub>{note}</CellSub> : null
  }
  return (
    <CellSub>
      {detail.influencerTax.evidenceType === "WITHHOLDING"
        ? "리워드 − 원천징수"
        : "리워드 전액 · 사업자라 원천징수 없음"}
    </CellSub>
  )
}

/** 지급 경로 마지막 줄 — 수수료는 결제 때 이미 빠졌다 */
function FeeRow({ detail }: { detail: SettlementDetail }) {
  const b = detail.breakdown
  return (
    <tr>
      <td className={K3_TD}>
        수수료
        <CellSub>
          결제 수수료 {b.pgFee.amount.toLocaleString("ko-KR")} + 플랫폼 수수료{" "}
          {b.platformFee.amount.toLocaleString("ko-KR")}
          {b.platformFee.rate !== b.platformFee.normalRate && "(베타)"}
        </CellSub>
      </td>
      <td className={cn(K3_TD, "text-right tabular-nums")}>
        {formatWon(b.pgFee.amount + b.platformFee.amount)}
      </td>
      <td className={cn(K3_TD, "text-right")}>결제 때 차감</td>
    </tr>
  )
}

/**
 * 조정 협의 중(D4)의 지급 경로 — 분배가 확정되기 전이라 금액 분해(원래 금액)로 그린다.
 * 리워드 부가세가 따로 붙던 옛 정산은 받는 쪽을 가를 수 없어 이 표를 그리지 않는다.
 */
function HeldRouteCard(props: { detail: SettlementDetail; brandName: string }) {
  const { detail, brandName } = props
  const b = detail.breakdown
  const tax = b.withholdingAmount
  const creatorAmount = b.rewardAmount - tax
  const held = <td className={cn(K3_TD, "text-right")}>보류 중</td>
  return (
    <K3Card
      title="지급 경로"
      aside="지급 대행 SHOWROOMZ"
      lead={
        <>
          합의 전까지 {brandName}{" "}
          <Em>{formatWon(b.brandPayoutAmount + tax)}</Em>
          {tax > 0 && `(원천세 ${formatWon(tax)} 포함)`}, 인플루언서{" "}
          {formatWon(creatorAmount)}이 보류돼요
        </>
      }
      foot="리워드는 브랜드가 지급하는 금액이고 SHOWROOMZ가 위임받아 대신 보내요"
    >
      <table className={K3_TABLE}>
        <thead>
          <tr>
            <th className={K3_TH}>받는 쪽</th>
            <th className={cn(K3_TH, "text-right")}>금액</th>
            <th className={cn(K3_TH, "w-1/3 text-right")}>상태</th>
          </tr>
        </thead>
        <tbody className={K3_TBODY}>
          <tr>
            <td className={K3_TD}>
              {brandName} · 정산 계좌
              <CellSub>원래 금액 기준</CellSub>
            </td>
            <td className={cn(K3_TD, "text-right tabular-nums")}>
              <b className="font-semibold text-sz-n-900">
                {formatWon(b.brandPayoutAmount)}
              </b>
            </td>
            {held}
          </tr>
          {tax > 0 && (
            <tr>
              <td className={K3_TD}>
                {brandName} · 원천세로 낼 돈
                <CellSub>{withholdingRateText(detail)}</CellSub>
              </td>
              <td className={cn(K3_TD, "text-right tabular-nums")}>
                {formatWon(tax)}
              </td>
              {held}
            </tr>
          )}
          <tr>
            <td className={K3_TD}>
              인플루언서 · {detail.influencer.showroomName}
              <CreatorRewardNote detail={detail} />
            </td>
            <td className={cn(K3_TD, "text-right tabular-nums")}>
              {formatWon(creatorAmount)}
            </td>
            {held}
          </tr>
          <FeeRow detail={detail} />
        </tbody>
      </table>
    </K3Card>
  )
}

/* ─────────────── 정산 명세 ─────────────── */

/**
 * 정산 명세 — 주문 단위 미리보기 5건(상세 응답). 나머지는 [전체 N건 보기]로 펼쳐 `GET /{id}/items`를
 * 페이지 단위로 읽는다(확정 전에도 열린다). 파일 다운로드는 확정 후만.
 */
export function StatementCard(
  props: CardProps & { isDownloading: boolean; onDownload: () => void }
) {
  const { detail, isDownloading, onDownload } = props
  const canDownload = detail.actions.canDownloadStatement
  const [expanded, setExpanded] = useState(false)
  const [page, setPage] = useState(1)
  const { data: itemPage, isFetching } = useGetSettlementItems(
    detail.settlementId,
    { page, size: STATEMENT_PAGE_SIZE },
    expanded
  )
  const pageInfo = usePaginationInfo({
    data: itemPage?.pageInfo,
    onPageChange: setPage,
  })
  const rows = expanded ? (itemPage?.content ?? []) : detail.items
  const hasMore = detail.itemTotalCount > detail.items.length
  const linkClass =
    "cursor-pointer text-sz-accent-600 underline disabled:cursor-not-allowed disabled:text-sz-n-400 disabled:no-underline"

  return (
    <K3Card
      title="정산 명세"
      aside={
        expanded
          ? `주문 단위 · 전체 ${detail.itemTotalCount.toLocaleString("ko-KR")}건`
          : `주문 단위 · 미리보기 ${detail.items.length}건`
      }
      foot={
        <>
          취소 · 반품 건은 0원으로 표시돼요 ·{" "}
          {canDownload ? (
            <button
              type="button"
              className={linkClass}
              disabled={isDownloading}
              onClick={onDownload}
            >
              {isDownloading ? "다운로드 중…" : "전체 명세 다운로드"}
            </button>
          ) : (
            "전체 명세는 확정 후 받을 수 있어요"
          )}
          {hasMore && (
            <>
              {" · "}
              <button
                type="button"
                className={linkClass}
                onClick={() => {
                  setExpanded(prev => !prev)
                  setPage(1)
                }}
              >
                {expanded
                  ? "미리보기로 접기"
                  : `전체 ${detail.itemTotalCount.toLocaleString("ko-KR")}건 보기`}
              </button>
            </>
          )}
        </>
      }
    >
      <table className={cn(K3_TABLE, "table-fixed")}>
        <thead>
          <tr>
            <th className={cn(K3_TH, "w-[96px]")}>주문번호</th>
            <th className={K3_TH}>상품 · 옵션</th>
            <th className={cn(K3_TH, "w-[40px] text-right")}>수량</th>
            <th className={cn(K3_TH, "w-[88px] text-right")}>결제 금액</th>
            <th className={cn(K3_TH, "w-[64px] text-right")}>상태</th>
            <th className={cn(K3_TH, "w-[92px] text-right")}>정산 반영액</th>
            <th
              className={cn(K3_TH, "w-[76px] text-right max-[1399px]:w-[88px]")}
            >
              리워드
            </th>
          </tr>
        </thead>
        <tbody className={cn(K3_TBODY, expanded && isFetching && "opacity-60")}>
          {expanded && !itemPage ? (
            <tr>
              <td colSpan={7} className={cn(K3_TD, "py-6")}>
                <Loader2 className="mx-auto size-4 animate-spin text-sz-n-400" />
              </td>
            </tr>
          ) : rows.length === 0 ? (
            <tr>
              <td
                colSpan={7}
                className={cn(K3_TD, "py-6 text-center text-sz-n-500")}
              >
                명세 항목이 없어요
              </td>
            </tr>
          ) : (
            rows.map((line, index) => (
              <StatementRow
                key={`${line.subOrderNumber ?? line.orderNumber}-${index}`}
                line={line}
              />
            ))
          )}
        </tbody>
      </table>
      {expanded && pageInfo.totalPages > 1 && (
        <div className="mt-3 flex justify-center">
          <Pagination {...pageInfo} />
        </div>
      )}
    </K3Card>
  )
}

function StatementRow({ line }: { line: SettlementItem }) {
  const off = line.status === "CANCELLED" || line.status === "RETURNED"
  const partial = line.status === "PARTIAL_RETURNED"
  const product = `${line.productName} / ${line.optionName || "단품"}`
  return (
    <tr className={cn(off && "[&>td]:text-sz-n-500")}>
      <td className={cn(K3_TD, "truncate tabular-nums")}>{line.orderNumber}</td>
      <td className={cn(K3_TD, "truncate")} title={product}>
        {product}
      </td>
      <td className={cn(K3_TD, "text-right tabular-nums")}>{line.quantity}</td>
      <td className={cn(K3_TD, "text-right tabular-nums")}>
        {formatWon(line.paidAmount)}
      </td>
      <td
        className={cn(K3_TD, "truncate text-right")}
        title={
          partial
            ? `확정 ${line.settledQuantity}/${line.quantity}`
            : line.statusLabel
        }
      >
        {line.statusLabel}
      </td>
      <td className={cn(K3_TD, "text-right tabular-nums")}>
        <b className="font-semibold text-sz-n-900">
          {formatWon(line.settledAmount)}
        </b>
      </td>
      <td className={cn(K3_TD, "text-right tabular-nums")}>
        {formatWon(line.rewardAmount)}
      </td>
    </tr>
  )
}

/* ─────────────── 지급 정보 ─────────────── */

/** 지급 정보 — 지시 후엔 지급 시점 계좌 스냅샷, 지시 전엔 현재 등록 계좌. 옛 서버는 확정 전에 계좌를 내리지 않는다 */
export function PayoutInfoCard({ detail, view, brandName }: CardProps) {
  const info = detail.payment
  const { dates } = detail
  const brand = brandPayoutOf(detail)
  const reviewDays = usePolicyValues().data?.settlementReviewBusinessDays
  const account = info
    ? info.bankName && info.accountMasked
      ? `${info.bankName} ${info.accountMasked}${info.accountHolder ? ` · ${info.accountHolder}` : ""}`
      : "등록된 계좌 없음"
    : "확정 때 등록된 정산 계좌"
  const confirmed = dates.confirmedAt
    ? {
        label: dates.confirmReasonLabel ?? "확정",
        value: [formatFullDate(dates.confirmedAt), confirmReasonNote(detail)]
          .filter(Boolean)
          .join(" · "),
      }
    : null

  const aside = (() => {
    switch (view) {
      case "REVIEWING":
        return "확정 전"
      case "ADJUSTING":
        return "지급 보류"
      case "SCHEDULED":
        if (detail.payoutHold?.sanction) return "지급 멈춤"
        return `${formatMonthDay(dates.payoutDueDate)} 입금 예정`
      case "PAID":
        return `${formatMonthDay(dates.paidAt)} 입금`
      case "FAILED":
        return "입금 실패 · 재지급 예정"
    }
  })()

  const tax = taxDepositOf(detail)
  const rows: Array<{ label: ReactNode; value: ReactNode } | null | false> = [
    { label: "입금 계좌", value: account },
    !!brand &&
      tax > 0 && {
        label: "입금 금액",
        value: `${formatWon(brand.amount)} · 원천세로 낼 돈 ${formatWon(tax)} 포함`,
      },
  ]
  if (view === "REVIEWING") {
    rows.push(
      { label: "정산 생성", value: formatFullDate(dates.createdAt) },
      {
        label: "확인 기간",
        value: `~ ${formatMonthDayTime(dates.reviewDueAt)}${reviewDays ? ` · ${reviewDays}영업일` : ""}`,
      },
      { label: "지급 예정일", value: "확정 후 결정" }
    )
  } else if (view === "ADJUSTING") {
    const adjustment = detail.adjustment
    rows.push(
      { label: "정산 생성", value: formatFullDate(dates.createdAt) },
      !!adjustment && {
        label: "조정 요청",
        value: `${formatFullDate(adjustment.openedAt)} · ${
          adjustment.requesterType === "SELLER"
            ? brandName
            : detail.influencer.showroomName
        }`,
      },
      { label: "지급 예정일", value: "합의 후 결정" }
    )
  } else {
    rows.push(confirmed)
    if (view === "SCHEDULED") {
      // 지급 예정일 · 기준(Z-11 · AA-10) — 서버 `payoutForecast`가 우선, 근거 문장은 날짜 계산이 든 `payoutBasis`가 우선
      const forecast = detail.payoutForecast
      const suspended = !!detail.payoutHold?.sanction
      const basis = suspended
        ? null
        : (dates.payoutBasis ?? forecast?.sentence ?? null)
      rows.push(
        {
          label: "지급 예정일",
          // 계산 근거(「자동 확정 10.06 + 3영업일 · 10.09 한글날 제외」)는 올려 두면 보인다
          value: (
            <span title={basis ?? undefined}>
              {suspended
                ? "정지가 풀린 다음 영업일"
                : formatFullDate(forecast?.date ?? dates.payoutDueDate)}
            </span>
          ),
        },
        { label: "PG 거래번호", value: "지급 시 생성" }
      )
    } else if (view === "PAID") {
      rows.push(
        { label: "지급일", value: formatFullDate(dates.paidAt) },
        { label: "PG 거래번호", value: info?.pgReference ?? "—" }
      )
    } else {
      // D7 — 서버 `payoutFailure`(Y-14). 실패 시각이 없으면 지급 예정일
      const failure = detail.payoutFailure
      const failedAt = failure?.failedAt ?? brand?.dueDate ?? null
      rows.push(
        !!failedAt && {
          label: "지급한 날",
          value: `${formatFullDate(failedAt)} · 은행에서 돌아옴`,
        },
        !!failure && { label: "실패 사유", value: failure.reasonLabel },
        { label: "PG 거래번호", value: "다시 보낼 때 생성" }
      )
    }
  }
  // 이용 정지는 위 「지급 예정일」이 이미 말한다(시안 15 S5)
  if (detail.payoutHold && !detail.payoutHold.sanction) {
    rows.push({
      label: "지급 보류",
      value: `${detail.payoutHold.label} · ${detail.payoutHold.scheduleLabel}`,
    })
  }
  rows.push({ label: "세금 처리", value: taxTreatmentText(detail) })

  return (
    <K3Card
      title="지급 정보"
      aside={aside}
      foot={
        <>
          입금 계좌 변경은{" "}
          <Link
            to={SETTLEMENT_ACCOUNT_PATH}
            className="text-sz-accent-600 underline"
          >
            기본정보 관리
          </Link>
          에서
        </>
      }
    >
      <InfoGrid rows={rows} />
    </K3Card>
  )
}
