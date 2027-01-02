import { parseServerDateTime } from "@/common/utils/formatDate"
import Btn from "@/features/contracts/components/shared/Btn"
import {
  NegBox,
  OffAmount,
} from "@/features/performance/components/detail/PerformanceDetailParts"
import {
  PanelActions,
  PanelAmount,
  PanelCard,
  PanelFine,
  PanelHistory,
  PanelStatus,
  PanelSteps,
  type PanelStepState,
} from "@/common/components/DetailLayout/DetailLayout"
import { phaseOf, subjectJosa } from "@/features/performance/utils/detail"
import type { PerformanceDetail } from "@/features/performance/types"
import {
  formatDueDateTime,
  formatFigure,
  formatMonthDay,
  formatNumber,
  formatValue,
  formatWon,
} from "@/features/performance/utils/format"
import type { ReactNode } from "react"

/*
  성과 상세 오른쪽 고정 패널(ui-partner-12 rev.15) — 상태 문장 → (조정 리워드 상자) → 정산액 → 진행 3단계
  (집계 중 → 정산 확인 → 정산 완료) → 버튼 → 안내, 그 아래 이력. 「정산 연결」 섹션을 이 패널로 흡수했다.
  금액은 정산 관리(13)가 산출한 값을 그대로 쓴다(여기서 다시 계산하지 않는다) — 줄을 묶어 보일 뿐이다.
  지급 실패여도 성과 상태는 「정산 완료」(Y-14 · 지급 여부는 정산 관리에서만).
*/

const eventDay = (date: string | null | undefined) =>
  date ? parseServerDateTime(date).format("MM.DD") : "—"
const minus = (value: number) => (value === 0 ? "0원" : `−${formatWon(value)}`)
const plus = (value: number) =>
  value < 0 ? `−${formatWon(-value)}` : `+${formatWon(value)}`

