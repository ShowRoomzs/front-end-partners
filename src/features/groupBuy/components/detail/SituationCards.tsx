import {
  K3Card,
  K3Group,
  K3Row,
} from "@/common/components/DetailLayout/DetailLayout"
import {
  businessDaysText,
  usePolicyValues,
} from "@/common/hooks/usePolicyValues"
import { parseServerDateTime } from "@/common/utils/formatDate"
import { formatNumber } from "@/features/contracts/utils/format"
import {
  CardState,
  ReasonBox,
  RowsFoot,
  ValueLink,
} from "@/features/groupBuy/components/detail/CardParts"
import {
  EMERGENCY_REASON_LABEL,
  payoutFlowText,
  SETTLEMENT_WATCH_DAYS_FALLBACK,
  SUSPENSION_CLAUSE_TEXT,
} from "@/features/groupBuy/constants/params"
import {
  dDay,
  type Detail,
  endedStage,
  isAdminClosure,
  isExposureSuspended,
  md,
  mdDate,
  mdw,
  mdwt,
  minQuantityText,
  type SellingSituation,
} from "@/features/groupBuy/utils/view"
import type { SettlementDetail } from "@/features/settlement/types"
import { businessDday } from "@/features/settlement/utils/detail"
import { cn } from "@/lib/utils"
import type { ReactNode } from "react"

/*
  왼쪽 맨 위 「지금 볼 카드」(시안 09 rev.11 B1~B7a) — 상태마다 이 자리만 바뀌고
  아래 순서(판매 요약 → 상품별 판매 → 게시물 → 계약 조건)는 고정이다. 버튼은 오른쪽 패널에만 둔다.
*/

export function SituationCards(props: {
  detail: Detail
  situation: SellingSituation | null
  settlement: SettlementDetail | null
  brandName: string
  /** 해지 요청 메모 — 공구 응답에 없어 원 계약에서 읽는다 */
  terminationMemo: string | null
  onOpenSettlement: () => void
}) {
  const { detail, situation, settlement, brandName, onOpenSettlement } = props
  const terminationCard = (
    <TerminationCard
      detail={detail}
      brandName={brandName}
      memo={props.terminationMemo}
    />
  )
  switch (detail.groupBuy.status) {
    case "PREPARING":
      return (
        <>
          {terminationCard}
          <OpenGateCard detail={detail} />
        </>
      )
    case "READY":
      return (
        <>
          {terminationCard}
          {/* 기-05 이전에 준비완료에서 보낸 중단 요청(옛 데이터) */}
          {detail.activeRequest && <RequestCard detail={detail} />}
          <OpenGateCard detail={detail} />
        </>
      )
    case "IN_PROGRESS":
    case "SUSPENSION_SCHEDULED":
      return (
        <>
          {situation?.kind === "notice" && <NoticeCard detail={detail} />}
          {isExposureSuspended(detail.post.status) && (
            <PostHiddenCard detail={detail} />
          )}
          {(situation?.kind === "myRequest" ||
            situation?.kind === "theirRequest") && (
            <RequestCard detail={detail} />
          )}
          {situation?.kind === "decisionRejected" && (
            <DecisionCard detail={detail} type={situation.type} />
          )}
          {(situation?.kind === "extensionPending" ||
            situation?.kind === "extensionAccepted" ||
            situation?.kind === "extensionRejected") && (
            <ExtensionCard detail={detail} />
          )}
        </>
      )
    case "ENDED":
      return settlement ? (
        <SettlementCard
          detail={detail}
          settlement={settlement}
          onOpenSettlement={onOpenSettlement}
        />
      ) : (
        <ClosingCard detail={detail} />
      )
    case "SETTLED":
      return <SettledCard detail={detail} onOpenSettlement={onOpenSettlement} />
    case "SUSPENDED":
      return <ClosureCard detail={detail} brandName={brandName} />
    default:
      return null
  }
}

/* ─────────────── 오픈까지(B1 · B2 · B2a · B3) ─────────────── */

