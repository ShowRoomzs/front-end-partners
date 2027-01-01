import {
  DueBadge,
  PanelActions,
  PanelCard,
  PanelFine,
  PanelHistory,
  PanelQuietAction,
  PanelStatus,
  PanelSteps,
  type PanelStepState,
} from "@/common/components/DetailLayout/DetailLayout"
import {
  businessDaysText,
  usePolicyValues,
} from "@/common/hooks/usePolicyValues"
import Btn from "@/features/contracts/components/shared/Btn"
import { TERMINATION_PENDING_TEXT } from "@/features/contracts/constants/provisional"
import { HOLD_DUE_LABEL } from "@/features/contracts/constants/suspension"
import { formatNumber } from "@/features/contracts/utils/format"
import { OPEN_HOLD_STATUS } from "@/features/groupBuy/constants/suspension"
import { toPanelHistory } from "@/features/groupBuy/utils/history"
import {
  dDay,
  type Detail,
  ENDED_STAGE_LABEL,
  endedStage,
  isAdminClosure,
  isExposureSuspended,
  md,
  mdDate,
  mdwt,
  type SellingSituation,
} from "@/features/groupBuy/utils/view"
import type { SettlementDetail } from "@/features/settlement/types"
import { businessDday } from "@/features/settlement/utils/detail"
import { SuspensionBlockedTip } from "@/features/suspension"
import type { ComponentProps, ReactNode } from "react"

export interface GroupBuyPanelProps {
  detail: Detail
  situation: SellingSituation | null
  /** 종료 공구에 생긴 정산 — 없으면 null */
  settlement: SettlementDetail | null
  brandName: string
  /**
   * 내 계정 이용 정지(시안 15 S3a) — [기간 연장 요청]만 막는다(판매 기간을 늘리는 새 일).
   * 조기 마감 · 중단은 판매를 줄이는 쪽이라 그대로 둔다.
   */
  suspended: boolean
  isConfirmingStock: boolean
  onConfirmStock: () => void
  onOpenThread: () => void
  onOpenOperatorThread: () => void
  onOpenIssueThread: (threadId: number) => void
  onGoSales: () => void
  onGoSettlement: () => void
  onExtension: () => void
  onEarlyClose: () => void
  onSuspension: () => void
  onTermination: () => void
  onAppeal: () => void
}

interface PanelView {
  due?: { text: string; tone: ComponentProps<typeof DueBadge>["tone"] }
  title: string
  sub: string
  buttons: Array<ReactNode>
  quiet?: Array<{ label: string; onClick: () => void }>
  fine?: string
}

const CREATOR_THREAD_LABEL = "인플루언서 스레드 열기"

/**
 * 오른쪽 고정 패널(시안 09 rev.11 `.ck-side`) — 남은 날 → 상태 한 문장 → 단계 5 → 버튼 → 안내 · 그 아래 이력.
 * 버튼은 여기에만 있고 노출은 서버 `permissions`가 정한다. 정산 조정은 정산 관리에서만 한다.
 */
export default function GroupBuyPanel(props: GroupBuyPanelProps) {
  const { detail, settlement, brandName } = props
  const { data: policy } = usePolicyValues()
  const view = readView({
    ...props,
    reviewDaysText: businessDaysText(policy?.settlementReviewBusinessDays),
  })
  const buttons = view.buttons.filter(Boolean)
  const quiet = view.quiet ?? []

  return (
    <>
      <PanelCard>
        <PanelStatus
          due={
            view.due && (
              <DueBadge tone={view.due.tone}>{view.due.text}</DueBadge>
            )
          }
          title={view.title}
          sub={view.sub}
        />
        <PanelSteps
          steps={withReviewStep(detail, lifecycleSteps(detail, settlement))}
        />
        {(buttons.length > 0 || quiet.length > 0) && (
          <PanelActions>
            {buttons}
            {quiet.length > 0 && (
              <div className="flex gap-3.5">
                {quiet.map(action => (
                  <PanelQuietAction key={action.label} onClick={action.onClick}>
                    {action.label}
                  </PanelQuietAction>
                ))}
              </div>
            )}
          </PanelActions>
        )}
        {view.fine && <PanelFine>{view.fine}</PanelFine>}
      </PanelCard>
      <PanelHistory items={toPanelHistory(detail, brandName, settlement)} />
    </>
  )
}

/* ─────────────── 단계 ─────────────── */

