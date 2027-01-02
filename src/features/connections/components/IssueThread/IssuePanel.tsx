import {
  DueBadge,
  PanelActions,
  PanelAmount,
  PanelFine,
  PanelStatus,
  PanelSteps,
  type PanelStepState,
} from "@/common/components/DetailLayout/DetailLayout"
import { parseServerDateTime } from "@/common/utils/formatDate"
import {
  COUNTERPART_LABEL,
  proposalTitle,
} from "@/features/connections/components/IssueThread/issueView"
import type { AdjustmentResponse } from "@/features/connections/components/IssueThread/SystemCard"
import { VIEWER_PARTY } from "@/features/connections/constants/params"
import type { AdjustmentView } from "@/features/connections/services/adjustmentService"
import { formatWon } from "@/features/connections/utils/format"
import Btn from "@/features/contracts/components/shared/Btn"
import type { ReactNode } from "react"

/** 「+180,000원」 · 「−90,000원」 · 「없음」 */
const signedWon = (delta: number) =>
  delta === 0 ? "없음" : `${delta > 0 ? "+" : "−"}${formatWon(Math.abs(delta))}`

const md = (date: string | null) =>
  date ? parseServerDateTime(date).format("MM.DD") : "—"

interface IssuePanelProps {
  view: AdjustmentView
  /** 「합의 기한 D-1 안내」가 나간 시각 — 대화에 남은 기록에서 읽는다(없으면 이력에 적지 않는다) */
  deadlineNoticeAt: string | null
  /** 정산이 만들어진 시각 — 정산 상세의 `dates.createdAt`(아직 못 읽었으면 null) */
  settlementCreatedAt: string | null
  isResponding: boolean
  onRespond: (response: AdjustmentResponse, proposalId: number) => void
  onOpenSettlement: () => void
}

/** 상태 한 문장 · D-N(시안 T1 ~ T4) */
function statusOf(view: AdjustmentView): {
  due?: ReactNode
  title: string
  sub: string
} {
  const latest = view.latestProposal
  const deadline = md(view.deadlineAt)
  const requesterIsMe = view.requesterType === VIEWER_PARTY

  if (view.status === "AGREED") {
    const accepted = view.proposals.find(
      proposal => proposal.status === "ACCEPTED"
    )
    const result = !accepted
      ? "양측 합의"
      : accepted.proposerType === VIEWER_PARTY
        ? `${proposalTitle(accepted)}에 ${COUNTERPART_LABEL} 동의`
        : `${proposalTitle(accepted)}에 내가 동의`
    return {
      due: <DueBadge tone="success">완료</DueBadge>,
      title: "합의가 완료됐어요",
      sub: `${md(view.closedAt)} ${result} · 정산 관리에 바로 반영됐어요`,
    }
  }
  if (view.status === "EXPIRED") {
    return {
      due: <DueBadge tone="muted">종료</DueBadge>,
      title: "기한이 지나 원래 금액으로 확정됐어요",
      sub: `${parseServerDateTime(view.deadlineAt).format("MM.DD HH:mm")}까지 합의 없음 · 정산 관리에 바로 반영됐어요`,
    }
  }
  if (view.status === "WITHDRAWN") {
    return {
      due: <DueBadge tone="muted">종료</DueBadge>,
      title: "요청이 철회돼 원래 금액으로 확정됐어요",
      sub: `${md(view.closedAt)} ${requesterIsMe ? "내가" : `${COUNTERPART_LABEL}가`} 요청을 철회 · 정산 관리에 바로 반영됐어요`,
    }
  }

  const isMyTurn = view.turn === "MY_TURN"
  const days = view.remainingBusinessDays
  return {
    due:
      days === null ? undefined : (
        <DueBadge tone={isMyTurn ? "warning" : "info"}>D-{days}</DueBadge>
      ),
    title: isMyTurn
      ? `${proposalTitle(latest)}에 답해 주세요`
      : view.turn === "THEIR_TURN"
        ? `${COUNTERPART_LABEL} 응답을 기다리고 있어요`
        : "협의 중이에요",
    sub: `${deadline}까지 합의가 없으면 원래 금액으로 확정돼요`,
  }
}

function stepsOf(
  view: AdjustmentView
): Array<{ label: string; meta: string; state: PanelStepState }> {
  const isOpen = view.status === "OPEN"
  const talked = isOpen
    ? `${md(view.deadlineAt)}까지`
    : view.status === "EXPIRED"
      ? md(view.deadlineAt)
      : md(view.proposals.at(-1)?.proposedAt ?? view.openedAt)
  return [
    { label: "조정 요청", meta: md(view.openedAt), state: "done" },
    { label: "협의", meta: talked, state: isOpen ? "current" : "done" },
    {
      label: "확정",
      meta: isOpen ? "—" : md(view.closedAt),
      state: isOpen ? "todo" : "done",
    },
  ]
}

/** 이력 — 최신이 위 */
function historyOf(
  view: AdjustmentView,
  deadlineNoticeAt: string | null,
  settlementCreatedAt: string | null
) {
  const items = view.proposals.map(proposal => ({
    label: `${proposalTitle(proposal, true)} ${formatWon(proposal.rewardAmount)}`,
    at: proposal.proposedAt,
  }))
  if (deadlineNoticeAt) {
    items.push({ label: "합의 기한 D-1 안내", at: deadlineNoticeAt })
  }
  if (settlementCreatedAt) {
    items.push({ label: "정산 생성", at: settlementCreatedAt })
  }
  if (view.closedAt && view.status !== "OPEN") {
    items.push({
      label:
        view.status === "AGREED"
          ? `합의 완료 · ${formatWon(finalAmountOf(view))}`
          : view.status === "EXPIRED"
            ? "기한 만료 · 원래 금액 확정"
            : "요청 철회 · 원래 금액 확정",
      at: view.closedAt,
    })
  }
  return items.sort(
    (a, b) =>
      parseServerDateTime(b.at).valueOf() - parseServerDateTime(a.at).valueOf()
  )
}

