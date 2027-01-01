import { ModalShell } from "@/common/components/ModalShell/ModalShell"
import Btn, {
  type BtnVariant,
} from "@/features/contracts/components/shared/Btn"
import type { ReactNode } from "react"
import { createRoot } from "react-dom/client"

interface AskCardOptions {
  title: string
  /** 460px · 본문 13px(A17) — 기본은 440px · 12px(B4 · B7b) */
  large?: boolean
  /** 굵은 글자는 `<b>` */
  body: ReactNode
  /** 왼쪽부터 · `value`가 고른 결과 */
  buttons: Array<{ label: string; variant?: BtnVariant; value: boolean }>
}

let pending: Promise<boolean> | null = null

/**
 * 한 번 더 묻는 창(시안 05 `.modal.fx-cf` — A17 · B4 · B7b) — 머리 ✕ · 선 · 440px.
 * Esc · ✕는 언제나 false. 아래 창도 같은 Esc를 듣기 때문에 떠 있는 동안 다시 부르면 같은 답을 돌려준다.
 */
export function askCard(options: AskCardOptions): Promise<boolean> {
  if (pending) return pending
  const host = document.body.appendChild(document.createElement("div"))
  const root = createRoot(host)
  pending = new Promise<boolean>(resolve => {
    const close = (value: boolean) => {
      resolve(value)
      // 누른 이벤트가 끝난 뒤 걷는다
      setTimeout(() => {
        pending = null
        root.unmount()
        host.remove()
      })
    }
    root.render(
      <ModalShell
        isOpen
        title={options.title}
        width={options.large ? 460 : 440}
        onClose={() => close(false)}
        footer={options.buttons.map(button => (
          <Btn
            key={button.label}
            variant={button.variant}
            onClick={() => close(button.value)}
          >
            {button.label}
          </Btn>
        ))}
      >
        <div
          className={
            options.large
              ? "text-[13px] leading-[1.6] text-sz-n-900 [&_b]:font-bold"
              : "text-[12px] leading-[1.7] break-keep text-sz-n-700 [&_b]:font-semibold [&_b]:text-sz-n-900 [&_p]:mt-2"
          }
        >
          {options.body}
        </div>
      </ModalShell>
    )
  })
  return pending
}