type Step = { label: string; meta?: string; state: PanelStepState }

/** 준비 중 → 준비 완료 → 판매 중 → 종료 → 정산 완료 — 중단 예정 · 중단 · 해지는 그 자리를 바꾼다 */
function lifecycleSteps(
  detail: Detail,
  settlement: SettlementDetail | null
): Array<Step> {
  const { groupBuy, timeline, afterEnd, readiness } = detail
  const days = `${timeline.elapsedDays} / ${timeline.totalDays}일`
  const steps = (states: Array<PanelStepState>): Array<Step> => [
    { label: "준비 중", meta: mdDate(groupBuy.createdAt), state: states[0] },
    { label: "준비 완료", meta: mdDate(groupBuy.readyAt), state: states[1] },
    { label: "판매 중", meta: mdDate(timeline.startAt), state: states[2] },
    { label: "종료", meta: mdDate(timeline.endAt), state: states[3] },
    { label: "정산 완료", meta: "확정 후", state: states[4] },
  ]
  const isEarly = groupBuy.closeType === "EARLY_CLOSED"
  const endedOn = mdDate(groupBuy.endedAt ?? timeline.endAt)

  switch (groupBuy.status) {
    case "PREPARING": {
      const list = steps(["current", "todo", "todo", "todo", "todo"])
      const gates = readiness?.gates ?? []
      list[0].meta = `${gates.filter(gate => gate.done).length} / ${gates.length}`
      return list
    }
    case "READY":
      return steps(["done", "current", "todo", "todo", "todo"])
    case "SUSPENSION_SCHEDULED": {
      const [preparing, ready] = steps(["done", "done", "done", "todo", "todo"])
      return [
        preparing,
        ready,
        { label: "판매 중", meta: days, state: "done" },
        {
          label: "중단 예정",
          meta: md(detail.adminSuspension?.executeScheduledAt),
          state: "current",
        },
        { label: "종료", meta: "중단", state: "todo" },
      ]
    }
    case "ENDED": {
      const list = steps(["done", "done", "done", "current", "todo"])
      list[2].meta = days
      const stage = endedStage(settlement)
      list[3].meta =
        isEarly && stage === "closing"
          ? `${endedOn} 조기 마감`
          : ENDED_STAGE_LABEL[stage]
      return list
    }
    case "SETTLED": {
      const list = steps(["done", "done", "done", "done", "current"])
      list[2].meta = days
      list[3].meta = isEarly ? `${endedOn} 조기 마감` : endedOn
      list[4].meta = mdDate(afterEnd?.settledAt)
      return list
    }
    case "SUSPENDED": {
      const [preparing, ready] = steps([
        "done",
        groupBuy.readyAt ? "done" : "skipped",
        "done",
        "todo",
        "todo",
      ])
      return [
        preparing,
        ready,
        groupBuy.openedAt
          ? { label: "판매 중", meta: days, state: "done" }
          : { label: "판매 중", meta: "—", state: "skipped" },
        {
          label: "중단",
          meta: `${endedOn}${isAdminClosure(detail) ? " 운영팀 결정" : ""}`,
          state: "stopped",
        },
        { label: "정산 완료", meta: "—", state: "skipped" },
      ]
    }
    case "TERMINATED": {
      const [preparing, ready] = steps([
        "done",
        groupBuy.readyAt ? "done" : "skipped",
        "todo",
        "todo",
        "todo",
      ])
      return [
        preparing,
        ready,
        { label: "해지", meta: endedOn, state: "stopped" },
        { label: "정산 완료", meta: "—", state: "skipped" },
      ]
    }
    default: {
      const list = steps(["done", "done", "current", "todo", "todo"])
      list[2].meta = days
      return list
    }
  }
}

/**
 * 내가 보낸 요청(중단 · 조기 마감 · 해지)을 운영팀이 검토하는 동안 지금 단계 다음에 한 줄을 더한다(AK-129).
 * 시안 B3r은 준비 완료를 끝난 단계로 두고, B4a · B4g는 판매 중을 지금 단계로 그대로 둔다.
 * 인플루언서가 보낸 중단 요청(B4f)은 시안에 단계가 없다.
 */