type GateTone = "done" | "now" | "wait" | "todo"

function OpenGateCard({ detail }: { detail: Detail }) {
  const { timeline, counterparty, post, sanctionHold } = detail
  const gates = detail.readiness?.gates ?? []
  const isReady = detail.groupBuy.status === "READY"
  const rejected = gates.some(gate => gate.state === "REJECTED")
  const myTurn = gates.some(gate => gate.state === "ACTION_REQUIRED")
  const doneCount = gates.filter(gate => gate.done).length
  const postSubmitted = gates.some(
    gate => gate.key === "POST_SUBMITTED" && gate.done
  )

  const rows = gates.map(gate => {
    const at = gate.done ? md(gate.doneAt) : null
    switch (gate.key) {
      case "STOCK_CONFIRMED": {
        const isMine = gate.state === "ACTION_REQUIRED"
        return {
          key: gate.key,
          tone: (at ? "done" : isMine ? "now" : "todo") as GateTone,
          label: "최소 준비 물량 확보",
          hint: isMine ? minQuantityText(detail) : null,
          meta: at ? `브랜드(나) · ${at}` : "브랜드(나)",
        }
      }
      case "POST_SUBMITTED":
        return {
          key: gate.key,
          tone: (at ? "done" : "wait") as GateTone,
          label: "인플루언서 게시물 등록",
          hint: null,
          meta: `${counterparty.name} · ${at ?? (post.status === "WRITING" ? "작성 중" : "작성 전")}`,
        }
      default: {
        const isRejected = gate.state === "REJECTED"
        return {
          key: gate.key,
          tone: (at
            ? "done"
            : isRejected
              ? "now"
              : postSubmitted
                ? "wait"
                : "todo") as GateTone,
          label: "운영팀 오픈 승인",
          hint: null,
          meta:
            at ??
            (isRejected
              ? "반려 · 인플루언서 재등록 필요"
              : postSubmitted
                ? "검토 중 · 3영업일 내에"
                : "게시물 등록 후 · 3영업일"),
        }
      }
    }
  })

  const progress = `${doneCount} / ${gates.length}`
  const aside = isReady ? (
    <CardState tone="success">{progress} 충족</CardState>
  ) : rejected ? (
    <CardState tone="warning">반려 · 진행 멈춤</CardState>
  ) : myTurn ? (
    <CardState tone="warning">{progress} · 내 차례</CardState>
  ) : (
    <CardState>
      {progress} · {postSubmitted ? "운영팀" : "인플루언서"} 차례
    </CardState>
  )

  let foot: string
  if (isReady) {
    foot = sanctionHold
      ? "준비는 완료됐어요 · 보류가 풀리면 오픈 일정을 다시 알려 드려요"
      : `${mdwt(timeline.startAt)}에 자동으로 열려요 · 따로 할 일은 없어요`
  } else if (rejected) {
    foot = "인플루언서가 고쳐서 다시 올리면 운영팀이 다시 검토해요"
  } else if (timeline.startOverdue || timeline.daysUntilStart === null) {
    foot =
      "시작 시각이 지났어요 · 세 가지가 모두 완료되면 바로 열리지만 종료일은 그대로예요"
  } else {
    foot = `세 가지가 ${mdwt(timeline.startAt)} 전에 모두 완료돼야 공구가 열려요`
  }

  return (
    <K3Card title="오픈까지" aside={aside} foot={foot}>
      <ul className="m-0 list-none p-0">
        {rows.map((row, index) => (
          <li
            key={row.key}
            className="grid grid-cols-[24px_minmax(0,1fr)_auto] items-center gap-2.5 border-b border-sz-n-100 py-[11px] text-[13px] text-sz-n-800 last:border-b-0"
          >
            <span
              aria-hidden
              className={cn(
                "flex size-5 items-center justify-center rounded-full border-[1.5px] border-sz-n-300 text-[11px] font-bold text-sz-n-400",
                row.tone === "done" &&
                  "border-sz-success-text bg-sz-success-text text-white",
                row.tone === "now" &&
                  "border-sz-warning-text text-sz-warning-text"
              )}
            >
              {row.tone === "done" ? "✓" : row.tone === "now" ? "!" : index + 1}
            </span>
            <span className="min-w-0">
              <span
                className={cn(
                  row.tone === "now" && "font-semibold text-sz-n-900"
                )}
              >
                {row.label}
              </span>
              {row.hint && (
                <span className="text-[12px] text-sz-n-500"> · {row.hint}</span>
              )}
            </span>
            <em
              className={cn(
                "text-right text-[12px] not-italic tabular-nums text-sz-n-500",
                row.tone === "now" && "font-semibold text-sz-warning-text",
                row.tone === "wait" && "font-medium text-sz-n-700"
              )}
            >
              {row.meta}
            </em>
          </li>
        ))}
      </ul>
    </K3Card>
  )
}

