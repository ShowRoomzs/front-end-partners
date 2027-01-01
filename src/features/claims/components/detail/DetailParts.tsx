import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "@/components/ui/tooltip"
import { X } from "lucide-react"
import { useEffect } from "react"
import type { ReactNode } from "react"

/** 시안 `.ck-r .i` — 16px 원 안의 i · 올리면 근거 한 줄(말풍선) */
export function InfoTip(props: { children: ReactNode }) {
  return (
    <TooltipProvider>
      <Tooltip>
        <TooltipTrigger asChild>
          <button
            type="button"
            aria-label="설명 보기"
            className="inline-flex size-4 shrink-0 cursor-help items-center justify-center rounded-full border border-sz-n-300 text-[10px] font-semibold text-sz-n-500"
          >
            i
          </button>
        </TooltipTrigger>
        <TooltipContent
          side="bottom"
          align="end"
          className="max-w-[240px] text-[11px] leading-[1.5] text-wrap"
        >
          {props.children}
        </TooltipContent>
      </Tooltip>
    </TooltipProvider>
  )
}

/** 시안 `.v3c` + `.v3h` — 상세 모달 왼쪽 카드. 줄 카드(`.ck-g`)는 `rows`, 자유 본문(`.v3b`)은 children만 쓴다 */
export function DetailCard(props: {
  title: ReactNode
  /** 제목 줄 오른쪽 회색 한 줄 */
  note?: ReactNode
  /** 라벨 · 값 줄(`InfoRow`)만 담는 카드 */
  rows?: boolean
  children: ReactNode
}) {
  const { title, note, rows = false, children } = props
  return (
    <section className="rounded-[8px] border border-sz-n-200 bg-white">
      <div className="flex items-center justify-between gap-3 px-5 pt-3.5">
        <h3 className="m-0 text-[14px] font-semibold text-sz-n-900">{title}</h3>
        {note && (
          <span className="shrink-0 text-[12px] text-sz-n-500">{note}</span>
        )}
      </div>
      {rows ? (
        <div className="border-t border-sz-n-100 pb-2 pt-1">{children}</div>
      ) : (
        <div className="px-5 pb-4 pt-3">{children}</div>
      )}
    </section>
  )
}

/** 시안 `.ck-r` — 라벨 140 · 값 13/500 · 오른쪽 끝 i */
export function InfoRow(props: {
  label: ReactNode
  children: ReactNode
  /** 값 아래 회색 한 줄 — 짧은 보조만. 긴 근거는 `tip`으로 */
  sub?: ReactNode
  tip?: ReactNode
}) {
  return (
    <div className="grid grid-cols-[140px_minmax(0,1fr)_20px] items-start gap-3 px-5 py-[9px] text-[13px]">
      <span className="text-sz-n-600">{props.label}</span>
      <div className="min-w-0 font-medium tabular-nums text-sz-n-900">
        {props.children}
        {props.sub && (
          <div className="mt-[3px] text-[11px] font-normal leading-[1.5] text-sz-n-500">
            {props.sub}
          </div>
        )}
      </div>
      {props.tip ? (
        <span className="mt-0.5 flex">
          <InfoTip>{props.tip}</InfoTip>
        </span>
      ) : (
        <span />
      )}
    </div>
  )
}

/** 값 옆 회색 보조 「· 010-****-5520」 */
export function Dim({ children }: { children: ReactNode }) {
  return <span className="font-normal text-sz-n-500">{children}</span>
}

/** 시안 `.rf-f .mlabel` — 폼 라벨 11 회색 */
export function FormLabel(props: {
  children: ReactNode
  required?: boolean
  extra?: ReactNode
}) {
  return (
    <div className="mb-1 text-[11px] font-medium text-sz-n-600">
      {props.children}
      {props.required && <span className="ml-0.5 text-sz-danger-text">*</span>}
      {props.extra && (
        <span className="ml-1.5 text-[10px] font-normal text-sz-n-500">
          {props.extra}
        </span>
      )}
    </div>
  )
}

/**
 * 시안 `.modal.wide` — 1040px · 헤더(제목 + 배지 + [‹ 이전][다음 ›] + ✕) · 왼쪽 카드 + 오른쪽 패널 300px(`.mk3`).
 * 모달 위에 모달을 띄우지 않는다 — 반려 · 사유 번복 폼은 왼쪽 맨 위 카드로 펼친다.
 */
export function WideModal(props: {
  title: ReactNode
  onClose: () => void
  onPrev?: () => void
  onNext?: () => void
  children: ReactNode
}) {
  const { title, onClose, onPrev, onNext, children } = props

  useEffect(() => {
    const handleKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") onClose()
    }
    document.addEventListener("keydown", handleKey)
    document.body.style.overflow = "hidden"
    return () => {
      document.removeEventListener("keydown", handleKey)
      document.body.style.overflow = "unset"
    }
  }, [onClose])

  const NAV =
    "inline-flex h-8 cursor-pointer items-center gap-[5px] whitespace-nowrap rounded-[6px] border border-sz-n-300 bg-white px-3 text-[12px] font-medium text-sz-n-700 hover:border-sz-n-400 hover:bg-sz-n-100 hover:text-sz-n-900 disabled:cursor-not-allowed disabled:text-sz-n-300 disabled:hover:bg-white"

  return (
    <div className="fixed inset-0 z-40 flex items-center justify-center bg-[rgba(26,27,31,0.4)]">
      <div className="flex max-h-[92vh] w-[1040px] flex-col overflow-hidden rounded-[8px] bg-white shadow-[0_8px_24px_rgba(26,27,31,0.12),0_2px_6px_rgba(26,27,31,0.08)]">
        <div className="flex shrink-0 items-center justify-between border-b border-sz-n-200 px-5 py-3.5 text-[13px] font-semibold">
          <span className="flex items-center gap-2.5">{title}</span>
          <span className="ml-auto flex items-center gap-1.5">
            <button
              type="button"
              className={NAV}
              disabled={!onPrev}
              onClick={onPrev}
            >
              ‹ 이전
            </button>
            <button
              type="button"
              className={NAV}
              disabled={!onNext}
              onClick={onNext}
            >
              다음 ›
            </button>
            <button
              type="button"
              aria-label="닫기"
              onClick={onClose}
              className="ml-1.5 cursor-pointer text-sz-n-400 hover:text-sz-n-600"
            >
              <X className="-my-1 -mr-1 size-[19px]" aria-hidden />
            </button>
          </span>
        </div>
        <div className="min-h-0 overflow-y-auto bg-sz-n-50">{children}</div>
      </div>
    </div>
  )
}