function withReviewStep(detail: Detail, steps: Array<Step>): Array<Step> {
  const { terminationRequest, activeRequest, groupBuy } = detail
  const current = steps.findIndex(step => step.state === "current")
  if (current < 0) {
    return steps
  }
  const review =
    terminationRequest?.status === "PENDING"
      ? { name: "해지", at: terminationRequest.requestedAt }
      : activeRequest?.requesterType === "SELLER"
        ? {
            name: activeRequest.type === "SUSPEND" ? "중단" : "조기 마감",
            at: activeRequest.requestedAt,
          }
        : null
  if (!review) {
    return steps
  }
  return steps.flatMap((step, index) =>
    index === current
      ? [
          groupBuy.status === "READY"
            ? { ...step, state: "done" as const }
            : step,
          {
            label: `${review.name} 요청 검토 중`,
            meta: mdDate(review.at),
            state: "current" as const,
          },
        ]
      : [step]
  )
}

/* ─────────────── 문장 · 버튼 ─────────────── */

/** 확인 기간은 서버 정책값이라 컴포넌트에서 읽어 넘긴다 */
type PanelViewProps = GroupBuyPanelProps & { reviewDaysText: string }

function readView(props: PanelViewProps): PanelView {
  switch (props.detail.groupBuy.status) {
    case "PREPARING":
    case "READY":
      return beforeOpenView(props)
    case "IN_PROGRESS":
    case "SUSPENSION_SCHEDULED":
      return sellingView(props)
    case "ENDED":
      return endedView(props)
    case "SETTLED":
      return {
        due: { text: "완료", tone: "muted" },
        title: "정산이 완료됐어요",
        sub: `${mdDate(props.detail.afterEnd?.settledAt)} 이체 완료 · 지급 명세는 정산 관리에서 봐요`,
        buttons: [
          <Btn key="settlement" onClick={props.onGoSettlement}>
            정산 관리에서 보기 ↗
          </Btn>,
        ],
        fine: "이 화면에서 할 일은 없어요",
      }
    case "SUSPENDED":
      return suspendedView(props)
    default:
      return {
        due: { text: "해지", tone: "muted" },
        title: "계약이 해지돼 공구가 열리지 않았어요",
        sub: "판매가 시작되지 않아 주문 환불과 정산은 없어요",
        buttons: [threadButton(props)],
        fine: "해지된 공구는 되돌릴 수 없어요 · 다시 하려면 새 계약을 작성해요",
      }
  }
}

function threadButton(
  { detail, onOpenThread }: GroupBuyPanelProps,
  primary = false,
  label = CREATOR_THREAD_LABEL
) {
  return (
    detail.permissions.canOpenPairThread && (
      <Btn
        key="thread"
        variant={primary ? "primary" : "secondary"}
        onClick={onOpenThread}
      >
        {label}
      </Btn>
    )
  )
}

function salesButton(
  { onGoSales }: GroupBuyPanelProps,
  primary = true,
  label = "판매 관리에서 주문 처리 ↗"
) {
  return (
    <Btn
      key="sales"
      variant={primary ? "primary" : "secondary"}
      onClick={onGoSales}
    >
      {label}
    </Btn>
  )
}

/** 남은 날 배지 — 0일은 「D-day」 · 모르면(지났으면) 배지를 두지 않는다 */
function daysDue(
  days: number | null,
  tone: NonNullable<PanelView["due"]>["tone"]
): PanelView["due"] {
  return days === null
    ? undefined
    : { text: days <= 0 ? "D-day" : `D-${days}`, tone }
}

