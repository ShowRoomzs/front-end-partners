import { getAttachmentIcon } from "@/features/connections/utils/attachmentIcon"
import type {
  RequestAttachment,
  SentProposal,
} from "@/features/connections/types"
import { formatBytes } from "@/features/connections/utils/format"
import Btn from "@/features/contracts/components/shared/Btn"
import {
  proposalStatusText,
  proposalSubLine,
} from "@/features/connections/utils/requestStatus"
import { cn } from "@/lib/utils"
import type { ReactNode } from "react"

export function StatusText(props: {
  tone: "ok" | "wait" | "muted"
  children: ReactNode
  className?: string
}) {
  return (
    <span
      className={cn(
        "text-[11px] whitespace-nowrap",
        props.tone === "ok"
          ? "font-semibold text-sz-success-text"
          : props.tone === "wait"
            ? "text-sz-n-700"
            : "text-sz-n-500",
        props.className
      )}
    >
      {props.children}
    </span>
  )
}

/** 시안 `.rqc-p` — 「제안서」 + 상태 · 제목 · 상품 수 · 공구 기간 · [제안서 보기] */
export function ProposalMiniCard(props: {
  proposal: SentProposal
  onView: () => void
  showStatus?: boolean
  className?: string
}) {
  const { proposal, onView, showStatus = false, className } = props
  const status = proposalStatusText(proposal)
  return (
    <div
      className={cn(
        "flex items-center gap-3 rounded-[6px] border border-sz-n-200 bg-sz-n-50 px-3 py-2.5",
        className
      )}
    >
      <div className="min-w-0 flex-1">
        <div className="flex items-center justify-between gap-2 text-[11px] text-sz-n-500">
          제안서
          {showStatus && (
            <StatusText tone={status.tone}>{status.text}</StatusText>
          )}
        </div>
        <div className="mt-0.5 truncate text-[12px] font-semibold text-sz-n-900">
          {proposal.title}
        </div>
        <div className="mt-px truncate text-[11px] text-sz-n-600">
          {proposalSubLine(proposal)}
        </div>
      </div>
      <Btn variant="secondary" className="shrink-0" onClick={onView}>
        제안서 보기
      </Btn>
    </div>
  )
}

/** 연결 요청 · 제안서 첨부(누르면 내려받기) */
export function RequestAttachmentChips(props: {
  attachments: Array<RequestAttachment>
  className?: string
}) {
  const { attachments, className } = props
  if (attachments.length === 0) return null
  return (
    <div className={cn("flex flex-wrap gap-2", className)}>
      {attachments.map(attachment => {
        const icon = getAttachmentIcon(attachment.fileName)
        return (
          <a
            key={attachment.attachmentId}
            href={attachment.fileUrl ?? undefined}
            download={attachment.fileName}
            target="_blank"
            rel="noreferrer"
            aria-disabled={!attachment.fileUrl}
            className="flex min-w-0 flex-1 basis-[200px] items-center gap-2.5 rounded-[6px] border border-sz-n-200 bg-white px-2.5 py-2 no-underline hover:bg-sz-n-50"
          >
            <span
              className={cn(
                "flex h-7 w-7 shrink-0 items-center justify-center rounded-[6px] text-[7px] font-bold text-white",
                icon.colorClass
              )}
            >
              {icon.label}
            </span>
            <span className="min-w-0 flex-1">
              <span className="block truncate text-[12px] font-semibold text-sz-n-900">
                {attachment.fileName}
              </span>
              <span className="block text-[11px] text-sz-n-500">
                {formatBytes(attachment.sizeBytes)}
              </span>
            </span>
          </a>
        )
      })}
    </div>
  )
}
