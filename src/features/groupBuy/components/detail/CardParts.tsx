import { cn } from "@/lib/utils"
import type { ReactNode } from "react"

/** 카드 제목 줄 오른쪽 상태 글자(시안 `.v3h .st`) — 12/600 */
export function CardState(props: {
  children: ReactNode
  tone?: "neutral" | "success" | "warning" | "danger"
}) {
  const { children, tone = "neutral" } = props
  return (
    <span
      className={cn(
        "font-semibold",
        tone === "success" && "text-sz-success-text",
        tone === "warning" && "text-sz-warning-text",
        tone === "danger" && "text-sz-danger-text"
      )}
    >
      {children}
    </span>
  )
}

/** 사람이 적은 글(시안 `.v3-reason`) — 메모 · 반려 사유 · 판단 내용 */
export function ReasonBox(props: {
  title: ReactNode
  children: ReactNode
  className?: string
}) {
  return (
    <div
      className={cn(
        "rounded-[6px] bg-sz-n-50 px-3 py-2.5 text-[13px] leading-[1.55] text-sz-n-800",
        props.className
      )}
    >
      <b className="mb-0.5 block text-[12px] font-semibold text-sz-n-600">
        {props.title}
      </b>
      <span className="whitespace-pre-line [overflow-wrap:anywhere]">
        {props.children}
      </span>
    </div>
  )
}

/** 행 묶음 카드 아래 회색 한 줄(시안 `.v3-foot`) */
export function RowsFoot({ children }: { children: ReactNode }) {
  return (
    <p className="m-0 px-[18px] pb-3.5 text-[12px] leading-[1.6] text-sz-n-500">
      {children}
    </p>
  )
}

/** 값 옆 링크(시안 `.lk`) — 「계약 보기 ›」 */
export function ValueLink(props: { children: ReactNode; onClick: () => void }) {
  return (
    <button
      type="button"
      onClick={props.onClick}
      className="ml-2 cursor-pointer text-[12px] font-medium text-sz-accent-600 hover:underline"
    >
      {props.children}
    </button>
  )
}
