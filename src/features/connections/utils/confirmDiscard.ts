import { askCard } from "@/features/connections/utils/askCard"

/**
 * 쓴 내용이 있는 창을 닫을 때(05 B4 · 05c P3b · A16 · A20). true = 닫아도 됨.
 * [계속 쓰기]가 주 버튼이고 Esc · ✕도 계속 쓰기다 — 쓴 내용이 날아가지 않는다.
 */
export function confirmDiscardDraft(
  body = "메시지와 고른 제안서, 첨부 파일이 저장되지 않아요."
): Promise<boolean> {
  return askCard({
    title: "저장하지 않고 닫을까요?",
    body,
    buttons: [
      { label: "닫기", value: true },
      { label: "계속 쓰기", variant: "primary", value: false },
    ],
  })
}
