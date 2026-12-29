import { useCallback, useEffect, useRef, useState } from "react"
import { GUIDE_CONTENT } from "../guideContent"
import { GUIDE_PENDING_DESC } from "../guidePending"
import type { GuideMenuKey } from "../types"

/*
  사진 108장 — 빌드 때 해시 붙은 파일로 나가고, 이 모듈에는 주소 문자열만 남는다.
  이 모듈은 GuideButton이 동적 import하므로 첫 화면 번들에 들어가지 않는다.
  실제 사진은 지금 장(과 앞뒤 장 미리 받기)만 내려받는다.
*/
const IMAGE_URLS = import.meta.glob<string>("../assets/*.webp", {
  eager: true,
  query: "?url",
  import: "default",
})

const imageUrl = (file: string) => IMAGE_URLS[`../assets/${file}`]

/** 시안 21 `.ug-x` 닫기 */
const CloseIcon = () => (
  <svg
    viewBox="0 0 24 24"
    width="16"
    height="16"
    fill="none"
    stroke="currentColor"
    strokeWidth="2"
    strokeLinecap="round"
    aria-hidden="true"
  >
    <path d="M6 6l12 12M18 6 6 18" />
  </svg>
)

const BTN =
  "inline-flex h-[34px] flex-none cursor-pointer items-center justify-center whitespace-nowrap rounded-[6px] px-4 text-[13px] font-medium transition-colors disabled:cursor-not-allowed"
const BTN_SECONDARY = `${BTN} border border-sz-n-300 bg-white text-sz-n-900 hover:bg-sz-n-100 disabled:border-sz-n-200 disabled:bg-sz-n-100 disabled:text-sz-n-400`
const BTN_PRIMARY = `${BTN} bg-sz-accent-500 text-white hover:bg-sz-accent-600`

interface GuideModalProps {
  menu: GuideMenuKey
  onClose: () => void
}

/**
 * 메뉴별 사용 가이드 모달(시안 ui-partner-21-tutorial rev.4 G1~G12).
 *
 * 980 × 500 · 왼쪽 640 = 사진(비율 고정 · 설명하는 곳에 파란 테두리) / 오른쪽 = 「N / 전체」 · 제목 · 설명 ·
 * 아래 점 + [이전] [다음](마지막 장은 [닫기]). ← → 키 · 점으로 이동 · 장이 10개를 넘으면 점 간격 4px.
 * 자동으로 띄우지 않고 봤는지도 저장하지 않는다 — 열 때마다 1장부터.
 */
