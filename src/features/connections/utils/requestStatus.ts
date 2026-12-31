import { parseServerDateTime } from "@/common/utils/formatDate"
import type {
  SentProposal,
  SentRequestStatus,
} from "@/features/connections/types"

export const mmdd = (value: string) =>
  parseServerDateTime(value).format("MM.DD")

/** 보낸 요청 · 스레드 제안서 상태 이름 — 03a 보낸 사람 목록과 같은 말 */
export const SENT_STATUS_LABEL: Record<SentRequestStatus, string> = {
  WAITING: "기다리는 중",
  ACCEPTED: "수락",
  REJECTED: "거절",
  EXPIRED: "기한 지남",
  CANCELED: "취소함",
}

/**
 * 제안서 카드 아래 줄 · 패널 상태 줄(A12 · A13 · A14 · A17).
 * 「회신 기다리는 중 · 12.28까지」(기한이 없으면 「링크를 닫을 때까지」) / 「12.15에 수락했어요」(초록) / 「12.15에 거절했어요」 ·
 * 「회신 기한이 지났어요」 · 「12.16에 보내기를 취소했어요」(회색)
 */
export function proposalStatusText(
  proposal: Pick<SentProposal, "status" | "replyDueAt" | "decidedAt" | "sentAt">
): {
  text: string
  tone: "ok" | "wait" | "muted"
} {
  switch (proposal.status) {
    case "WAITING":
      return {
        text: proposal.replyDueAt
          ? `회신 기다리는 중 · ${mmdd(proposal.replyDueAt)}까지`
          : "회신 기다리는 중 · 링크를 닫을 때까지",
        tone: "wait",
      }
    case "ACCEPTED":
      return {
        text: `${mmdd(proposal.decidedAt ?? proposal.sentAt)}에 수락했어요`,
        tone: "ok",
      }
    case "REJECTED":
      return {
        text: `${mmdd(proposal.decidedAt ?? proposal.sentAt)}에 거절했어요`,
        tone: "muted",
      }
    case "EXPIRED":
      return { text: "회신 기한이 지났어요", tone: "muted" }
    case "CANCELED":
      return {
        text: `${mmdd(proposal.decidedAt ?? proposal.sentAt)}에 보내기를 취소했어요`,
        tone: "muted",
      }
  }
}

/** 「상품 1개 · 공구 2월 2일 ~ 2월 8일 (7일) · 전용 링크」(A12 · A14a) */
export const proposalSubLine = (
  proposal: Pick<SentProposal, "productCount" | "periodText"> &
    Partial<Pick<SentProposal, "salesMethod">>
) =>
  [
    proposal.productCount !== null ? `상품 ${proposal.productCount}개` : null,
    proposal.periodText ? `공구 ${proposal.periodText}` : null,
    proposal.salesMethod === "EXTERNAL_LINK" ? "전용 링크" : null,
  ]
    .filter(Boolean)
    .join(" · ")