const finalAmountOf = (view: AdjustmentView) =>
  view.finalRewardAmount ?? view.agreedRewardAmount ?? view.originalRewardAmount

/**
 * 이슈 오른쪽 패널(시안 14 rev.11 T1 ~ T4 · 300px) — 정산 상세와 같은 모양.
 * 상태 문장(D-N) · 금액 · 사유 · 단계(조정 요청 → 협의 → 확정) · 버튼 · 이력.
 *
 * 응답 버튼은 이 패널에만 있다 — 내 차례 = [{금액}에 동의] · [다른 금액 제안], 내가 요청 = [요청 철회],
 * 종료 = [정산 상세 보기]. 버튼 권한 · 차례는 전부 서버 값이다.
 */
export default function IssuePanel(props: IssuePanelProps) {
  const {
    view,
    deadlineNoticeAt,
    settlementCreatedAt,
    isResponding,
    onRespond,
    onOpenSettlement,
  } = props
  const latest = view.latestProposal
  const original = view.originalRewardAmount
  const isOpen = view.status === "OPEN"
  const final = finalAmountOf(view)
  const { canAccept, canCounter, canWithdraw } = view.permissions
  const canAnswer = isOpen && (canAccept || canCounter)

  return (
    <aside
      aria-label="정산 조정 상태"
      className="w-[300px] shrink-0 overflow-y-auto border-l border-sz-n-200 bg-white p-[18px] max-xl:max-h-[45%] max-xl:w-full max-xl:border-b max-xl:border-l-0"
    >
      <PanelStatus {...statusOf(view)} />

      <PanelAmount
        compact
        label={isOpen ? `${proposalTitle(latest)} · 리워드` : "확정 리워드"}
        amount={formatWon(isOpen ? latest.rewardAmount : final)}
        rows={[
          { label: "원래 리워드", value: formatWon(original) },
          isOpen
            ? latest.rewardAmount !== original && {
                label: latest.rewardAmount > original ? "증액" : "감액",
                value: signedWon(latest.rewardAmount - original),
              }
            : { label: "변경", value: signedWon(final - original) },
        ]}
      />

      {isOpen && latest.reason && (
        <div className="mt-2.5 rounded-[6px] bg-sz-n-50 px-3 py-2.5 text-[12px] leading-[1.6] whitespace-pre-wrap text-sz-n-900">
          <span className="mb-0.5 block text-[11px] text-sz-n-500">사유</span>
          {latest.reason}
        </div>
      )}

      {/* 좁은 창에서는 버튼이 스크롤 아래로 숨지 않게 단계를 접는다 — 기한은 위 문장에, 날짜는 이력에 있다 */}
      <div className="max-xl:hidden">
        <PanelSteps steps={stepsOf(view)} />
      </div>

      {canAnswer && (
        <>
          <PanelActions>
            {canAccept && (
              <Btn
                variant="primary"
                disabled={isResponding}
                onClick={() => onRespond("ACCEPT", latest.proposalId)}
              >
                {formatWon(latest.rewardAmount)}에 동의
              </Btn>
            )}
            {canCounter && (
              <Btn
                variant="secondary"
                disabled={isResponding}
                onClick={() => onRespond("COUNTER", latest.proposalId)}
              >
                다른 금액 제안
              </Btn>
            )}
          </PanelActions>
          <PanelFine>
            동의하면 금액이 바로 바뀌고 보류가 풀려요 · 동의하지 않으면 대화로
            의견을 남겨 주세요
          </PanelFine>
        </>
      )}

      {isOpen && canWithdraw === true && (
        <>
          <PanelActions>
            <Btn
              variant="secondary"
              disabled={isResponding}
              onClick={() => onRespond("WITHDRAW", latest.proposalId)}
            >
              요청 철회
            </Btn>
          </PanelActions>
          <PanelFine>
            철회하면 원래 금액으로 바로 확정되고 보류가 풀려요 · 같은 사안으로
            다시 요청할 수 없어요
          </PanelFine>
        </>
      )}

      {!isOpen && (
        <PanelActions>
          <Btn variant="secondary" onClick={onOpenSettlement}>
            정산 상세 보기
          </Btn>
        </PanelActions>
      )}

      <div className="pt-4 pb-2 text-[11px] font-semibold tracking-[.2px] text-sz-n-500">
        이력
      </div>
      <ul className="m-0 mt-2 list-none p-0">
        {historyOf(view, deadlineNoticeAt, settlementCreatedAt).map(
          (item, index) => (
            <li
              key={index}
              className="flex justify-between gap-3 border-b border-sz-n-100 py-[7px] text-[12px] last:border-b-0"
            >
              <b className="font-medium text-sz-n-900">{item.label}</b>
              <span className="shrink-0 text-sz-n-500 tabular-nums">
                {md(item.at)}
              </span>
            </li>
          )
        )}
      </ul>
    </aside>
  )
}
