import {
  PARTY_LABEL,
  VIEWER_PARTY,
} from "@/features/connections/constants/params"
import type { AdjustmentProposal } from "@/features/connections/services/adjustmentService"
import type {
  AdjustmentStatus,
  SettlementParty,
  ThreadAdjustmentBadge,
} from "@/features/connections/services/threadService"

export const isClosedStatus = (status: AdjustmentStatus) => status !== "OPEN"

export const otherParty = (party: SettlementParty): SettlementParty =>
  party === "SELLER" ? "CREATOR" : "SELLER"

/** 상대 호칭 — 파트너센터에서는 「인플루언서」 */
export const COUNTERPART_LABEL = PARTY_LABEL[otherParty(VIEWER_PARTY)]

/** 몇 번째 제안인가 — 첫 제안은 「요청」, 그 뒤는 「제안」 */
export const proposalNoun = (seq: number | undefined) =>
  seq === undefined || seq === 1 ? "요청" : "제안"

/** 「내 요청」 · 「인플루언서 제안」 — 이력에서는 첫 요청을 「조정 요청」으로 풀어 쓴다 */
export function proposalTitle(
  proposal: Pick<AdjustmentProposal, "proposerType" | "seq">,
  isFull = false
) {
  const who =
    proposal.proposerType === VIEWER_PARTY
      ? "내"
      : PARTY_LABEL[proposal.proposerType]
  const noun = proposalNoun(proposal.seq)
  return `${who} ${isFull && noun === "요청" ? "조정 요청" : noun}`
}

/** 종결 결과 한 마디(시안 14 T3 · T4 목록 줄) */
const CLOSED_LABEL: Record<Exclude<AdjustmentStatus, "OPEN">, string> = {
  AGREED: "합의 완료",
  EXPIRED: "원래 금액 확정",
  WITHDRAWN: "요청 철회",
}

/**
 * 목록 줄 미리보기(시안 14) — 노란 「이슈」 표시 뒤에 누가 답할 차례인지만 적는다.
 * 「내가 답할 차례 · D-10」 · 「인플루언서 응답 대기 · D-10」 · 「종결 · 합의 완료」.
 */
export function issueListPreview(badge: ThreadAdjustmentBadge | null) {
  if (!badge) return "정산 조정"
  if (badge.status !== "OPEN") return `종결 · ${CLOSED_LABEL[badge.status]}`
  const turn =
    badge.turn === "MY_TURN"
      ? "내가 답할 차례"
      : badge.turn === "THEIR_TURN"
        ? `${COUNTERPART_LABEL} 응답 대기`
        : "협의 중"
  return badge.remainingBusinessDays === null
    ? turn
    : `${turn} · D-${badge.remainingBusinessDays}`
}
