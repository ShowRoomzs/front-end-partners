import { confirm } from "@/common/components/ConfirmModal/confirm"
import toast from "@/common/lib/toast"
import { formatListTime } from "@/common/utils/formatListTime"
import CounterpartAvatar from "@/features/connections/components/CounterpartAvatar/CounterpartAvatar"
import ProposalViewerModal from "@/features/connections/components/Request/ProposalViewerModal"
import {
  ProposalMiniCard,
  RequestAttachmentChips,
  StatusText,
} from "@/features/connections/components/Request/RequestParts"
import {
  mmdd,
  SENT_STATUS_LABEL,
} from "@/features/connections/utils/requestStatus"
import {
  useCancelSentRequest,
  useSentRequestDetail,
} from "@/features/connections/hooks/useConnectionRequests"
import type {
  SentConnectionRequest,
  SentConnectionRequestDetail,
} from "@/features/connections/types"
import Btn from "@/features/contracts/components/shared/Btn"
import { cn } from "@/lib/utils"
import { useState } from "react"

/** 처리함 줄 둘째 줄 — 「거절 · 12.08」 */
const doneLine = (request: SentConnectionRequest) =>
  `${SENT_STATUS_LABEL[request.status]} · ${mmdd(request.decidedAt ?? request.sentAt)}`

/**
 * 보낸 요청 목록(04 B7 왼쪽) — 기다리는 중 / 처리함(기한 없이 모두 남김 · Y-6).
 * 둘째 줄 = 「제안서 · 제목」 또는 「연결 요청만 보냈어요」, 처리함은 상태 · 날짜.
 */
export function SentRequestList(props: {
  requests: Array<SentConnectionRequest>
  isLoading: boolean
  selectedId: number | null
  onSelect: (requestId: number) => void
}) {
  const { requests, isLoading, selectedId, onSelect } = props
  const waiting = requests.filter(request => request.status === "WAITING")
  const done = requests.filter(request => request.status !== "WAITING")

  if (isLoading && requests.length === 0) {
    return (
      <div className="px-4 py-8 text-center text-[12px] text-sz-n-500">
        불러오는 중…
      </div>
    )
  }
  if (requests.length === 0) {
    return (
      <div className="px-4 py-10 text-center text-[12px] leading-[1.6] text-sz-n-500">
        아직 보낸 연결 요청이 없어요
      </div>
    )
  }

  const row = (request: SentConnectionRequest, isDone: boolean) => (
    <button
      key={request.requestId}
      type="button"
      onClick={() => onSelect(request.requestId)}
      className={cn(
        "flex w-full items-center gap-2.5 px-3.5 py-2.5 text-left",
        request.requestId === selectedId
          ? "bg-sz-accent-50"
          : "hover:bg-sz-n-50"
      )}
    >
      <CounterpartAvatar
        name={request.showroomName}
        imageUrl={request.profileImageUrl}
        className="h-8 w-8"
      />
      <div className="min-w-0 flex-1">
        <div className="flex items-center justify-between gap-1.5">
          <span
            className={cn(
              "truncate text-[13px] font-semibold",
              isDone ? "text-sz-n-600" : "text-sz-n-900"
            )}
          >
            {request.showroomName}
          </span>
          <span className="shrink-0 text-[11px] text-sz-n-400">
            {formatListTime(request.sentAt)}
          </span>
        </div>
        <div className="mt-[3px] truncate text-[12px] text-sz-n-600">
          {isDone
            ? doneLine(request)
            : request.proposalTitle
              ? `제안서 · ${request.proposalTitle}`
              : "연결 요청만 보냈어요"}
        </div>
      </div>
    </button>
  )

  return (
    <>
      {waiting.length > 0 && (
        <>
          <div className="px-3.5 pt-2.5 pb-1 text-[11px] font-semibold text-sz-n-500">
            기다리는 중 {waiting.length}
          </div>
          {waiting.map(request => row(request, false))}
        </>
      )}
      {done.length > 0 && (
        <>
          <div className="px-3.5 pt-2.5 pb-1 text-[11px] font-semibold text-sz-n-500">
            처리함
          </div>
          {done.map(request => row(request, true))}
        </>
      )}
    </>
  )
}

/**
 * 보낸 요청 상세(04 B7 · B7a · B7b 오른쪽) — 보낸 내용 그대로(메시지 · 제안서 · 첨부 · 읽기만).
 * 아래 줄: 기다리는 중 = [요청 취소] · 수락 = 「12.10에 연결됐어요」 + [대화방 열기] ·
 * 거절 · 기한 지남 · 취소함 = 날짜 + [다시 요청](B7c · 서버 canRequestAgain).
 * 내용은 `GET /seller/connection-requests/{requestId}`.
 */
