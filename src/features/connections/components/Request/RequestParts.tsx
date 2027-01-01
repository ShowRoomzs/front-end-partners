import { requestService } from "@/features/connections/services/requestService"
import { getAttachmentIcon } from "@/features/connections/utils/attachmentIcon"
import { downloadAttachment } from "@/features/connections/utils/download"
import type {
  RequestAttachment,
  SentProposal,
} from "@/features/connections/types"
import { DownloadIcon } from "@/features/connections/components/icons"
import {
  formatBytes,
  formatDuration,
} from "@/features/connections/utils/format"
import Btn from "@/features/contracts/components/shared/Btn"
import { proposalSubLine } from "@/features/connections/utils/requestStatus"
import { TEXTAREA_CLASS } from "@/features/contracts/components/shared/styles"
import { cn } from "@/lib/utils"
import type { ComponentProps, ReactNode } from "react"

/** 창의 칸 이름(시안 05 `.mlab`) — 오른쪽 끝에 「필수」 · 「선택 · 0 / 200」 */
export function FieldLabel(props: { children: ReactNode; aside?: string }) {
  return (
    <div className="mb-1.5 flex justify-between text-[12px] font-medium text-sz-n-700">
      {props.children}
      {props.aside && (
        <span className="text-[11px] font-normal text-sz-n-500">
          {props.aside}
        </span>
      )}
    </div>
  )
}

/** 창의 글상자(시안 05 `.mta`) */
export function RequestTextarea(props: ComponentProps<"textarea">) {
  return (
    <textarea
      {...props}
      className={cn(
        TEXTAREA_CLASS,
        "mb-[7px] block min-h-[96px] resize-none px-[11px] py-[9px] leading-[1.6] disabled:bg-sz-n-50 disabled:text-sz-n-400",
        props.className
      )}
    />
  )
}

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

/** 시안 `.rqc-p.rq-p` — 제목 · 상품 수 · 공구 기간 · [제안서 보기] */
export function ProposalMiniCard(props: {
  proposal: Pick<SentProposal, "title" | "productCount" | "periodText">
  onView: () => void
}) {
  const { proposal, onView } = props
  return (
    <div className="flex items-center gap-3 rounded-[6px] border border-sz-n-200 bg-white px-3 py-2.5">
      <div className="min-w-0 flex-1">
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

/**
 * 연결 요청 · 제안서 첨부(누르면 다운로드) — 받을 때마다 서명 주소를 새로 받는다.
 * `request` = 연결 요청 첨부(`/seller/connection-requests/attachments/{id}/download`) ·
 * `thread` = 스레드 첨부(초안 카드).
 */
export function RequestAttachmentChips(props: {
  attachments: Array<RequestAttachment>
  source?: "request" | "thread"
  /** 아이콘 28px(카드 · 패널 안) · 38px(초안 카드 · 보낸 요청 · 문서 `doc` — 한 줄에 나눠 채움) */
  size?: "sm" | "lg" | "doc"
  className?: string
}) {
  const { attachments, source = "request", size = "sm", className } = props
  const download = (attachmentId: number) =>
    source === "request"
      ? requestService.downloadAttachment(attachmentId).catch(() => {
          // 실패 사유는 apiInstance가 토스트로 띄운다
        })
      : downloadAttachment(attachmentId)
  if (attachments.length === 0) return null
  return (
    <div
      className={cn("flex flex-wrap gap-2 [&.flex-col>*]:flex-none", className)}
    >
      {attachments.map(attachment => {
        const icon = getAttachmentIcon(attachment.fileName)
        return (
          <button
            key={attachment.attachmentId}
            type="button"
            onClick={() => void download(attachment.attachmentId)}
            className={cn(
              "group flex min-w-0 items-center gap-2.5 rounded-[6px] border border-sz-n-200 bg-white text-left hover:bg-sz-n-50",
              size === "sm"
                ? "flex-1 basis-[200px] px-2.5 py-2"
                : size === "doc"
                  ? "flex-1 basis-[200px] px-3 py-2.5"
                  : source === "request"
                    ? "w-[260px] px-3 py-2.5"
                    : "w-full px-2.5 py-2"
            )}
          >
            <span
              className={cn(
                "flex shrink-0 items-center justify-center rounded-[6px] font-bold text-white",
                size === "sm"
                  ? "h-7 w-7 text-[7px]"
                  : "h-[38px] w-[38px] text-[9px]",
                icon.colorClass
              )}
            >
              {icon.label}
            </span>
            <span className="min-w-0 flex-1">
              <span className="block truncate text-[12px] font-semibold text-sz-n-900">
                {attachment.fileName}
              </span>
              <span className="mt-0.5 block text-[11px] text-sz-n-500">
                {[
                  attachment.durationSeconds != null &&
                    formatDuration(attachment.durationSeconds),
                  formatBytes(attachment.sizeBytes),
                ]
                  .filter(Boolean)
                  .join(" · ")}
              </span>
            </span>
            <span className="flex size-8 shrink-0 items-center justify-center rounded-[6px] text-sz-n-400 group-hover:bg-sz-n-100 group-hover:text-sz-n-700">
              <DownloadIcon />
            </span>
          </button>
        )
      })}
    </div>
  )
}
