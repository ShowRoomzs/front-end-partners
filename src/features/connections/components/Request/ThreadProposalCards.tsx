import { RequestAttachmentChips } from "@/features/connections/components/Request/RequestParts"
import {
  mmdd,
  proposalStatusText,
  proposalSubLine,
} from "@/features/connections/utils/requestStatus"
import type {
  SentConnectionRequest,
  SentProposal,
} from "@/features/connections/types"
import { formatMessageTime } from "@/features/connections/utils/format"
import Btn from "@/features/contracts/components/shared/Btn"
import { cn } from "@/lib/utils"

/** 시안 `.rqc-p` 안쪽 — 제목 · 상품 수 · 공구 기간 · [제안서 보기] */
function ProposalBlock(props: {
  proposal: SentProposal
  onView: () => void
  boxed: boolean
}) {
  const { proposal, onView, boxed } = props
  return (
    <div
      className={cn(
        "flex items-center gap-3",
        boxed
          ? "mt-3 rounded-[6px] border border-sz-n-200 bg-sz-n-50 px-3 py-2.5"
          : "px-3.5 py-3"
      )}
    >
      <div className="min-w-0 flex-1">
        <div className="text-[11px] text-sz-n-500">제안서</div>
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
 * 카드 아래 줄(시안 `.rqc-a`) — 상태 · 브랜드만 「보내기 취소」(A17 · 기다리는 중일 때만) ·
 * 수락이면 초록 바탕 + [이 조건으로 계약 작성](A14).
 */
function ProposalFooter(props: {
  proposal: SentProposal
  onCancel: () => void
  onCreateContract: () => void
}) {
  const { proposal, onCancel, onCreateContract } = props
  const status = proposalStatusText(proposal)
  const isAccepted = proposal.status === "ACCEPTED"
  return (
    <div
      className={cn(
        "flex items-center gap-1.5 px-3.5",
        isAccepted
          ? "rounded-b-[8px] bg-sz-success-bg py-2"
          : "border-t border-sz-n-200 py-2.5"
      )}
    >
      <span
        className={cn(
          "flex-1 text-[12px]",
          status.tone === "ok"
            ? "font-semibold text-sz-success-text"
            : status.tone === "wait"
              ? "text-sz-n-600"
              : "text-sz-n-500"
        )}
      >
        {status.text}
      </span>
      {proposal.status === "WAITING" && (
        <button
          type="button"
          onClick={onCancel}
          className="shrink-0 text-[12px] text-sz-n-700 underline underline-offset-2"
        >
          보내기 취소
        </button>
      )}
      {isAccepted && (
        <Btn
          variant="secondary"
          className="h-7 shrink-0 bg-white px-2.5"
          onClick={onCreateContract}
        >
          이 조건으로 계약 작성
        </Btn>
      )}
    </div>
  )
}

interface CardActions {
  /** 패널에서 고른 · 03a [대화방 열기]로 온 카드 — 인디고 테두리 */
  highlightedId: number | null
  onView: (proposal: SentProposal) => void
  onCancel: (proposal: SentProposal) => void
  onCreateContract: (proposal: SentProposal) => void
}

/** 그날 대화의 회색 한 줄(시안 `.th-sys`) */
export function ThreadSysLine(props: { children: React.ReactNode }) {
  return (
    <div className="self-center text-center text-[11px] text-sz-n-500">
      {props.children}
    </div>
  )
}

/**
 * 대화방 첫 카드(04 A12) — 수락된 연결 요청의 메시지 · 제안서 · 첨부(보낸 때 사본). 아래 한 줄
 * 「12.10 ○○님이 연결 요청을 수락했어요」(자동 안내 E1).
 */
export function FirstRequestCard(
  props: CardActions & {
    request: SentConnectionRequest
    counterpartName: string
  }
) {
  const { request, counterpartName, highlightedId, ...actions } = props
  const proposal = request.proposal
  return (
    <>
      <div
        id={proposal ? `sent-proposal-${proposal.sentProposalId}` : undefined}
        className={cn(
          "w-[500px] max-w-full self-center rounded-[8px] border bg-white px-4 pt-3.5 text-left",
          proposal && highlightedId === proposal.sentProposalId
            ? "border-sz-accent-500 shadow-[0_0_0_1px_var(--color-sz-accent-500)]"
            : "border-sz-n-200",
          !proposal && "pb-3.5"
        )}
      >
        <div className="flex items-center justify-between gap-2.5 text-[12px]">
          <b className="font-semibold text-sz-n-900">연결 요청</b>
          <span className="text-[11px] whitespace-nowrap text-sz-n-500">
            {mmdd(request.sentAt)} 보냄
            {request.decidedAt && ` · ${mmdd(request.decidedAt)} 연결`}
          </span>
        </div>
        {request.message && (
          <div className="mt-2 text-[13px] leading-[1.6] break-words whitespace-pre-wrap text-sz-n-900">
            {request.message}
          </div>
        )}
        {proposal && (
          <ProposalBlock
            proposal={proposal}
            boxed
            onView={() => actions.onView(proposal)}
          />
        )}
        <RequestAttachmentChips
          attachments={request.attachments}
          className="mt-2"
        />
        {proposal && (
          <div className="-mx-4 mt-3">
            <ProposalFooter
              proposal={proposal}
              onCancel={() => actions.onCancel(proposal)}
              onCreateContract={() => actions.onCreateContract(proposal)}
            />
          </div>
        )}
      </div>
      {request.decidedAt && (
        <ThreadSysLine>
          {mmdd(request.decidedAt)} {counterpartName}님이 연결 요청을 수락했어요
        </ThreadSysLine>
      )}
    </>
  )
}

/**
 * 대화방으로 보낸 제안서(04 A12 · A14 · A17 · 03a P3i) — 메시지 · 첨부는 카드 위 말풍선, 카드는 내 쪽(오른쪽).
 * 답했거나 취소한 날에는 회색 한 줄을 함께 남긴다.
 */
export function ThreadProposalCard(
  props: CardActions & {
    proposal: SentProposal
    counterpartName: string
  }
) {
  const { proposal, counterpartName, highlightedId, ...actions } = props
  return (
    <>
      {(proposal.message || proposal.attachments.length > 0) && (
        <div className="ml-auto flex max-w-[70%] flex-col items-end">
          {proposal.message && (
            <div className="rounded-[12px] rounded-tr-[4px] bg-sz-accent-500 px-3.5 py-2.5 text-[13px] leading-[1.6] break-words whitespace-pre-wrap text-white">
              {proposal.message}
            </div>
          )}
          <RequestAttachmentChips
            attachments={proposal.attachments}
            className="mt-1.5 w-[300px]"
          />
        </div>
      )}
      <div className="ml-auto flex items-end gap-1.5">
        <span className="text-[11px] text-sz-n-400">
          {formatMessageTime(proposal.sentAt)}
        </span>
        <div
          id={`sent-proposal-${proposal.sentProposalId}`}
          className={cn(
            "w-[360px] max-w-full rounded-[8px] border bg-white text-left",
            highlightedId === proposal.sentProposalId
              ? "border-sz-accent-500 shadow-[0_0_0_1px_var(--color-sz-accent-500)]"
              : "border-sz-n-200"
          )}
        >
          <ProposalBlock
            proposal={proposal}
            boxed={false}
            onView={() => actions.onView(proposal)}
          />
          <ProposalFooter
            proposal={proposal}
            onCancel={() => actions.onCancel(proposal)}
            onCreateContract={() => actions.onCreateContract(proposal)}
          />
        </div>
      </div>
      {proposal.decidedAt && proposal.status === "ACCEPTED" && (
        <ThreadSysLine>
          {mmdd(proposal.decidedAt)} {counterpartName}님이 「{proposal.title}
          」을 수락했어요
        </ThreadSysLine>
      )}
      {proposal.decidedAt && proposal.status === "REJECTED" && (
        <ThreadSysLine>
          {mmdd(proposal.decidedAt)} {counterpartName}님이 「{proposal.title}
          」을 거절했어요
        </ThreadSysLine>
      )}
      {proposal.decidedAt && proposal.status === "CANCELED" && (
        <ThreadSysLine>
          {mmdd(proposal.decidedAt)} 「{proposal.title}」 보내기를 취소했어요
        </ThreadSysLine>
      )}
    </>
  )
}