export default function GuideModal({ menu, onClose }: GuideModalProps) {
  const guide = GUIDE_CONTENT.find(item => item.key === menu)
  const total = guide?.steps.length ?? 0
  const [index, setIndex] = useState(0)
  const dialogRef = useRef<HTMLDivElement>(null)

  const go = useCallback(
    (next: number) => setIndex(Math.max(0, Math.min(total - 1, next))),
    [total]
  )

  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        event.preventDefault()
        onClose()
      } else if (event.key === "ArrowRight") {
        event.preventDefault()
        setIndex(current => Math.min(total - 1, current + 1))
      } else if (event.key === "ArrowLeft") {
        event.preventDefault()
        setIndex(current => Math.max(0, current - 1))
      }
    }
    document.addEventListener("keydown", handleKeyDown)
    const previousOverflow = document.body.style.overflow
    document.body.style.overflow = "hidden"
    dialogRef.current?.focus()
    return () => {
      document.removeEventListener("keydown", handleKeyDown)
      document.body.style.overflow = previousOverflow
    }
  }, [onClose, total])

  // 앞뒤 장 사진을 미리 받아 둔다 — 넘길 때 빈 칸이 보이지 않게
  useEffect(() => {
    if (!guide) return
    for (const near of [index - 1, index + 1]) {
      const step = guide.steps[near]
      if (step) new Image().src = imageUrl(step.image)
    }
  }, [guide, index])

  if (!guide || total === 0) return null

  const step = guide.steps[index]
  const isLast = index === total - 1
  const desc =
    (import.meta.env.DEV ? undefined : GUIDE_PENDING_DESC[step.image]) ??
    step.desc

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[rgba(26,27,31,0.45)]"
      onMouseDown={event => {
        if (event.target === event.currentTarget) onClose()
      }}
    >
      <div
        ref={dialogRef}
        role="dialog"
        aria-modal="true"
        aria-label={guide.title}
        tabIndex={-1}
        className="flex h-[500px] w-[980px] overflow-hidden rounded-[12px] bg-white text-left shadow-[0_16px_48px_rgba(26,27,31,0.22)] outline-none"
      >
        {/* 왼쪽 — 실제 화면 사진 + 설명하는 곳 테두리 */}
        <div className="flex w-[640px] flex-none items-center bg-sz-n-100 p-6">
          <div className="relative aspect-[780/546] w-full overflow-hidden rounded-[8px] border border-sz-n-200 bg-white">
            <div
              key={`${menu}-${index}`}
              className="absolute inset-0 animate-in duration-200 fade-in"
            >
              <img
                src={imageUrl(step.image)}
                alt={`${guide.name} 화면 ${index + 1}`}
                width={1184}
                height={829}
                decoding="async"
                className="block size-full"
              />
              {step.boxes.map(([left, top, width, height], boxIndex) => (
                <i
                  key={boxIndex}
                  aria-hidden="true"
                  className="absolute rounded-[6px] border-2 border-sz-accent-500 shadow-[0_0_0_4px_rgba(59,91,219,0.16)]"
                  style={{
                    left: `${left}%`,
                    top: `${top}%`,
                    width: `${width}%`,
                    height: `${height}%`,
                  }}
                />
              ))}
            </div>
          </div>
        </div>

        {/* 오른쪽 — 장 번호 · 제목 · 설명 · 점 + 이전/다음 */}
        <div className="flex min-w-0 flex-1 flex-col px-6 py-5">
          <div className="flex items-center justify-between text-[12px] text-sz-n-500">
            <span>{guide.title}</span>
            <button
              type="button"
              onClick={onClose}
              aria-label="닫기"
              className="-m-1.5 flex cursor-pointer rounded-[6px] p-1.5 text-sz-n-500 hover:bg-sz-n-100 hover:text-sz-n-900"
            >
              <CloseIcon />
            </button>
          </div>

          <div className="mt-14 flex-1" aria-live="polite">
            <div className="text-[12px] font-semibold text-sz-accent-600 tabular-nums">
              {index + 1} / {total}
            </div>
            <div className="mt-2 text-[18px] leading-[1.4] font-semibold break-keep text-sz-n-900">
              {step.title}
            </div>
            <div className="mt-2.5 text-[13px] leading-[1.7] break-keep text-sz-n-600">
              {desc}
            </div>
          </div>

          <div className="flex items-center justify-between gap-3">
            <div className={`flex ${total > 10 ? "gap-1" : "gap-1.5"}`}>
              {guide.steps.map((_, dotIndex) => (
                <button
                  key={dotIndex}
                  type="button"
                  onClick={() => go(dotIndex)}
                  aria-label={`${dotIndex + 1}번째 장`}
                  aria-current={dotIndex === index ? "step" : undefined}
                  className={`size-[7px] flex-none cursor-pointer rounded-full p-0 ${
                    dotIndex === index ? "bg-sz-accent-500" : "bg-sz-n-300"
                  }`}
                />
              ))}
            </div>
            <div className="flex flex-none gap-2">
              <button
                type="button"
                className={BTN_SECONDARY}
                disabled={index === 0}
                onClick={() => go(index - 1)}
              >
                이전
              </button>
              <button
                type="button"
                className={BTN_PRIMARY}
                onClick={() => (isLast ? onClose() : go(index + 1))}
              >
                {isLast ? "닫기" : "다음"}
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}
