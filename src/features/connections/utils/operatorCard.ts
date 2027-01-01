import type { MessageItem } from "@/features/connections/services/threadService"

/** 운영팀 스레드에만 오는 카드인가 — 아니면 기본 말풍선 · 한 줄 안내로 그린다 */
export function isOperatorCard({ card }: MessageItem) {
  const detail = card?.detail
  return (
    (card?.cardType === "CONSUMER_INQUIRY_CHECK" && !!detail?.inquiryCheck) ||
    (card?.cardType === "OPERATOR_BROADCAST" && !!detail?.broadcast) ||
    (card?.cardType === "PRODUCT_RELISTED" && !!detail?.product)
  )
}
