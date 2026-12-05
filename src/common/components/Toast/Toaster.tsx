import { useEffect, useRef, useState, type SyntheticEvent } from "react"
import { cn } from "@/lib/utils"
import { HEADER_HEIGHT } from "@/common/components/MainLayout/config"
import {
  useToastStore,
  type ToastItem,
  type ToastTone,
} from "@/common/components/Toast/toastStore"

/**
 * 파트너센터 토스트(ui-partner-17-toast rev.1).
 *
 * 위치: 탑바 바로 아래 우측 — 위 56 + 16 = 72px · 오른쪽 24px(본문 패딩) · 폭 360 고정.
 * 층: 본문 < 종 드롭다운 < 모달(z-40 · z-50) < 토스트(z-60) — 모달 안 작업의 결과도 보인다.
 * 포커스를 옮기지 않는다 · Esc는 가장 최근 토스트를 닫는다(모달이 열려 있으면 모달이 먼저).
 */

const TOP = HEADER_HEIGHT + 16

/** 아이콘 원 색(시안 T0 「색 · 접근성」) — 색은 18px 원에만 쓰고 면은 흰색 */
const ICON_BG: Record<ToastTone, string> = {
  success: "bg-sz-success-text",
  info: "bg-sz-accent-500",
  warning: "bg-sz-warning-text",
  error: "bg-sz-danger-text",
  neutral: "bg-sz-n-600",
  loading: "bg-transparent",
}

/** 열린 모달이 있는지 — 있으면 Esc는 모달 몫이다 */
function isModalOpen() {
  return !!document.querySelector(
    '[role="dialog"], [aria-modal="true"], .fixed.inset-0'
  )
}

export function Toaster() {
  const items = useToastStore(state => state.items)
  const close = useToastStore(state => state.close)

  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key !== "Escape" || isModalOpen()) {
        return
      }
      // 맨 위가 가장 최근 — 진행 중은 닫기 버튼이 없어 Esc로도 닫지 않는다
      const latest = useToastStore
        .getState()
        .items.find(item => !item.closing && item.tone !== "loading")
      if (latest) {
        close(latest.id, "close")
      }
    }
    document.addEventListener("keydown", handleKeyDown)
    return () => document.removeEventListener("keydown", handleKeyDown)
  }, [close])

  return (
    <div
      className="pointer-events-none fixed right-6 z-[60] flex flex-col gap-2"
      style={{ top: TOP }}
    >
      {items.map(item => (
        <ToastCard key={item.id} item={item} />
      ))}
    </div>
  )
}

