import {
  useToastStore,
  type ToastAction,
  type ToastDismissReason,
  type ToastTone,
} from "@/common/components/Toast/toastStore"

/**
 * 토스트 호출 API(ui-partner-17-toast rev.3) — 「방금 이 화면에서 한 행동의 결과」만 띄운다.
 *
 * 유형:
 * - success: 저장 · 요청 · 발송 · 등록이 끝났을 때
 * - info: 끝난 게 아니라 다음 단계로 넘어갔을 때(검토 대기 · 접수) — 결과는 종 알림이 받는다
 * - warning: 일부만 됐거나, 됐지만 알아야 할 조건이 있을 때
 * - error: 입력과 무관한 실패(서버 · 네트워크) — 자동으로 닫히지 않는다
 * - neutral: 복사 · 임시저장 · 내려받기처럼 상태가 바뀌지 않는 가벼운 동작
 * - loading: 3초 이상 걸리는 일괄 작업 — 끝나면 update로 같은 자리에서 결과로 바꾼다
 *
 * 토스트로 하지 않는 것: 입력값 오류(필드 아래 인라인) · 되돌릴 수 없는 결정(확인 모달) ·
 * 남이 처리한 일(종 알림) · 계속 보여야 하는 상태(상단 배너).
 *
 * 문구: 해요체(DS v1.4) · 결과를 과거형으로(「저장했어요」) · 대상은 「 」 · 건수는 숫자 + 건 ·
 * 다음 단계는 설명 줄에(T6). 버튼은 [보기] · [확인] · [다시 시도]만 — [실행 취소]는 두지 않는다(12.20).
 * description을 주지 않으면 「…다. …」처럼 문장이 둘 이상인 메시지를 첫 문장(제목)과 나머지(설명)로 나눈다.
 * 끝의 마침표는 뗀다(시안 문구는 마침표가 없다).
 */

export interface ToastOptions {
  description?: string
  /** 버튼은 최대 1개 */
  action?: ToastAction
  /** 같은 id로 다시 부르면 같은 자리에서 바뀐다 */
  id?: string
  onDismiss?: (reason: ToastDismissReason) => void
}

const trimPeriod = (text: string) => text.trim().replace(/(?<!\.)\.$/, "")

/** 「검토를 요청했어요. 운영팀 확인 결과를 기다려 주세요.」 → 제목 + 설명 */
export function splitToastMessage(message: string) {
  const match = /^(.+?[다요])\.\s+([\s\S]+)$/.exec(message.trim())
  if (!match) {
    return { title: trimPeriod(message) }
  }
  return { title: match[1], description: trimPeriod(match[2]) }
}

function show(
  tone: ToastTone,
  message: string | null | undefined,
  options: ToastOptions = {}
) {
  // 서버가 메시지를 안 준 실패도 빈 토스트가 되지 않게 한다
  const text = message?.trim() || "요청을 처리하지 못했어요"
  const { title, description } = options.description
    ? { title: trimPeriod(text), description: trimPeriod(options.description) }
    : splitToastMessage(text)
  return useToastStore.getState().push({
    tone,
    title,
    description,
    action: options.action,
    id: options.id,
    onDismiss: options.onDismiss,
  })
}

type ShowFn = (
  message: string | null | undefined,
  options?: ToastOptions
) => string

interface ToastApi extends ShowFn {
  success: ShowFn
  info: ShowFn
  warning: ShowFn
  error: ShowFn
  neutral: ShowFn
  loading: ShowFn
  /** 같은 자리에서 유형 · 문구를 바꾼다(진행 중 → 결과 · 오류 → 다시 시도 중) */
  update: (
    id: string,
    tone: ToastTone,
    message: string,
    options?: Omit<ToastOptions, "id">
  ) => string
  /** id가 없으면 모두 닫는다 */
  dismiss: (id?: string) => void
}

/** `toast("…")`는 중립 */
const toast = ((message, options) =>
  show("neutral", message, options)) as ToastApi

toast.success = (message, options) => show("success", message, options)
toast.info = (message, options) => show("info", message, options)
toast.warning = (message, options) => show("warning", message, options)
toast.error = (message, options) => show("error", message, options)
toast.neutral = (message, options) => show("neutral", message, options)
toast.loading = (message, options) => show("loading", message, options)
toast.update = (id, tone, message, options = {}) => {
  const { title, description } = options.description
    ? {
        title: trimPeriod(message),
        description: trimPeriod(options.description),
      }
    : splitToastMessage(message)
  return useToastStore.getState().update(id, {
    tone,
    title,
    description,
    action: options.action,
    onDismiss: options.onDismiss,
  })
}
toast.dismiss = id => {
  const store = useToastStore.getState()
  if (id) {
    store.close(id, "api")
  } else {
    store.closeAll()
  }
}

export { toast }
export default toast
