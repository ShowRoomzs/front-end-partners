import { ANSWER_MAX_LENGTH } from "@/features/productInquiry/constants/params"

/**
 * 템플릿을 고르면 — 빈 칸이면 채우고, 쓰던 내용이 있으면 줄을 바꿔 뒤에 이어 붙인다(U-7 · 확인창 없음).
 * 2,000자를 넘는 만큼은 잘린다.
 */
export function appendTemplate(current: string, content: string): string {
  const next = current.trim() === "" ? content : `${current}\n${content}`
  return next.slice(0, ANSWER_MAX_LENGTH)
}
