import { useProposalOptions } from "@/features/proposals/hooks/useProposalOptions"
import { useProposalDetail } from "@/features/proposals/hooks/useProposalQueries"
import type {
  ProposalContent,
  ProposalListItem,
} from "@/features/proposals/types"
import { mmdd, replyDueDate } from "@/features/proposals/utils/period"
import { cn } from "@/lib/utils"
import { ChevronDown, X } from "lucide-react"
import { useEffect, useRef, useState } from "react"

const optionSub = (item: ProposalListItem) =>
  `상품 ${item.productCount} · 수락 ${item.acceptedCount} · 거절 ${item.rejectedCount}`

/** 고른 뒤 — 「상품 2 · 공구 2월 15일 ~ 2월 21일 (7일) · 회신 기한 12.30까지」(A16) */
function selectedSub(productCount: number, content: ProposalContent) {
  const due = replyDueDate(content)
  return [
    `상품 ${productCount}`,
    content.periodText && `공구 ${content.periodText}`,
    due && `회신 기한 ${mmdd(due)}까지`,
  ]
    .filter(Boolean)
    .join(" · ")
}

/**
 * 제안서 고르기(04 B2 · A16) — 시안 `.pp-sel` + `.pp-dd`.
 *
 * 처음엔 「붙이지 않기」(12.16) · 「기본」 제안서 표시 없음(12.19) ·
 * 이 사람에게 답을 기다리는 제안서는 회색으로 고를 수 없음 · 맨 아래 「+ 새 제안서 만들기」(새 탭).
 * 고르면 칸 오른쪽 ✕로 다시 뺄 수 있다. `required`(A16)면 「붙이지 않기」 줄이 없다.
 */
export default function ProposalPicker(props: {
  value: number | null
  onChange: (proposalId: number | null) => void
  /** 이 사람에게 이미 답을 기다리는 제안서 */
  waitingProposalIds?: Array<number>
  required?: boolean
  disabled?: boolean
}) {
  const {
    value,
    onChange,
    waitingProposalIds = [],
    required = false,
    disabled = false,
  } = props
  const { data: options = [] } = useProposalOptions()
  const { data: detail } = useProposalDetail(value)
  const [isOpen, setIsOpen] = useState(false)
  const boxRef = useRef<HTMLDivElement>(null)
  const selected = options.find(item => item.proposalId === value) ?? null

  useEffect(() => {
    if (!isOpen) return
    const handle = (event: MouseEvent) => {
      if (!boxRef.current?.contains(event.target as Node)) setIsOpen(false)
    }
    document.addEventListener("mousedown", handle)
    return () => document.removeEventListener("mousedown", handle)
  }, [isOpen])

  return (
    <div ref={boxRef} className="relative">
      <div
        className={cn(
          "flex items-center gap-2.5 rounded-[6px] border border-sz-n-300 bg-white px-3 py-[9px]",
          disabled && "cursor-not-allowed opacity-50"
        )}
      >
        <button
          type="button"
          disabled={disabled}
          onClick={() => setIsOpen(open => !open)}
          className="min-w-0 flex-1 text-left disabled:cursor-not-allowed"
        >
          {selected ? (
            <span className="block truncate text-[13px] font-medium text-sz-n-900">
              {selected.title}
              <small className="block text-[11px] font-normal text-sz-n-500">
                {detail
                  ? selectedSub(selected.productCount, detail.content)
                  : `상품 ${selected.productCount}`}
              </small>
            </span>
          ) : (
            <span className="block text-[13px] text-sz-n-500">
              제안서 고르기
              {!required && (
                <small className="block text-[11px] text-sz-n-500">
                  붙이지 않아도 돼요 · 그럼 메시지와 첨부 파일만 가요
                </small>
              )}
            </span>
          )}
        </button>
        {selected && !required && (
          <button
            type="button"
            aria-label="제안서 빼기"
            disabled={disabled}
            onClick={() => onChange(null)}
            className="-mr-0.5 flex size-6 shrink-0 items-center justify-center rounded-[6px] text-sz-n-400 hover:bg-sz-n-100 hover:text-sz-n-700"
          >
            <X className="size-3.5" aria-hidden />
          </button>
        )}
        <ChevronDown className="size-3.5 shrink-0 text-sz-n-400" aria-hidden />
      </div>

      {isOpen && (
        <div className="mt-1 max-h-[260px] overflow-y-auto rounded-[8px] border border-sz-n-200 bg-white shadow-[0_8px_24px_rgba(26,27,31,0.12)]">
          {!required && (
            <button
              type="button"
              onClick={() => {
                onChange(null)
                setIsOpen(false)
              }}
              className={cn(
                "block w-full border-b border-sz-n-100 px-3 py-[9px] text-left text-[12px] text-sz-n-900 hover:bg-sz-n-50",
                value === null && "bg-sz-accent-50"
              )}
            >
              <b className="block font-medium">붙이지 않기</b>
              <span className="text-[11px] text-sz-n-500">
                메시지 · 첨부 파일만 보내요
              </span>
            </button>
          )}
          {options.map(item => {
            const isWaiting = waitingProposalIds.includes(item.proposalId)
            const isOff = isWaiting
            return (
              <button
                key={item.proposalId}
                type="button"
                disabled={isOff}
                onClick={() => {
                  onChange(item.proposalId)
                  setIsOpen(false)
                }}
                className={cn(
                  "block w-full border-b border-sz-n-100 px-3 py-[9px] text-left text-[12px] hover:bg-sz-n-50 disabled:cursor-not-allowed disabled:hover:bg-white",
                  value === item.proposalId && "bg-sz-accent-50"
                )}
              >
                <b
                  className={cn(
                    "block font-medium",
                    isOff ? "text-sz-n-400" : "text-sz-n-900"
                  )}
                >
                  {item.title}
                  {isWaiting && (
                    <span className="ml-2 text-[11px] font-normal text-sz-n-500">
                      답을 기다리는 중
                    </span>
                  )}
                </b>
                <span className="text-[11px] text-sz-n-500">
                  {optionSub(item)}
                </span>
              </button>
            )
          })}
          <a
            href="/proposals/new"
            target="_blank"
            rel="noreferrer"
            className="block px-3 py-[9px] text-[12px] font-medium text-sz-accent-600 hover:bg-sz-n-50"
          >
            + 새 제안서 만들기
          </a>
        </div>
      )}
    </div>
  )
}
