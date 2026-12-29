import { confirm } from "@/common/components/ConfirmModal/confirm"
import type { ProposalPublicLink } from "@/features/proposals/types"

/**
 * 닫은 공용 링크는 닫힌 채로 둔다(12-29 대표 2-2). 서버는 받는 사람 없이 초대를 만들면 새 공용 링크를
 * 열기 때문에, 닫은 뒤에는 새 링크를 만들지 먼저 묻는다. 닫지 않았으면 묻지 않는다.
 */
export const confirmNewPublicLink = async (
  publicLink: ProposalPublicLink | null | undefined
): Promise<boolean> => {
  if (!publicLink || publicLink.open) return true
  return confirm({
    title: "공용 링크를 새로 만들까요?",
    content:
      "이 제안서의 공용 링크는 닫혀 있어요. 새 링크를 만들어도 전에 닫은 링크는 다시 열리지 않아요.",
    confirmText: "새 링크 만들기",
  })
}