/* ─────────────── 진행중에 걸린 일(B4a~B4j) ─────────────── */

const REQUEST_NAME = { SUSPEND: "중단", EARLY_CLOSE: "조기 마감" } as const

/** 메모 상자 아래 행 묶음 — 메모가 없으면 행만 둔다 */
function ReasonThenRows(props: {
  title: string
  reason: string | null | undefined
  children: ReactNode
}) {
  return (
    <>
      {props.reason && (
        <div className="px-[18px] pb-3 pt-2">
          <ReasonBox title={props.title}>{props.reason}</ReasonBox>
        </div>
      )}
      <div className="border-t border-sz-n-100">
        <K3Group>{props.children}</K3Group>
      </div>
    </>
  )
}

/** B4a · B4f · B4g — 운영팀이 검토 중인 중단 · 조기 마감 요청 */
function RequestCard({ detail }: { detail: Detail }) {
  const request = detail.activeRequest
  if (!request) {
    return null
  }
  const isTheirs = request.requesterType !== "SELLER"
  return (
    <K3Card
      title={`${isTheirs ? "인플루언서 " : ""}${REQUEST_NAME[request.type]} 요청`}
      aside={<CardState>운영팀 검토 중</CardState>}
      body="flush"
    >
      <ReasonThenRows title="메모" reason={request.memo}>
        <K3Row label="요청">
          {request.requesterName}
          {isTheirs && " (인플루언서)"} · {md(request.requestedAt)}
        </K3Row>
        <K3Row label="요청 사유">
          {request.reasonLabel ?? request.reasonCode}
        </K3Row>
      </ReasonThenRows>
      {isTheirs && (
        <RowsFoot>
          약관 제16조① — 브랜드 · 인플루언서 모두 중단을 요청할 수 있어요
        </RowsFoot>
      )}
    </K3Card>
  )
}

/**
 * B3r — 운영팀이 검토 중인 계약 해지 요청(AK-129). 메모는 공구 응답에 없어 원 계약에서 읽는다.
 * 메모가 없으면 상자를 두지 않는다.
 */
function TerminationCard(props: {
  detail: Detail
  brandName: string
  memo: string | null
}) {
  const request = props.detail.terminationRequest
  if (request?.status !== "PENDING") {
    return null
  }
  return (
    <K3Card
      title="해지 요청"
      aside={<CardState>운영팀 검토 중</CardState>}
      body="flush"
    >
      <ReasonThenRows title="메모" reason={props.memo}>
        <K3Row label="요청">
          {props.brandName} · {md(request.requestedAt)}
        </K3Row>
        <K3Row label="요청 사유">
          {request.reasonLabel ?? request.reasonCode}
        </K3Row>
      </ReasonThenRows>
    </K3Card>
  )
}

