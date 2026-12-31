import { mmdd } from "@/features/proposals/utils/period"
import type { ProposalDetail } from "@/features/proposals/types"

/** 「12.29까지 답할 수 있어요」 — 마감이 없으면(「링크를 닫을 때까지」 · 지금 서버) null */
export const publicLinkDeadlineText = (
  replyDeadlineAt: string | null | undefined
) => (replyDeadlineAt ? `${mmdd(replyDeadlineAt)}까지 답할 수 있어요` : null)

/** 닫아 둔 공용 링크 — 열려 있거나 한 번도 내보내지 않았으면 null */
export const closedPublicLinkOf = (detail: ProposalDetail | undefined) =>
  detail?.publicLink && !detail.publicLink.open ? detail.publicLink : null

/** 「공용 링크를 12.16에 닫았어요」 — 닫은 날을 모르면 날짜 없이 */
export const closedPublicLinkText = (closedAt: string | null) =>
  closedAt ? `공용 링크를 ${mmdd(closedAt)}에 닫았어요` : "공용 링크를 닫았어요"
