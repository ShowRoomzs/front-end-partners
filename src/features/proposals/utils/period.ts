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
 * 지금 보내면 안 되는 이유(없으면 null) — 저장한 뒤 상품이 내려갔거나 정가 · 옵션이 바뀌었을 때. 판정은 서버 `sendability`.
 * 공구 기간 검사는 없앴다(AK-70).
 */
export function sendBlockReason(
  sendability: ProposalSendability
): { title: string; detail: string } | null {
  if (sendability.code !== "ITEMS_INVALID") return null
  const names = sendability.invalidItems.map(item => item.name)
  const reasons = new Set(sendability.invalidItems.map(item => item.reason))
  const causes = [
    reasons.has("NOT_DISPLAYED") || reasons.has("PRODUCT_NOT_FOUND")
      ? "진열에서 내려간 상품이 있어요"
      : null,
    reasons.has("PRICE_ABOVE_REGULAR") ? "정가가 공구가보다 낮아졌어요" : null,
    reasons.has("REWARD_REQUIRED") ? "리워드를 적지 않은 옵션이 있어요" : null,
    reasons.has("REWARD_OUT_OF_RANGE")
      ? "리워드가 공구가의 90%를 넘는 옵션이 있어요"
      : null,
    reasons.has("REWARD_UNIT")
      ? "리워드가 10원 단위가 아닌 옵션이 있어요"
      : null,
  ].filter(Boolean)
  return {
    title: "저장한 뒤 상품이 바뀌어 지금은 보낼 수 없어요",
    detail: `${
      names.length > 0 ? `${names.join(" · ")} — ` : ""
    }${causes.length > 0 ? `${causes.join(". ")}. ` : ""}상품 · 공구가 · 리워드를 수정한 뒤 보내 주세요.`,
  }
}