/** B4b · B4h — 내 요청이 반려됨 */
function DecisionCard(props: {
  detail: Detail
  type: keyof typeof REQUEST_NAME
}) {
  const { detail, type } = props
  const decision = detail.lastDecision
  if (!decision) {
    return null
  }
  const requested = detail.history.find(
    entry =>
      entry.eventType ===
      (type === "EARLY_CLOSE"
        ? "EARLY_CLOSE_REQUESTED"
        : "SUSPENSION_REQUESTED")
  )
  return (
    <K3Card
      title={`${REQUEST_NAME[type]} 요청 결과`}
      aside={<CardState tone="danger">반려</CardState>}
      body="flush"
    >
      <ReasonThenRows title="운영팀 반려 사유" reason={decision.decisionReason}>
        {requested && (
          <K3Row label="내 요청">
            {[requested.detail, md(requested.occurredAt)]
              .filter(Boolean)
              .join(" · ")}
          </K3Row>
        )}
        <K3Row label="처리">반려 · {md(decision.decidedAt)} · 운영팀</K3Row>
      </ReasonThenRows>
    </K3Card>
  )
}

/** B4c · B4d · B4e — 기간 연장(공구당 1회) */
function ExtensionCard({ detail }: { detail: Detail }) {
  const { extension, timeline, counterparty } = detail
  const days = extension.days ?? 0
  const change = `${md(extension.beforeEndAt)} → ${md(extension.afterEndAt)}`

  switch (extension.status) {
    case "PENDING":
      return (
        <K3Card
          title="연장 요청"
          aside={
            <CardState>
              상대 수락 대기 · {md(extension.requestedAt)} 보냄
            </CardState>
          }
          body="flush"
        >
          <K3GroupLined>
            <K3Row label="요청 내용">
              {days}일 연장 · {change} · 총 {timeline.totalDays + days}일
            </K3Row>
            <K3Row label="사유">{extension.reason || "—"}</K3Row>
            <K3Row label="수락 필요">{counterparty.name} (인플루언서)</K3Row>
            <K3Row
              label="수락 기한"
              tip="이후에는 수락할 수 없고 변경 없이 원래 일정대로 종료돼요"
            >
              {mdwt(timeline.endAt)} · 현재 종료 시각
            </K3Row>
          </K3GroupLined>
        </K3Card>
      )
    case "ACCEPTED":
      return (
        <K3Card
          title="연장 결과"
          aside={<CardState tone="success">수락됨</CardState>}
          body="flush"
        >
          <K3GroupLined>
            <K3Row label="요청">
              {[`${days}일 연장`, md(extension.requestedAt), extension.reason]
                .filter(Boolean)
                .join(" · ")}
            </K3Row>
            <K3Row label="수락">
              {md(extension.respondedAt)} · {counterparty.name} · 소비자
              화면에도 반영
            </K3Row>
            <K3Row label="변경">
              {change} · {timeline.totalDays - days}일 → {timeline.totalDays}일
            </K3Row>
            <K3Row label="연장 기회">1회 소진 · 추가 연장 불가</K3Row>
          </K3GroupLined>
        </K3Card>
      )
    default: {
      const expired = extension.status === "EXPIRED"
      return (
        <K3Card
          title="연장 요청 결과"
          aside={
            <CardState>{expired ? "기간 만료 자동 거절" : "거절됨"}</CardState>
          }
          body="flush"
        >
          <ReasonThenRows title="거절 사유" reason={extension.rejectMemo}>
            <K3Row label="요청 내용">
              {days}일 연장 · {change} · 총 {timeline.totalDays + days}일
            </K3Row>
            <K3Row label="사유">{extension.reason || "—"}</K3Row>
            <K3Row label="처리">
              거절 · {md(extension.respondedAt)} ·{" "}
              {expired ? "시스템" : counterparty.name}
            </K3Row>
          </ReasonThenRows>
          <RowsFoot>
            {expired
              ? "응답 없이 기간이 지나 자동으로 거절됐어요 · 원래 종료일로 진행돼요"
              : "응답 없이 공구 기간이 종료되면 「기간 만료 자동 거절」로 처리돼요(처리자 시스템 · 사유 없음) · 두 경우 모두 원래 종료일로 진행돼요"}
          </RowsFoot>
        </K3Card>
      )
    }
  }
}

