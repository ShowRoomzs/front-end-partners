import type {
  ProposalContent,
  ProposalSendability,
} from "@/features/proposals/types"
import dayjs, { type Dayjs } from "dayjs"

/** 「01.12」 */
export const mmdd = (date: Dayjs | string) => dayjs(date).format("MM.DD")
/** 「2027.01.12」 */
export const ymd = (date: Dayjs | string) => dayjs(date).format("YYYY.MM.DD")

/** 회신 기한 — 보낸 날(기본 오늘) + N일. 「링크를 닫을 때까지」면 날짜가 없다(null) */
export function replyDueDate(content: ProposalContent, sentAt?: string) {
  if (content.replyDays === "UNTIL_CLOSED") return null
  return dayjs(sentAt ?? undefined)
    .startOf("day")
    .add(content.replyDays, "day")
}

/**
 * 지금 보내면 안 되는 이유(없으면 null) — 저장한 뒤 상품이 내려갔거나 정가가 낮아졌을 때. 판정은 서버 `sendability`.
 * 공구 기간 검사는 없앴다(AK-70).
 */
export function sendBlockReason(
  sendability: ProposalSendability
): { title: string; detail: string } | null {
  if (sendability.code !== "ITEMS_INVALID") return null
  const names = sendability.invalidItems.map(item => item.name)
  return {
    title: "저장한 뒤 상품이 바뀌어 지금은 보낼 수 없어요",
    detail: `${
      names.length > 0 ? `${names.join(" · ")} — ` : ""
    }진열에서 내려갔거나 정가가 공구가보다 낮아졌어요. 상품 · 공구가를 수정한 뒤 보내 주세요.`,
  }
}