function ToastCard({ item }: { item: ToastItem }) {
  const close = useToastStore(state => state.close)
  const [paused, setPaused] = useState(false)
  const remaining = useRef(item.duration)
  const barRef = useRef<HTMLElement>(null)

  // 중복 · 같은 자리 갱신이면 처음부터 다시 센다
  useEffect(() => {
    remaining.current = item.duration
    if (barRef.current) {
      barRef.current.style.width = "100%"
    }
  }, [item.version, item.duration])

  // 남은 시간 — 마우스를 올리거나 포커스가 들어오면 멈추고, 벗어나면 남은 시간부터 다시 흐른다
  useEffect(() => {
    if (!item.duration || paused || item.closing) {
      return
    }
    let last = performance.now()
    let frame = 0
    const tick = (now: number) => {
      remaining.current -= now - last
      last = now
      if (barRef.current) {
        barRef.current.style.width = `${Math.max(0, (remaining.current / item.duration) * 100)}%`
      }
      if (remaining.current <= 0) {
        close(item.id, "auto")
        return
      }
      frame = requestAnimationFrame(tick)
    }
    frame = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(frame)
  }, [item.id, item.version, item.duration, paused, item.closing, close])

  // 토스트를 눌러도 아래 레이어(드롭다운 바깥 클릭 감지 등)로 새지 않게 한다
  const stop = (event: SyntheticEvent) => event.stopPropagation()

  const handleAction = () => {
    if (!item.action) {
      return
    }
    item.action.onClick()
    if (!item.action.keepOpen) {
      close(item.id, "action")
    }
  }

  return (
    <div
      role={item.tone === "error" ? "alert" : "status"}
      onMouseDown={stop}
      onPointerDown={stop}
      onClick={stop}
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
      onFocus={() => setPaused(true)}
      onBlur={event => {
        if (!event.currentTarget.contains(event.relatedTarget as Node)) {
          setPaused(false)
        }
      }}
      className={cn(
        "pointer-events-auto relative flex w-[360px] max-w-[calc(100vw-32px)] items-start gap-2.5 overflow-hidden rounded-[8px] border bg-white py-3 pr-2.5 pl-3.5 shadow-[0_8px_24px_rgba(26,27,31,0.12),0_2px_6px_rgba(26,27,31,0.08)] motion-reduce:animate-none",
        paused ? "border-sz-n-300" : "border-sz-n-200",
        item.closing
          ? "animate-[sz-toast-out_150ms_ease-in_both]"
          : "animate-[sz-toast-in_200ms_ease-out_both]"
      )}
    >
      <span
        className={cn(
          "mt-px flex size-[18px] shrink-0 items-center justify-center rounded-full text-white",
          ICON_BG[item.tone]
        )}
      >
        <ToneIcon tone={item.tone} />
      </span>

      <div className="min-w-0 flex-1">
        <div
          className="line-clamp-2 text-[13px] leading-[1.5] font-medium text-sz-n-900"
          title={item.title}
        >
          {item.title}
        </div>
        {item.description && (
          <div className="mt-0.5 text-[12px] leading-[1.55] text-sz-n-600">
            {item.description}
          </div>
        )}
      </div>

      {/* 진행 중은 닫기 버튼이 없다 — 끝나면 같은 자리에서 결과로 바뀐다 */}
      {item.tone !== "loading" && (
        <div className="flex shrink-0 items-center gap-0.5">
          {item.action && (
            <button
              type="button"
              onClick={handleAction}
              className={cn(
                "h-[22px] cursor-pointer rounded-[4px] px-1.5 text-[12px] font-semibold whitespace-nowrap",
                item.tone === "error"
                  ? "text-sz-danger-text hover:bg-sz-danger-bg"
                  : "text-sz-accent-500 hover:bg-sz-accent-50"
              )}
            >
              {item.action.label}
            </button>
          )}
          <button
            type="button"
            aria-label="닫기"
            onClick={() => close(item.id, "close")}
            className="flex size-[22px] cursor-pointer items-center justify-center rounded-[4px] p-0 text-sz-n-500 hover:bg-sz-n-100 hover:text-sz-n-900"
          >
            <svg viewBox="0 0 24 24" className="size-3" aria-hidden>
              <line
                x1="6"
                y1="6"
                x2="18"
                y2="18"
                stroke="currentColor"
                strokeWidth="2.2"
                strokeLinecap="round"
              />
              <line
                x1="18"
                y1="6"
                x2="6"
                y2="18"
                stroke="currentColor"
                strokeWidth="2.2"
                strokeLinecap="round"
              />
            </svg>
          </button>
        </div>
      )}

      {/* 남은 시간 선 — 자동으로 닫히는 토스트에만(없으면 「닫을 때까지」라는 표시) */}
      {item.duration > 0 && (
        <div className="absolute inset-x-0 bottom-0 h-0.5 bg-sz-n-100">
          <i ref={barRef} className="block h-full w-full bg-sz-n-300" />
        </div>
      )}
    </div>
  )
}

/** 유형마다 모양이 다르다(✓ · i · ! · ×) — 색만으로 구분하지 않는다 */
function ToneIcon({ tone }: { tone: ToastTone }) {
  if (tone === "loading") {
    return (
      <span className="size-4 animate-[spin_0.8s_linear_infinite] rounded-full border-2 border-sz-accent-100 border-t-sz-accent-500" />
    )
  }
  return (
    <svg viewBox="0 0 24 24" className="size-[11px]" aria-hidden>
      {(tone === "success" || tone === "neutral") && (
        <polyline
          points="20 6 9 17 4 12"
          fill="none"
          stroke="currentColor"
          strokeWidth="3.2"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      )}
      {tone === "info" && (
        <>
          <line
            x1="12"
            y1="11"
            x2="12"
            y2="18"
            stroke="currentColor"
            strokeWidth="3.4"
            strokeLinecap="round"
          />
          <circle cx="12" cy="6" r="2" fill="currentColor" />
        </>
      )}
      {tone === "warning" && (
        <>
          <line
            x1="12"
            y1="5"
            x2="12"
            y2="13"
            stroke="currentColor"
            strokeWidth="3.4"
            strokeLinecap="round"
          />
          <circle cx="12" cy="18.5" r="2" fill="currentColor" />
        </>
      )}
      {tone === "error" && (
        <>
          <line
            x1="7"
            y1="7"
            x2="17"
            y2="17"
            stroke="currentColor"
            strokeWidth="3.2"
            strokeLinecap="round"
          />
          <line
            x1="17"
            y1="7"
            x2="7"
            y2="17"
            stroke="currentColor"
            strokeWidth="3.2"
            strokeLinecap="round"
          />
        </>
      )}
    </svg>
  )
}