/** 카드 제목 바로 아래 구분선이 있는 행 묶음 */
function K3GroupLined({ children }: { children: ReactNode }) {
  return (
    <div className="border-t border-sz-n-100">
      <K3Group>{children}</K3Group>
    </div>
  )
}

/** B4i — 직권 중단 사전통지 */
function NoticeCard({ detail }: { detail: Detail }) {
  const notice = detail.adminSuspension
  if (!notice) {
    return null
  }
  const clause = notice.reasonClause
    ? SUSPENSION_CLAUSE_TEXT[notice.reasonClause]
    : null
  const dday = dDay(notice.appealDeadlineAt)
  return (
    <K3Card
      title="중단 예고"
      aside={
        notice.appeal ? (
          <CardState>{md(notice.appeal.submittedAt)} 의견 제출</CardState>
        ) : (
          <CardState tone="warning">
            {dday ? "의견 필요" : "의견 제출 기한 지남"}
          </CardState>
        )
      }
      body="flush"
    >
      <K3GroupLined>
        <K3Row
          label="중단 사유"
          sub={notice.noticeBody || undefined}
          tip={clause?.clause}
        >
          {clause?.label ??
            (notice.emergencyReason
              ? EMERGENCY_REASON_LABEL[notice.emergencyReason]
              : "운영팀 중단")}
        </K3Row>
        <K3Row label="중단 예정">{mdwt(notice.executeScheduledAt)}</K3Row>
        <K3Row label="의견 제출 기한">
          <span className={dday ? "font-semibold text-sz-warning-text" : ""}>
            {mdwt(notice.appealDeadlineAt)}
            {dday && ` · ${dday}`}
          </span>
        </K3Row>
        <K3Row label="의견 접수">
          인플루언서에게도 통지돼요 · 양측 의견은 운영팀 스레드로 받아요
        </K3Row>
      </K3GroupLined>
      <RowsFoot>중단 전까지 공구는 계속 팔려요 — 배송을 멈추지 마세요</RowsFoot>
    </K3Card>
  )
}

/** B4j — 운영팀이 게시물 노출을 중지함 */
function PostHiddenCard({ detail }: { detail: Detail }) {
  const { hiddenAt, hiddenDays } = detail.post
  return (
    <K3Card
      title="게시물 노출 중지"
      aside={<CardState tone="warning">조치 중</CardState>}
      body="flush"
    >
      <K3GroupLined>
        <K3Row label="조치">운영팀 노출 중지 · {md(hiddenAt)}</K3Row>
        <K3Row label="영향">
          쇼룸에서 게시물이 보이지 않아 새 소비자 유입이 끊겼어요
          {hiddenDays !== null && ` · ${hiddenDays}일 지남`}
        </K3Row>
        <K3Row
          label="해제"
          tip="약관 제14조⑤ — 회사는 삭제 · 노출 중지 · 수정 요청 권한을 가진다"
        >
          운영팀이 해요 · 게시물 수정은 인플루언서가 해요
        </K3Row>
      </K3GroupLined>
      <RowsFoot>
        사유와 해제 조건은 인플루언서 스레드에서 확인해 주세요 · 이미 받은
        주문의 배송 · CS는 계속 처리해야 해요
      </RowsFoot>
    </K3Card>
  )
}

/* ─────────────── 종료 · 정산(B5 · B5a · B5d · B5f · B6) ─────────────── */