export function SentRequestDetail(props: {
  requestId: number | null
  onOpenThread: (threadId: number) => void
  onRequestAgain: (request: SentConnectionRequestDetail) => void
}) {
  const { requestId, onOpenThread, onRequestAgain } = props
  const [isViewing, setIsViewing] = useState(false)
  const { mutate: cancel, isPending: isCanceling } = useCancelSentRequest()
  const { data: request, isLoading } = useSentRequestDetail(requestId)

  if (requestId !== null && !request) {
    return (
      <div className="flex flex-1 items-center justify-center bg-sz-n-50 text-[12px] text-sz-n-500">
        {isLoading ? "불러오는 중…" : "보낸 요청을 불러오지 못했어요"}
      </div>
    )
  }
  if (!request) {
    return (
      <div className="flex flex-1 flex-col items-center justify-center gap-2 bg-sz-n-50 p-10 text-center">
        <div className="text-[13px] font-semibold text-sz-n-600">
          보낸 요청을 골라 주세요
        </div>
        <div className="max-w-[280px] text-[12px] leading-relaxed text-sz-n-500">
          왼쪽 목록에서 요청을 고르면 보낸 내용이 보여요
        </div>
      </div>
    )
  }

  const handleCancel = async () => {
    const ok = await confirm({
      title: "연결 요청을 취소할까요?",
      content: request.proposal
        ? "취소하면 붙인 제안서도 함께 거둬져요. 취소한 뒤 바로 다시 보낼 수 있어요."
        : "취소한 뒤 바로 다시 보낼 수 있어요.",
      cancelText: "닫기",
      confirmText: "요청 취소",
    })
    if (!ok) return
    cancel(request.requestId, {
      onSuccess: () =>
        toast.success(
          `${request.showroomName}님에게 보낸 연결 요청을 취소했어요`
        ),
      // 실패 사유는 apiInstance가 토스트로 띄운다
    })
  }

  const decidedAt = mmdd(request.decidedAt ?? request.sentAt)

  return (
    <div className="flex min-w-0 flex-1 flex-col bg-sz-n-50">
      <div className="flex h-16 shrink-0 items-center gap-3 border-b border-sz-n-200 bg-white px-5">
        <CounterpartAvatar
          name={request.showroomName}
          imageUrl={request.profileImageUrl}
          className="h-8 w-8"
        />
        <div className="min-w-0 flex-1">
          <div className="truncate text-[13px] font-semibold text-sz-n-900">
            {request.showroomName}
          </div>
          <div className="mt-0.5 text-[11px] text-sz-n-500">
            {[
              request.showroomHandle ? `@${request.showroomHandle}` : null,
              `${mmdd(request.sentAt)} 보냄`,
            ]
              .filter(Boolean)
              .join(" · ")}
          </div>
        </div>
      </div>

      <div className="flex-1 overflow-y-auto p-5">
        <div className="flex max-w-[680px] flex-col gap-3">
          <div className="rounded-[8px] border border-sz-n-200 bg-white px-4 py-3.5">
            <div className="text-[11px] text-sz-n-500">메시지</div>
            <div className="mt-1.5 text-[13px] leading-[1.6] break-words whitespace-pre-wrap text-sz-n-900">
              {request.message ?? "메시지 없이 보냈어요"}
            </div>
            {request.proposal && (
              <ProposalMiniCard
                proposal={{
                  title: request.proposal.title,
                  productCount: request.proposal.productCount,
                  periodText: null,
                  status: request.proposal.status,
                  replyDueAt: request.replyDueAt,
                  decidedAt: request.decidedAt,
                  sentAt: request.sentAt,
                }}
                onView={() => setIsViewing(true)}
                className="mt-3"
              />
            )}
            <RequestAttachmentChips
              attachments={request.attachments}
              className="mt-2"
            />
          </div>
          <div className="text-[11px] text-sz-n-500">
            보낸 요청은 처리된 뒤에도 기한 없이 모두 남아요
          </div>
        </div>
      </div>

      <div className="flex min-h-16 shrink-0 items-center gap-2 border-t border-sz-n-200 bg-white px-5 py-3">
        <span className="flex-1 text-[12px]">
          {request.status === "WAITING" && (
            <StatusText tone="wait" className="text-[12px]">
              {request.replyDueAt
                ? `회신 기다리는 중 · ${mmdd(request.replyDueAt)}까지`
                : "기다리는 중"}
            </StatusText>
          )}
          {request.status === "ACCEPTED" && (
            <StatusText tone="ok" className="text-[12px]">
              {decidedAt}에 연결됐어요
            </StatusText>
          )}
          {request.status === "REJECTED" && (
            <StatusText tone="muted" className="text-[12px]">
              {decidedAt}에 거절했어요
            </StatusText>
          )}
          {request.status === "EXPIRED" && (
            <StatusText tone="muted" className="text-[12px]">
              기한 지남 · {decidedAt}
            </StatusText>
          )}
          {request.status === "CANCELED" && (
            <StatusText tone="muted" className="text-[12px]">
              취소함 · {decidedAt}
            </StatusText>
          )}
        </span>
        {request.status === "WAITING" && request.canCancel && (
          <Btn
            variant="secondary"
            isLoading={isCanceling}
            onClick={() => void handleCancel()}
          >
            요청 취소
          </Btn>
        )}
        {request.status === "ACCEPTED" && request.threadId !== null && (
          <Btn
            variant="primary"
            onClick={() => onOpenThread(request.threadId!)}
          >
            대화방 열기
          </Btn>
        )}
        {request.canRequestAgain && (
          <Btn variant="secondary" onClick={() => onRequestAgain(request)}>
            다시 요청
          </Btn>
        )}
      </div>

      <ProposalViewerModal
        sentProposalId={
          isViewing ? (request.proposal?.sentProposalId ?? null) : null
        }
        recipientName={request.showroomName}
        onClose={() => setIsViewing(false)}
      />
    </div>
  )
}
