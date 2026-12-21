import { create } from "zustand"

/**
 * 파트너센터 토스트(ui-partner-17-toast rev.3) — 상태 저장소.
 *
 * 규칙(시안 T0 · T2):
 * - 새 토스트가 맨 위 · 최대 3개. 넘치면 가장 오래된 것부터 닫는다 — 오류 · 진행 중은 마지막까지 남긴다.
 * - 같은 제목이 이미 떠 있으면 새로 쌓지 않고 그 토스트의 타이머만 다시 시작한다.
 * - 진행 중 → 결과는 새로 쌓지 않고 같은 자리에서 바꾼다(update).
 */

export type ToastTone =
  | "success"
  | "info"
  | "warning"
  | "error"
  | "neutral"
  | "loading"

/** 닫힌 이유 — 오류 토스트의 [다시 시도] 같은 흐름이 「사용자가 닫음」과 구분하려고 쓴다 */
export type ToastDismissReason = "close" | "auto" | "evict" | "action" | "api"

export interface ToastAction {
  /** 2~4자(보기 · 확인 · 다시 시도 — 실행 취소는 두지 않는다 · 17 rev.3) */
  label: string
  onClick: () => void
  /** true면 눌러도 토스트를 닫지 않는다 — 호출부가 update로 바꾼다([다시 시도] → 진행 중) */
  keepOpen?: boolean
}

export interface ToastItem {
  id: string
  tone: ToastTone
  title: string
  description?: string
  action?: ToastAction
  /** 자동으로 닫히기까지(ms) — 0이면 닫을 때까지 */
  duration: number
  /** 타이머를 처음부터 다시 세야 할 때(중복 · 같은 자리 갱신) 올린다 */
  version: number
  closing: boolean
  onDismiss?: (reason: ToastDismissReason) => void
}

export interface ToastInput {
  tone: ToastTone
  title: string
  description?: string
  action?: ToastAction
  id?: string
  onDismiss?: (reason: ToastDismissReason) => void
}

const MAX_TOASTS = 3
/** 퇴장 애니메이션(150ms)이 끝난 뒤 목록에서 뺀다 */
const LEAVE_MS = 150

/** 시안 T0 노출 시간 — 성공 · 안내 · 중립 4초(버튼이 있으면 6초) · 주의 6초 · 오류 · 진행 중은 자동으로 닫지 않는다 */
export function toastDuration(tone: ToastTone, hasAction: boolean) {
  switch (tone) {
    case "success":
    case "info":
    case "neutral":
      return hasAction ? 6000 : 4000
    case "warning":
      return 6000
    case "error":
    case "loading":
      return 0
  }
}

/** 퇴출에서 지키는 유형 — 오류는 시안 규칙, 진행 중은 결과로 바뀌어야 해서 */
const isSticky = (tone: ToastTone) => tone === "error" || tone === "loading"

let seq = 0
const nextId = () => `toast-${Date.now().toString(36)}-${(seq++).toString(36)}`

interface ToastState {
  items: ToastItem[]
  push: (input: ToastInput) => string
  update: (id: string, input: Omit<ToastInput, "id">) => string
  close: (id: string, reason: ToastDismissReason) => void
  closeAll: () => void
}

export const useToastStore = create<ToastState>((set, get) => ({
  items: [],

  push: input => {
    const { items } = get()
    const live = items.filter(item => !item.closing)

    // 같은 id로 다시 부르면 같은 자리 갱신이다
    if (input.id && live.some(item => item.id === input.id)) {
      return get().update(input.id, input)
    }

    // 같은 문구가 연달아 오면 쌓지 않고 타이머만 다시 시작한다
    const duplicate = live.find(
      item => item.title === input.title && item.tone === input.tone
    )
    if (duplicate) {
      set({
        items: items.map(item =>
          item.id === duplicate.id
            ? { ...item, version: item.version + 1 }
            : item
        ),
      })
      return duplicate.id
    }

    const id = input.id ?? nextId()
    const item: ToastItem = {
      id,
      tone: input.tone,
      title: input.title,
      description: input.description,
      action: input.action,
      duration: toastDuration(input.tone, !!input.action),
      version: 0,
      closing: false,
      onDismiss: input.onDismiss,
    }
    set({ items: [item, ...items] })

    // 최대 3개 — 맨 아래(가장 오래된 것)부터, 오류 · 진행 중은 건너뛴다. 전부 지킬 유형이면 가장 오래된 것
    let current = get().items.filter(entry => !entry.closing)
    while (current.length > MAX_TOASTS) {
      const victim =
        [...current].reverse().find(entry => !isSticky(entry.tone)) ??
        current[current.length - 1]
      get().close(victim.id, "evict")
      current = get().items.filter(entry => !entry.closing)
    }
    return id
  },

  update: (id, input) => {
    const target = get().items.find(item => item.id === id && !item.closing)
    if (!target) {
      // 이미 닫혔으면 새로 띄운다(진행 중 토스트를 사용자가 볼 수 없게 된 경우는 없지만 방어)
      return get().push({ ...input, id })
    }
    set({
      items: get().items.map(item =>
        item.id === id
          ? {
              ...item,
              tone: input.tone,
              title: input.title,
              description: input.description,
              action: input.action,
              onDismiss: input.onDismiss,
              duration: toastDuration(input.tone, !!input.action),
              version: item.version + 1,
            }
          : item
      ),
    })
    return id
  },

  close: (id, reason) => {
    const target = get().items.find(item => item.id === id)
    if (!target || target.closing) {
      return
    }
    set({
      items: get().items.map(item =>
        item.id === id ? { ...item, closing: true } : item
      ),
    })
    target.onDismiss?.(reason)
    setTimeout(() => {
      set({ items: get().items.filter(item => item.id !== id) })
    }, LEAVE_MS)
  },

  closeAll: () => {
    get()
      .items.filter(item => !item.closing)
      .forEach(item => get().close(item.id, "api"))
  },
}))
