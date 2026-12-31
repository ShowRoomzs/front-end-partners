import { confirm } from "@/common/components/ConfirmModal/confirm"

/**
 * 쓴 내용이 있는 창을 닫을 때(04 B4 · 03a P3b · P3e · A16 · A20). true = 닫아도 됨.
 *
 * 시안은 [계속 쓰기]가 주 버튼이지만, 공용 확인 창은 Esc · 바깥 누름이 「취소(false)」라서 [계속 쓰기]를
 * 취소 자리에 둬야 Esc로 쓴 내용이 날아가지 않는다. 주 버튼 자리는 [닫기].
 */
export function confirmDiscardDraft(): Promise<boolean> {
  return confirm({
    title: "저장하지 않고 닫을까요?",
    content: "메시지와 고른 제안서, 첨부 파일이 저장되지 않아요.",
    cancelText: "계속 쓰기",
    confirmText: "닫기",
  })
}
