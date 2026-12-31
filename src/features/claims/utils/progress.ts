import type { PanelStepState } from "@/common/components/DetailLayout/DetailLayout"
import type { ClaimDetailResponse, ClaimStatus } from "@/features/claims/types"
import {
  formatMonthDay,
  formatMonthDayTime,
} from "@/features/claims/utils/format"

/*
  상세 패널의 5단계(신청 · 회수 · 입고 · 검수 · 완료) — 시각은 처리 이력에서 읽는다.
  검수 전이면 시각까지, 판정 뒤에는 날짜만 적는다(시안 B1 · D1).
*/

export interface ClaimStep {
  label: string
  meta?: string
  state: PanelStepState
}

const INSPECTED_EVENTS = [
  "INSPECTION_PASSED",
  "INSPECTION_AUTO_APPROVED",
  "INSPECTION_REJECTED",
  "REASON_OVERTURNED",
  "INSPECTION_UNANSWERED",
]

/** 지금 머문 단계 — 0 신청 ~ 4 완료 */
const CURRENT_STEP: Record<ClaimStatus, number> = {
  PAYMENT_PENDING: 0,
  REQUESTED: 1,
  COLLECTING: 2,
  ARRIVED: 2,
  RECEIVED: 3,
  REFUND_PENDING: 4,
  RESHIP_READY: 4,
  RESHIPPING: 4,
  REJECT_HOLD: 4,
  COMPLETED: 5,
}

export function claimSteps(detail: ClaimDetailResponse): Array<ClaimStep> {
  const { summary, history } = detail
  const current = CURRENT_STEP[summary.status]
  const format = current >= 4 ? formatMonthDay : formatMonthDayTime
  // 이력은 최신순 — 회수 송장은 처음 입력한 시각을 쓴다
  const lastAt = (types: Array<string>) =>
    history.find(item => types.includes(item.eventType))?.occurredAt ?? null
  const collectedAt = lastAt(["COLLECTION_INVOICE_REGISTERED"])
  const inspectedAt = lastAt(INSPECTED_EVENTS)
  // 이의가 받아들여진 건만 「08.20 반려 → 08.27 환불」로 뒤집힌 까닭을 적는다(D4)
  const reversed = !!summary.dispute?.accepted && summary.rejectedAt !== null
  const isReturn = summary.reshipReason === "REJECT_RETURN"

  const waiting: Partial<Record<ClaimStatus, string>> = {
    REQUESTED: "송장 대기",
    COLLECTING: "배송중",
    ARRIVED: "확인 대기",
    RECEIVED: summary.inspectDueAt
      ? `기한 ${formatMonthDay(summary.inspectDueAt)}`
      : undefined,
    REFUND_PENDING: "환불 대기",
    RESHIP_READY: isReturn ? "반송 대기" : "재발송 대기",
    RESHIPPING: isReturn ? "반송 중" : "재발송 중",
    REJECT_HOLD: summary.dispute?.deadlinePaused ? "이의 확인 중" : "결제 대기",
  }

  const doneMeta = [
    format(summary.requestedAt),
    collectedAt ? format(collectedAt) : undefined,
    summary.receivedAt ? format(summary.receivedAt) : undefined,
    inspectedAt
      ? `${format(inspectedAt)}${reversed ? " 반려" : ""}`
      : undefined,
    summary.completedAt
      ? `${format(summary.completedAt)}${reversed ? " 환불" : ""}`
      : undefined,
  ]

  return ["신청", "회수", "입고", "검수", "완료"].map((label, index) => {
    if (index === current) {
      return { label, meta: waiting[summary.status], state: "current" }
    }
    // 끝난 건만 시각으로 가린다 — 검수 전에 철회 · 자동 취소됐으면 거치지 않은 단계를 비워 둔다
    const reached =
      current < 5 ||
      doneMeta[index] !== undefined ||
      doneMeta.slice(index + 1, 4).some(Boolean)
    const done = index < current && reached
    return {
      label,
      meta: done ? doneMeta[index] : undefined,
      state: done ? "done" : "todo",
    }
  })
}