/** B1 · B2 · B2a · B3 · B3r · 15 R2 */
function beforeOpenView(props: GroupBuyPanelProps): PanelView {
  const { detail } = props
  const { groupBuy, timeline, post, permissions, activeRequest } = detail
  const days = timeline.daysUntilStart
  const isReady = groupBuy.status === "READY"

  if (detail.terminationRequest?.status === "PENDING") {
    return {
      due: daysDue(days, "info"),
      title: TERMINATION_PENDING_TEXT.title,
      sub: TERMINATION_PENDING_TEXT.sub,
      buttons: [threadButton(props)],
      fine: TERMINATION_PENDING_TEXT.locked,
    }
  }

  const canTerminate = permissions.canRequestTermination === true
  const quiet = canTerminate
    ? [{ label: "해지 요청", onClick: props.onTermination }]
    : []
  const lockedFine = canTerminate
    ? "시작 전에는 기간 · 조건을 바꿀 수 없어요 · 공구를 열기 전에 종료해야 하면 「해지 요청」 · 운영팀이 상대 의사를 확인해 처리해요"
    : "시작 전에는 기간 · 조건을 바꿀 수 없어요"
  const readyFine = canTerminate
    ? "기간은 시작 전에 바꿀 수 없어요 · 시작 전 종료는 해지(운영팀 검토)로 하고, 주문 환불은 없으며 이미 지급한 원고료(고정 지급)는 SHOWROOMZ가 회수하지 않아요"
    : "기간은 시작 전에 바꿀 수 없어요"
  const stockButton = permissions.canConfirmStock && (
    <Btn
      key="stock"
      variant="primary"
      isLoading={props.isConfirmingStock}
      onClick={props.onConfirmStock}
    >
      최소 물량 확보 완료
    </Btn>
  )

  const hold = detail.sanctionHold
  if (hold) {
    const isMine = hold.kind === "MINE"
    return {
      due: { text: HOLD_DUE_LABEL, tone: isMine ? "warning" : "muted" },
      ...OPEN_HOLD_STATUS[isMine ? "mine" : "counterparty"],
      buttons: [stockButton, threadButton(props)],
      quiet,
      fine: isReady ? readyFine : lockedFine,
    }
  }

  if (activeRequest) {
    return {
      due: daysDue(days, "info"),
      title: "중단 요청을 검토하고 있어요",
      sub: `반려되면 ${mdwt(timeline.startAt)}에 그대로 열려요`,
      buttons: [threadButton(props)],
      fine: "중단 요청은 취소할 수 없어요 · 운영팀 판단이 나올 때까지 할 수 있는 일은 없어요",
    }
  }

  if (isReady) {
    // 준비완료에서도 운영팀이 노출을 중지할 수 있다 — 그대로 시작되면 소비자에게 보이지 않는다
    if (isExposureSuspended(post.status)) {
      return {
        due: daysDue(days, "warning"),
        title: "게시물이 노출 중지됐어요",
        sub: `${mdwt(timeline.startAt)}에 그대로 열리지만 소비자에게 게시물이 보이지 않아요`,
        buttons: [threadButton(props, true, "인플루언서 스레드에서 확인")],
        quiet,
        fine: "게시물은 인플루언서만 고칠 수 있어요 · 고치면 운영팀이 확인하고 노출 중지를 풀어요",
      }
    }
    return {
      due: daysDue(days, "info"),
      title: "시작을 기다리고 있어요",
      sub: `${mdwt(timeline.startAt)}에 자동으로 열려요`,
      buttons: [threadButton(props)],
      quiet,
      fine: readyFine,
    }
  }

  if (post.status === "REJECTED") {
    return {
      due: daysDue(days, "warning"),
      title: "게시물이 반려돼 준비가 멈췄어요",
      sub: "인플루언서가 고쳐서 다시 올려야 진행돼요",
      buttons: [stockButton, threadButton(props, !stockButton)],
      quiet,
      fine: "게시물은 인플루언서만 고칠 수 있어요 · 시작일이 가까우면 스레드에서 재등록을 요청해 주세요",
    }
  }

  const isDone = (key: string) =>
    detail.readiness?.gates.some(gate => gate.key === key && gate.done)
  if (!isDone("STOCK_CONFIRMED")) {
    return {
      due: daysDue(days, "warning"),
      title: "최소 물량 확보를 확인해 주세요",
      sub: "옵션별 계약 물량을 준비했다면 [최소 물량 확보 완료]를 눌러 주세요",
      buttons: [stockButton, threadButton(props)],
      quiet,
      fine: lockedFine,
    }
  }
  if (!isDone("POST_SUBMITTED")) {
    return {
      due: daysDue(days, "info"),
      title: "인플루언서 게시물을 기다리고 있어요",
      sub: "내가 할 일은 없어요 · 등록되면 운영팀이 오픈을 검토해요",
      buttons: [threadButton(props)],
      quiet,
      fine: lockedFine,
    }
  }
  return {
    due: daysDue(days, "info"),
    title: "운영팀이 게시물을 검토하고 있어요",
    sub: "내가 할 일은 없어요 · 승인되면 준비 완료로 바뀌고 알림을 받아요",
    buttons: [threadButton(props)],
    quiet,
    fine: "반려되면 사유와 함께 게시물 수정 요청이 인플루언서에게 전달돼요",
  }
}

