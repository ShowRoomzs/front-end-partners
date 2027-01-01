import toast from "@/common/lib/toast"
import { proposalService } from "@/features/proposals/services/proposalService"

/** 이 시간 안에 끝나면 진행 토스트 없이 결과만 띄운다(깜빡임 방지 · 시안 17 T3) */
const PROGRESS_DELAY_MS = 1000

/**
 * 보낸 제안서 [PDF 다운로드] — 진행 중 → 완료 · 실패를 같은 자리의 토스트로 알린다(시안 17 T3).
 * 다른 메뉴로 가도 진행 토스트는 따라간다. 결과와 상관없이 첫 시도가 끝나면 풀린다.
 */
export async function downloadSendPdf(
  sendId: number,
  fileName: string,
  toastId?: string
): Promise<void> {
  let id = toastId
  const showProgress = () => {
    const title = "제안서 PDF를 만들고 있어요…"
    const options = { description: "다 만들면 바로 다운로드돼요" }
    id = id
      ? toast.update(id, "loading", title, options)
      : toast.loading(title, options)
  }

  // [다시 시도]는 누른 자리에서 바로 진행 중으로 바뀐다
  if (id) showProgress()
  const timer = id ? undefined : setTimeout(showProgress, PROGRESS_DELAY_MS)
  try {
    await proposalService.downloadSendPdf(sendId, fileName)
    clearTimeout(timer)
    const title = "PDF를 다운로드했어요"
    if (id) toast.update(id, "neutral", title)
    else toast.neutral(title)
  } catch {
    clearTimeout(timer)
    const title = "PDF를 만들지 못했어요"
    const options = {
      description: "잠시 뒤 다시 시도해 주세요",
      action: {
        label: "다시 시도",
        keepOpen: true,
        onClick: () => void downloadSendPdf(sendId, fileName, id),
      },
    }
    id = id
      ? toast.update(id, "error", title, options)
      : toast.error(title, options)
  }
}