export default function PerformancePanel(props: {
  detail: PerformanceDetail
  brandName: string
  report: { enabled: boolean; title?: string; onClick: () => void }
  onOpenSettlement: (settlementId: number) => void
  onOpenThread: (threadId: number) => void
  onOpenContract: () => void
}) {
  const {
    detail,
    brandName,
    report,
    onOpenSettlement,
    onOpenThread,
    onOpenContract,
  } = props
  const { contract, kpi, aggregating, influencer } = detail
  const showroom = influencer.showroomName
  const phase = phaseOf(detail)
  const collecting = phase === "COLLECTING"
  const adjusting = detail.stage === "ADJUSTING"
  const settlement = detail.settlement
  const b = settlement?.breakdown ?? null
  const adj = settlement?.adjustment ?? null
  const payout = settlement?.payout ?? kpi.payout
  // 금액으로 정한 계약은 비율이 없다 — 「리워드」만 적는다(시안 12 D1)
  const rateLabel = contract.rewardRateLabel
  const originalRewardLabel = ["원래 리워드", rateLabel]
    .filter(Boolean)
    .join(" · ")
  const accepted = adj?.proposals?.find(p => p.status === "ACCEPTED") ?? null
  const agreed =
    adj?.status === "AGREED" &&
    adj.finalRewardAmount != null &&
    adj.finalRewardAmount !== adj.originalRewardAmount
  const openReturns = aggregating?.openReturnCount ?? 0

  // ── 상태 문장 ──
  let title: ReactNode
  let sub: ReactNode
  if (collecting) {
    title = "주문 처리가 남아 있어요"
    sub =
      openReturns > 0
        ? `미처리 반품 ${formatNumber(openReturns)}건 · 완료되면 정산 확인으로 넘어가요`
        : aggregating && aggregating.unclosedCount > 0
          ? `처리 중인 주문 ${formatNumber(aggregating.unclosedCount)}건 · 완료되면 정산 확인으로 넘어가요`
          : "주문 처리가 완료되면 정산 확인으로 넘어가요"
  } else if (phase === "REVIEWING") {
    title = "정산 금액을 확인하고 있어요"
    sub = `${formatDueDateTime(settlement?.reviewDueAt)}까지 조정을 요청할 수 있어요 · 요청이 없으면 자동 확정돼요`
  } else if (adjusting) {
    title = "리워드를 협의하고 있어요"
    const deadline = adj ? `${formatMonthDay(adj.deadlineAt)}까지 ` : ""
    sub =
      adj?.counterpartLatestAmount != null
        ? `${showroom}${subjectJosa(showroom)} ${formatWon(adj.counterpartLatestAmount)}을 제안했어요 · ${deadline}합의가 없으면 원래 금액`
        : `${deadline}합의가 없으면 원래 금액으로 확정돼요`
  } else if (phase === "PAID") {
    title = "정산이 완료됐어요"
    sub = `${eventDay(settlement?.paidAt)} 지급${
      agreed && adj?.finalRewardAmount != null
        ? ` · 리워드는 ${eventDay(accepted?.respondedAt)} 합의로 ${formatWon(adj.finalRewardAmount)}이 됐어요`
        : ""
    }`
  } else if (phase === "SCHEDULED") {
    title = "정산이 확정됐어요"
    sub = [
      detail.settlementConfirmedAt &&
        `${eventDay(detail.settlementConfirmedAt)} 확정`,
      `${formatMonthDay(settlement?.payoutDueDate)} 지급 예정`,
    ]
      .filter(Boolean)
      .join(" · ")
  } else {
    // 지급 실패 등 — 성과는 「정산 완료」 그대로, 지급 내역은 정산 관리에서(Y-14 · Z-8 ⑤)
    title = "정산이 확정됐어요"
    sub = "지급 내역은 정산 관리에서 확인해요"
  }

  // ── 조정 리워드 상자 ──
  const negRows: Array<{ label: ReactNode; value: ReactNode }> = []
  if (adj && adjusting) {
    negRows.push({
      label: originalRewardLabel,
      value: formatWon(adj.originalRewardAmount),
    })
    if (adj.myLatestAmount != null)
      negRows.push({
        label: `${brandName} 요청`,
        value: formatWon(adj.myLatestAmount),
      })
    if (adj.counterpartLatestAmount != null)
      negRows.push({
        label: `${showroom} 제안`,
        value: formatWon(adj.counterpartLatestAmount),
      })
  } else if (adj && agreed && adj.finalRewardAmount != null) {
    negRows.push(
      {
        label: originalRewardLabel,
        value: formatWon(adj.originalRewardAmount),
      },
      {
        label: "합의 반영",
        value: plus(adj.finalRewardAmount - adj.originalRewardAmount),
      },
      { label: "확정 리워드", value: formatWon(adj.finalRewardAmount) }
    )
  }

  // ── 정산액 ──
  const fixedFeeRow = contract.fixedFeeAmount != null && {
    label: "원고료(고정 지급) · 직접 지급",
    value: formatWon(contract.fixedFeeAmount),
  }
  let amount: ReactNode
  let amountRows: Array<{ label: ReactNode; value: ReactNode } | false> = []
  if (collecting || !settlement) {
    amount = <OffAmount>정산 후 확정</OffAmount>
    amountRows = [
      {
        label: "확정 거래액 · 예정",
        value: formatFigure(kpi.confirmedSales, "won"),
      },
      fixedFeeRow,
    ]
  } else if (payout.state === "NEGOTIATING") {
    amount = <OffAmount>협의 중</OffAmount>
    amountRows = [
      payout.original != null && {
        label: "원래 정산액",
        value: formatValue(payout.original, "won"),
      },
      {
        label: "확정 거래액",
        value: formatFigure(kpi.confirmedSales, "won"),
      },
      fixedFeeRow,
    ]
  } else {
    amount = formatFigure(payout, "won")
    const extra = b
      ? b.consumerDeliveryFee +
        b.reshipFee.amount +
        (b.returnDeductionFee?.amount ?? 0) +
        (b.freightAdjustment?.amount ?? 0)
      : 0
    amountRows = b
      ? [
          {
            label: "확정 거래액",
            value: formatWon(b.confirmedSalesAmount),
          },
          {
            label: agreed ? "리워드 · 합의 반영" : "리워드",
            value: minus(b.rewardAmount),
          },
          b.rewardVat.amount > 0 && {
            label: "리워드 부가세",
            value: minus(b.rewardVat.amount),
          },
          {
            label: "수수료",
            value: minus(b.pgFee.amount + b.platformFee.amount),
          },
          extra !== 0 && { label: "배송비 합계", value: plus(extra) },
          fixedFeeRow,
        ]
      : [fixedFeeRow]
  }

  // ── 진행 3단계 ──
  const settled = detail.stage === "SETTLED"
  const reviewMeta = agreed
    ? `${eventDay(accepted?.respondedAt)} 합의`
    : settled && detail.ordersClosedAt && detail.settlementConfirmedAt
      ? `${eventDay(detail.ordersClosedAt)}–${eventDay(detail.settlementConfirmedAt)}`
      : settlement?.reviewDueAt
        ? `${formatMonthDay(settlement.reviewDueAt)}까지`
        : "—"
  const steps: Array<{ label: string; meta: string; state: PanelStepState }> = [
    {
      label: "집계 중",
      meta: collecting
        ? openReturns > 0
          ? `반품 ${formatNumber(openReturns)}건 남음`
          : "주문 처리 중"
        : `${eventDay(detail.periodEnd)} 종료`,
      state: collecting ? "current" : "done",
    },
    {
      label: "정산 확인",
      meta: collecting
        ? "—"
        : adjusting
          ? `조정 협의${adj?.remainingBusinessDays != null ? ` · D-${adj.remainingBusinessDays}` : ""}`
          : reviewMeta,
      state: collecting ? "todo" : settled ? "done" : "current",
    },
    {
      label: "정산 완료",
      meta: !settled
        ? "—"
        : phase === "PAID"
          ? `${eventDay(settlement?.paidAt)} 지급`
          : detail.settlementConfirmedAt
            ? `${eventDay(detail.settlementConfirmedAt)} 확정`
            : "확정",
      state: settled ? "current" : "todo",
    },
  ]

  // ── 이력(최신이 위) ──
  const history: Array<{ label: string; at: string; time: number }> = []
  const push = (label: string, date: string | null | undefined) => {
    if (!date) return
    const at = parseServerDateTime(date)
    history.push({ label, at: at.format("MM.DD"), time: at.valueOf() })
  }
  // 조정이 있던 건은 집계 완료부터 적는다(D3 · D4)
  if (!adj)
    push(collecting ? "공구 종료 · 집계 시작" : "공구 종료", detail.periodEnd)
  // 조정 합의가 반영된 건은 합의 · 지급만 남긴다(D4)
  if (!collecting && !accepted)
    push("모든 주문 완료 · 집계 완료", detail.ordersClosedAt)
  if (settled && !adj)
    push("정산 자동 확정 · 요청 없음", detail.settlementConfirmedAt)
  const proposals = [...(adj?.proposals ?? [])].sort((x, y) => x.seq - y.seq)
  proposals.forEach((proposal, index) => {
    const who = proposal.mine ? brandName : showroom
    push(
      // 합의한 뒤에는 금액을 「조정 합의」 줄에만 적는다(D4)
      [
        `${who} ${index === 0 ? "정산 조정 요청" : "다른 금액 제안"}`,
        adjusting && formatWon(proposal.rewardAmount),
      ]
        .filter(Boolean)
        .join(" · "),
      proposal.proposedAt
    )
  })
  if (accepted && adj?.finalRewardAmount != null)
    push(
      `조정 합의 · ${formatWon(adj.finalRewardAmount)}`,
      accepted.respondedAt
    )
  if (phase === "PAID") push("지급 완료", settlement?.paidAt)
  history.sort((x, y) => y.time - x.time)

  const fine = collecting
    ? "「예정」 값은 반품 처리 결과에 따라 줄어들 수 있어요"
    : adjusting
      ? "동의 · 다른 금액 제안은 이슈에서만 할 수 있어요"
      : "원고료(고정 지급)는 브랜드가 직접 지급해 정산액에 들어가지 않아요 · 성과 보고서는 확정 수치를 PDF 문서로 받아요"

  return (
    <>
      <PanelCard>
        <PanelStatus title={title} sub={sub} />
        {negRows.length > 0 && <NegBox rows={negRows} />}
        <PanelAmount label="정산액" amount={amount} rows={amountRows} />
        <PanelSteps steps={steps} />
        <PanelActions>
          {adjusting && adj && (
            <Btn variant="primary" onClick={() => onOpenThread(adj.threadId)}>
              이슈 열기
            </Btn>
          )}
          <Btn
            variant={adjusting ? "secondary" : "primary"}
            disabled={!settlement}
            title={settlement ? undefined : "정산이 생기면 볼 수 있어요"}
            onClick={() =>
              settlement && onOpenSettlement(settlement.settlementId)
            }
          >
            정산 상세 보기
          </Btn>
          <Btn
            variant="secondary"
            disabled={!report.enabled}
            title={report.title}
            onClick={report.onClick}
          >
            ⭳ 성과 보고서 다운로드
          </Btn>
          {adj && !adjusting && (
            <Btn variant="secondary" onClick={() => onOpenThread(adj.threadId)}>
              이슈 기록 보기
            </Btn>
          )}
          <Btn variant="secondary" onClick={onOpenContract}>
            계약서 보기
          </Btn>
        </PanelActions>
        <PanelFine>{fine}</PanelFine>
      </PanelCard>
      <PanelHistory
        items={history.map(item => ({ label: item.label, at: item.at }))}
      />
    </>
  )
}