/** B4 ~ B4j */
function sellingView(props: GroupBuyPanelProps): PanelView {
  const { detail, situation } = props
  const { timeline, permissions, orderClosure, extension, adminSuspension } =
    detail
  const days = timeline.daysUntilEnd
  const end = mdwt(timeline.endAt)
  const unclosed = orderClosure
    ? ` · 남은 주문 ${formatNumber(orderClosure.unclosedCount)}건`
    : ""

  if (situation?.kind === "notice") {
    const appeal = adminSuspension?.appeal
    const dday = dDay(adminSuspension?.appealDeadlineAt)
    const canAppeal = permissions.canSubmitAppeal
    return {
      due: dday && !appeal ? { text: dday, tone: "warning" } : undefined,
      title: appeal
        ? "의견을 냈어요"
        : canAppeal
          ? "의견을 낼 수 있어요"
          : "의견 제출 기한이 지났어요",
      sub: appeal
        ? "운영팀이 검토해 철회하거나 중단해요 · 중단 전까지 계속 팔려요"
        : canAppeal
          ? `${mdwt(adminSuspension?.appealDeadlineAt)}까지 · 중단 전까지 계속 팔려요`
          : "기존 자료로 판정돼요 · 중단 전까지 계속 팔려요",
      buttons: [
        canAppeal && (
          <Btn key="appeal" variant="primary" onClick={props.onAppeal}>
            의견 제출
          </Btn>
        ),
        salesButton(props, !canAppeal),
      ],
      fine: appeal
        ? `${md(appeal.submittedAt)}에 냈어요 · 낸 뒤에는 고칠 수 없어요 · 중단되면 게시물이 바로 내려가고 다시 열 수 없어요(제17조⑤)`
        : "기한 안에 내지 않으면 기존 자료로 최종 판정돼요(제17조④) · 의견이 타당하면 철회될 수 있어요 · 중단되면 게시물이 바로 내려가고 다시 열 수 없어요(제17조⑤)",
    }
  }

  if (isExposureSuspended(detail.post.status)) {
    return {
      due: daysDue(days, "warning"),
      title: "게시물이 노출 중지됐어요",
      sub: `공구는 판매 중 · ${end} 종료${unclosed}`,
      buttons: [
        salesButton(props),
        threadButton(props, false, "인플루언서 스레드에서 확인"),
      ],
      fine: "기간 연장 · 조기 마감 · 중단 요청은 노출 중지가 풀린 뒤에 할 수 있어요",
    }
  }

  // 정지 중에는 서버가 canRequestExtension을 false로 내린다 — 버튼이 사라지지 않게 끈 채로 둔다
  const isExtensionBlocked =
    (props.suspended || !!permissions.suspensionBlockedMessage) &&
    extension.status === null &&
    detail.activeRequest === null
  const extensionButton = (permissions.canRequestExtension ||
    isExtensionBlocked) && (
    <SuspensionBlockedTip
      key="extension"
      blocked={isExtensionBlocked}
      placement="left"
      className="flex"
    >
      <Btn
        className="w-full"
        disabled={isExtensionBlocked}
        onClick={props.onExtension}
      >
        기간 연장 요청
      </Btn>
    </SuspensionBlockedTip>
  )
  const rejectedType =
    situation?.kind === "decisionRejected" ? situation.type : null
  const quiet = [
    permissions.canRequestEarlyClose && {
      label:
        rejectedType === "EARLY_CLOSE" ? "조기 마감 재요청" : "조기 마감 요청",
      onClick: props.onEarlyClose,
    },
    permissions.canRequestSuspension && {
      label: rejectedType === "SUSPEND" ? "중단 재요청" : "공구 중단 요청",
      onClick: props.onSuspension,
    },
  ].filter(action => action !== false)
  // 반려된 요청의 재요청은 오른쪽에 둔다(시안 B4b · B4h)
  if (rejectedType === "EARLY_CLOSE") quiet.reverse()
  const base = {
    buttons: [salesButton(props), extensionButton, threadButton(props)],
    quiet,
  }

  switch (situation?.kind) {
    case "myRequest":
      return situation.type === "EARLY_CLOSE"
        ? {
            ...base,
            due: daysDue(days, "info"),
            title: "조기 마감 요청을 검토하고 있어요",
            sub: "승인되면 종료로 바뀌고 받은 주문은 그대로 배송 · 정산돼요 · 환불 없음",
            fine: "조기 마감 요청은 취소할 수 없어요 · 반려되면 원래 종료일까지 진행돼요",
          }
        : {
            ...base,
            due: daysDue(days, "info"),
            title: "중단 요청을 검토하고 있어요",
            sub: "검토 중에도 공구는 계속 팔려요 — 배송을 멈추지 마세요",
            fine: "중단 요청은 취소할 수 없어요 · 반려되면 원래 일정대로 종료돼요",
          }
    case "theirRequest":
      return {
        ...base,
        due: daysDue(days, "info"),
        title: "인플루언서가 중단을 요청했어요",
        sub: "운영팀 검토 중에도 계속 팔려요 — 배송을 멈추지 마세요",
        fine: "상대가 보낸 요청은 내가 취소할 수 없어요 · 이견이 있으면 스레드에서 이야기해 주세요",
      }
    case "decisionRejected": {
      const isEarly = situation.type === "EARLY_CLOSE"
      return {
        ...base,
        due: daysDue(days, "danger"),
        title: `${isEarly ? "조기 마감" : "중단"} 요청이 반려됐어요`,
        sub: `${end}까지 그대로 판매해요 · 신규 주문도 계속 받아요`,
        fine: isEarly
          ? "사유를 보완해 다시 요청할 수 있어요 · 조기 마감 · 중단은 운영팀 검토, 연장은 인플루언서 수락"
          : "사유를 보완해 다시 요청할 수 있어요 · 재고 소진은 중단이 아니라 조기 마감이에요",
      }
    }
    case "extensionPending":
      return {
        ...base,
        due: daysDue(days, "info"),
        title: "연장 수락을 기다리고 있어요",
        sub: `응답이 없으면 ${end}에 원래대로 종료돼요 · 연장을 전제로 재고를 준비하지 마세요`,
        fine: "연장 요청이 진행 중이라 추가 연장 요청은 보낼 수 없어요",
      }
    case "extensionAccepted":
      return {
        ...base,
        due: daysDue(days, "info"),
        title: `연장돼 ${mdDate(timeline.endAt)}까지 판매해요`,
        sub: `늘어난 ${extension.days ?? "—"}일치 재고와 배송 여력을 확인해 주세요${unclosed}`,
        fine: "연장은 공구당 1회라 더 늘리려면 이 공구가 종료된 뒤 새 계약을 작성해요",
      }
    case "extensionRejected":
      return {
        ...base,
        due: daysDue(days, "warning"),
        title: "원래 일정대로 판매해요",
        sub: `${end} 종료${unclosed}`,
        fine: "연장 요청은 공구당 1회라 다시 보낼 수 없어요 · 더 팔려면 이 공구가 종료된 뒤 새 계약을 작성해요",
      }
    default:
      return {
        ...base,
        due: daysDue(days, "warning"),
        title: "판매 중이에요",
        sub: `${end} 종료${unclosed}`,
        fine: "연장은 인플루언서 수락 · 조기 마감(재고 소진 등 정상 종료)과 중단(하자 · 분쟁)은 운영팀 검토 뒤 처리돼요 · 기간 단축은 없어요",
      }
  }
}