/** B5 · B5d — 정산이 만들어지기 전. 남은 주문만 말한다 */
function ClosingCard({ detail }: { detail: Detail }) {
  const { groupBuy, timeline, orderClosure, afterEnd } = detail
  const { data: policy } = usePolicyValues()
  const isEarly = groupBuy.closeType === "EARLY_CLOSED"
  // 지연 감시 일수는 서버 설정값(종료 + N일 = settlementWatchAt)에서 읽는다
  const watchDays =
    afterEnd?.settlementWatchAt && groupBuy.endedAt
      ? parseServerDateTime(afterEnd.settlementWatchAt)
          .startOf("day")
          .diff(parseServerDateTime(groupBuy.endedAt).startOf("day"), "day")
      : SETTLEMENT_WATCH_DAYS_FALLBACK
  const flow = payoutFlowText(
    businessDaysText(policy?.settlementReviewBusinessDays),
    businessDaysText(policy?.settlementPayoutBusinessDays)
  )
  const hasUnclosed = !!orderClosure && orderClosure.unclosedCount > 0

  return (
    <K3Card
      title="주문 완료"
      aside={
        hasUnclosed ? (
          <CardState tone="warning">브랜드 처리</CardState>
        ) : undefined
      }
      body="flush"
    >
      <K3GroupLined>
        {isEarly && (
          <K3Row label="종료 방식">
            조기 마감 승인 · 원래 {md(timeline.endAt)} → 실제{" "}
            {md(groupBuy.endedAt)}
          </K3Row>
        )}
        <K3Row label="남은 주문">
          {orderClosure ? (
            <>
              <b
                className={cn(
                  "font-semibold",
                  hasUnclosed && "text-sz-warning-text"
                )}
              >
                {formatNumber(orderClosure.unclosedCount)}건
              </b>{" "}
              / 전체 {formatNumber(orderClosure.totalCount)}건
            </>
          ) : (
            "집계 전"
          )}
        </K3Row>
        <K3Row
          label="정산 시작"
          tip={
            isEarly
              ? `정상 종료와 같은 흐름 · ${flow}`
              : `${flow} · 종료 후 ${watchDays}일이 지나도 남아 있으면 운영팀이 확인`
          }
        >
          모든 주문이 구매확정되거나 취소 · 환불되면 자동으로
        </K3Row>
      </K3GroupLined>
    </K3Card>
  )
}

/** B5a · B5f — 정산이 만들어진 뒤. 금액 · 조정은 정산 관리에서 한다 */
function SettlementCard(props: {
  detail: Detail
  settlement: SettlementDetail
  onOpenSettlement: () => void
}) {
  const { detail, settlement, onOpenSettlement } = props
  const { data: policy } = usePolicyValues()
  const { dates, adjustment } = settlement
  const stage = endedStage(settlement)

  if (stage === "adjusting" && adjustment) {
    const dday = businessDday(adjustment.remainingBusinessDays)
    return (
      <K3Card
        title="정산"
        aside={<CardState tone="warning">보류</CardState>}
        body="flush"
      >
        <K3GroupLined>
          <K3Row label="정산 상태">
            <span className="font-semibold text-sz-warning-text">
              보류 · 조정 협의 중
            </span>
          </K3Row>
          <K3Row label="조정 요청">
            {adjustment.requesterType === "SELLER"
              ? "브랜드(나)"
              : detail.counterparty.name}{" "}
            · {md(adjustment.openedAt)}
          </K3Row>
          <K3Row
            label="합의 기한"
            tip="합의되면 바로 반영되고, 기한까지 합의가 없으면 원래 금액으로 확정돼요"
          >
            {mdw(adjustment.deadlineAt)}
            {dday && ` · ${dday}`}
          </K3Row>
        </K3GroupLined>
        <RowsFoot>금액과 협의 내용은 이슈 · 정산 관리에서 봐요</RowsFoot>
      </K3Card>
    )
  }

  const total = detail.orderClosure?.totalCount
  const isReviewing = stage === "reviewing"
  return (
    <K3Card
      title="정산"
      aside={<CardState>{settlement.statusLabel}</CardState>}
      body="flush"
    >
      <K3GroupLined>
        <K3Row label="주문 완료">
          {total === undefined ? "" : `${formatNumber(total)}건 `}모두 완료 ·{" "}
          {mdDate(dates.ordersClosedAt)}
        </K3Row>
        <K3Row
          label="정산 상태"
          tip={
            isReviewing
              ? `확인 기간(${businessDaysText(policy?.settlementReviewBusinessDays)})에 조정 요청이 없으면 자동 확정 → ${businessDaysText(policy?.settlementPayoutBusinessDays)} 내 지급`
              : undefined
          }
        >
          {settlement.statusLabel}
          {isReviewing && ` · ${mdwt(dates.reviewDueAt)}까지`}
        </K3Row>
        <K3Row label="금액 확인">
          정산 관리
          <ValueLink onClick={onOpenSettlement}>정산 상세 ›</ValueLink>
        </K3Row>
      </K3GroupLined>
    </K3Card>
  )
}