/** B5 · B5a · B5d · B5f */
function endedView(props: PanelViewProps): PanelView {
  const { detail, settlement } = props
  const { orderClosure, afterEnd, groupBuy } = detail
  const settlementButton = (primary: boolean, label: string) => (
    <Btn
      key="settlement"
      variant={primary ? "primary" : "secondary"}
      onClick={props.onGoSettlement}
    >
      {label}
    </Btn>
  )
  // 폐기(rev.5) 전에 공구에서 바로 연 이슈가 남아 있으면 그 스레드로 갈 길만 둔다
  const openIssue = afterEnd?.openIssue
  const legacyIssueButton = typeof openIssue?.threadId === "number" && (
    <Btn
      key="issue"
      onClick={() => props.onOpenIssueThread(openIssue.threadId!)}
    >
      이슈로 이동
    </Btn>
  )

  switch (endedStage(settlement)) {
    case "reviewing": {
      const dday = dDay(settlement?.dates.reviewDueAt)
      return {
        due: dday ? { text: dday, tone: "info" } : undefined,
        title: "정산 확인 기간이에요",
        sub: "금액은 정산 관리에서 확인하고, 다르면 거기서 조정을 요청해요",
        buttons: [
          settlementButton(true, "정산 관리에서 확인 ↗"),
          legacyIssueButton,
          threadButton(props),
        ],
        fine: "공구 화면에서는 정산 금액을 계산하거나 조정하지 않아요 · 같은 행동은 정산 관리 한 곳에서만 해요",
      }
    }
    case "adjusting": {
      const adjustment = settlement?.adjustment
      const dday = businessDday(adjustment?.remainingBusinessDays ?? null)
      return {
        due: dday ? { text: dday, tone: "warning" } : undefined,
        title: "정산이 보류됐어요",
        sub: `${adjustment?.requesterType === "SELLER" ? "내가" : "인플루언서가"} 조정을 요청했어요 · 이슈에서 협의해 주세요`,
        buttons: [
          adjustment && (
            <Btn
              key="issue"
              variant="primary"
              onClick={() => props.onOpenIssueThread(adjustment.threadId)}
            >
              이슈로 이동
            </Btn>
          ),
          settlementButton(!adjustment, "정산 관리에서 보기 ↗"),
        ],
        fine: adjustment
          ? `${mdDate(adjustment.deadlineAt)}까지 합의가 없으면 원래 금액으로 확정돼요`
          : undefined,
      }
    }
    case "confirmed":
      return {
        title: "정산 금액이 확정됐어요",
        sub: `${settlement?.statusLabel ?? ""} · 지급 명세는 정산 관리에서 봐요`,
        buttons: [
          settlementButton(true, "정산 관리에서 보기 ↗"),
          legacyIssueButton,
          threadButton(props),
        ],
      }
    default: {
      const unclosed = orderClosure?.unclosedCount
      const isEarly = groupBuy.closeType === "EARLY_CLOSED"
      if (unclosed === 0) {
        return {
          title: "주문이 모두 끝났어요",
          sub: "정산이 만들어지면 정산 관리에서 금액을 확인해요",
          buttons: [
            settlementButton(false, "정산 관리에서 보기 ↗"),
            legacyIssueButton,
            threadButton(props),
          ],
          fine: "공구는 다시 열 수 없어요",
        }
      }
      return {
        due:
          unclosed === undefined
            ? undefined
            : { text: `${formatNumber(unclosed)}건`, tone: "warning" },
        title: "남은 주문을 처리해 주세요",
        sub: isEarly
          ? "조기 마감으로 종료됐어요 · 받은 주문은 그대로 배송 · 정산돼요"
          : "배송 · 반품 · 교환이 모두 완료되면 정산이 만들어져요",
        buttons: [
          salesButton(props, true, "판매 관리에서 처리 ↗"),
          legacyIssueButton,
          threadButton(props),
        ],
        fine: `금액이 다르면 정산이 만들어진 뒤 정산 관리의 확인 기간(${props.reviewDaysText})에 조정을 요청해요 · 공구는 다시 열 수 없어요`,
      }
    }
  }
}