/** B6 — 정산완료 */
function SettledCard(props: { detail: Detail; onOpenSettlement: () => void }) {
  const { orderClosure, afterEnd, history } = props.detail
  const finalizedAt = history.find(
    entry => entry.eventType === "SALES_FINALIZED"
  )?.occurredAt
  const result = [
    typeof orderClosure?.purchaseConfirmedCount === "number" &&
      `구매확정 ${formatNumber(orderClosure.purchaseConfirmedCount)}건`,
    typeof orderClosure?.refundedCount === "number" &&
      `환불 ${formatNumber(orderClosure.refundedCount)}건 제외`,
    finalizedAt && `${mdDate(finalizedAt)} 확정`,
  ].filter(Boolean)
  return (
    <K3Card
      title="정산"
      aside={<CardState tone="success">완료</CardState>}
      body="flush"
    >
      <K3GroupLined>
        <K3Row label="정산 상태">
          이체 완료 · {mdDate(afterEnd?.settledAt)}
        </K3Row>
        {result.length > 0 && (
          <K3Row label="확정 실적">{result.join(" · ")}</K3Row>
        )}
        <K3Row label="지급 명세">
          수수료 · 원천징수 포함
          <ValueLink onClick={props.onOpenSettlement}>정산 상세 ›</ValueLink>
        </K3Row>
      </K3GroupLined>
    </K3Card>
  )
}

/* ─────────────── 중단(B7 · B7a) ─────────────── */

function ClosureCard(props: { detail: Detail; brandName: string }) {
  const { detail, brandName } = props
  const { closure, adminSuspension } = detail
  if (!closure) {
    return null
  }

  if (!isAdminClosure(detail)) {
    const requester = closure.requester
    return (
      <K3Card
        title="중단 사유"
        aside={<CardState tone="danger">운영팀 처리</CardState>}
        body="flush"
      >
        <ReasonThenRows title="판단 내용" reason={closure.decisionReason}>
          {requester && (
            <K3Row label="요청" sub={requester.memo ?? undefined}>
              {requester.type === "SELLER" ? brandName : requester.name}
              {requester.type === "CREATOR" && " (인플루언서)"} ·{" "}
              {md(requester.requestedAt)} ·{" "}
              {requester.reasonLabel ?? requester.reasonCode}
            </K3Row>
          )}
          <K3Row label="운영팀 판단">승인 · {md(closure.endedAt)}</K3Row>
        </ReasonThenRows>
      </K3Card>
    )
  }

  const clause = adminSuspension?.reasonClause
    ? SUSPENSION_CLAUSE_TEXT[adminSuspension.reasonClause]
    : null
  return (
    <K3Card
      title="운영팀 중단 사유"
      aside={<CardState tone="danger">운영팀 결정</CardState>}
      body="flush"
    >
      <ReasonThenRows
        title={`상세 사유 · ${md(closure.endedAt)}`}
        reason={adminSuspension?.noticeBody}
      >
        <K3Row label="처리 주체">운영팀 결정 · 요청자 없음</K3Row>
        <K3Row label="중단 근거" tip={clause?.clause}>
          {clause?.label ??
            (adminSuspension?.emergencyReason
              ? EMERGENCY_REASON_LABEL[adminSuspension.emergencyReason]
              : "—")}
        </K3Row>
        <K3Row label="이의 제기" tip="다시 하려면 새 계약을 작성해야 해요">
          운영팀 스레드에서
        </K3Row>
      </ReasonThenRows>
    </K3Card>
  )
}