/** B7 · B7a */
function suspendedView(props: GroupBuyPanelProps): PanelView {
  const { detail } = props
  if (!isAdminClosure(detail)) {
    return {
      due: { text: "중단", tone: "danger" },
      title: "공구가 중단됐어요",
      sub: "신규 주문은 받지 않아요 · 받은 주문의 배송 · 환불은 계속 처리해 주세요",
      buttons: [salesButton(props), threadButton(props)],
      fine: "중단된 공구는 되돌릴 수 없어요 · 다시 하려면 새 계약을 작성해요 · 이미 지급한 원고료(고정 지급)는 SHOWROOMZ가 회수하지 않아요",
    }
  }
  const unclosed = detail.orderClosure?.unclosedCount
  return {
    due: { text: "운영팀 결정", tone: "danger" },
    title: "운영팀이 중단했어요",
    sub: `받은 주문의 배송 · 환불은 계속 처리해 주세요${unclosed === undefined ? "" : ` · 남은 주문 ${formatNumber(unclosed)}건`}`,
    buttons: [
      salesButton(props),
      <Btn key="operator" onClick={props.onOpenOperatorThread}>
        운영팀 스레드에서 이의 제기
      </Btn>,
    ],
    fine:
      detail.closure?.source === "ADMIN_EMERGENCY"
        ? "긴급 중단이라 중단 예고 없이 중단됐어요(제17조③) · 되돌릴 수 없고, 고쳐서 다시 하려면 새 계약을 작성해요"
        : "되돌릴 수 없어요 · 고쳐서 다시 하려면 새 계약을 작성해요",
  }
}
