import toast from "@/common/lib/toast"
import { formatListTime } from "@/common/utils/formatListTime"
import CounterpartAvatar from "@/features/connections/components/CounterpartAvatar/CounterpartAvatar"
import ProposalViewerModal from "@/features/connections/components/Request/ProposalViewerModal"
import {
  ProposalMiniCard,
  RequestAttachmentChips,
} from "@/features/connections/components/Request/RequestParts"
import {
  mmdd,
  SENT_STATUS_LABEL,
} from "@/features/connections/utils/requestStatus"
import { askCard } from "@/features/connections/utils/askCard"
import {
  useCancelSentRequest,
  useSentProposal,
  useSentRequestDetail,
} from "@/features/connections/hooks/useConnectionRequests"
import type {
  SentConnectionRequest,
  SentConnectionRequestDetail,
} from "@/features/connections/types"
import Btn from "@/features/contracts/components/shared/Btn"
import { cn } from "@/lib/utils"
import { useState, type ReactNode } from "react"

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
  /** 쇼룸명으로 찾는 중 */
  isSearching: boolean
  selectedId: number | null
  onSelect: (requestId: number) => void
}) {
  const { requests, isLoading, isSearching, selectedId, onSelect } = props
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
        {isSearching
          ? "찾는 쇼룸에 보낸 요청이 없어요"
          : "아직 보낸 연결 요청이 없어요"}
      </div>
    )
  }

  const row = (request: SentConnectionRequest, isDone: boolean) => (
    <button
      key={request.requestId}
      type="button"
      onClick={() => onSelect(request.requestId)}
      className={cn(
        "flex w-full items-center gap-2.5 px-3.5 py-2.5 text-left leading-[1.6]",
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
          <span className="truncate text-[13px] font-semibold text-sz-n-900">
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

function SectionTitle(props: { children: ReactNode }) {
  return (
    <div className="mt-[18px] mb-1.5 text-[12px] font-semibold text-sz-n-900">
      {props.children}
    </div>
  )
}

/**
 * 보낸 요청 상세(04 B7 · B7a · B7b 오른쪽) — 보낸 내용 그대로(메시지 · 제안서 · 첨부 · 읽기만).
 * 아래 줄: 기다리는 중 = [요청 취소] · 수락 = 「12.10에 연결됐어요」 + [스레드 열기] ·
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
  // 옛 서버 응답의 제안서에는 공구 기간이 없어 보낸 제안서에서 읽는다
  const { data: sentProposal } = useSentProposal(
    request?.proposal && request.proposal.periodText === undefined
      ? request.proposal.sentProposalId
      : null
  )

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
    const ok = await askCard({
      title: "요청을 취소할까요?",
      body: (
        <>
          <b>{request.showroomName}</b>님에게 보낸 연결 요청을 거둬들여요.
          {request.proposal && (
            <>
              {" "}
              붙인 제안서 <b>{request.proposal.title}</b>도 함께 취소돼요.
            </>
          )}
          <p>취소한 뒤에 다시 보낼 수 있어요.</p>
        </>
      ),
      buttons: [
        { label: "닫기", value: false },
        { label: "요청 취소", variant: "danger", value: true },
      ],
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
    <div className="flex min-w-0 flex-1 flex-col bg-white">
      <div className="flex shrink-0 items-center gap-3 border-b border-sz-n-200 px-6 py-4">
        <CounterpartAvatar
          name={request.showroomName}
          imageUrl={request.profileImageUrl}
          className="size-[38px]"
        />
        <div className="min-w-0 flex-1">
          <div className="truncate text-[13px] font-semibold text-sz-n-900">
            {request.showroomName}
          </div>
          <div className="mt-0.5 text-[11px] text-sz-n-500">
            {[
              request.showroomHandle ? `@${request.showroomHandle}` : null,
              `${mmdd(request.sentAt)} 보냄`,
              request.status === "ACCEPTED" ? `${decidedAt} 연결` : null,
              request.status === "REJECTED" ? `${decidedAt} 거절` : null,
            ]
              .filter(Boolean)
              .join(" · ")}
          </div>
        </div>
      </div>

      <div className="flex-1 overflow-y-auto px-6 pt-1 pb-6 [&>*]:max-w-[632px]">
        <SectionTitle>메시지</SectionTitle>
        <div className="rounded-[6px] border border-sz-n-200 bg-sz-n-50 px-3.5 py-3 text-[13px] leading-[1.65] break-words whitespace-pre-wrap text-sz-n-900">
          {request.message ?? "메시지 없이 보냈어요"}
        </div>
        {request.proposal && (
          <>
            <SectionTitle>제안서</SectionTitle>
            <ProposalMiniCard
              proposal={{
                title: request.proposal.title,
                productCount: request.proposal.productCount,
                periodText:
                  request.proposal.periodText ??
                  sentProposal?.periodText ??
                  null,
              }}
              onView={() => setIsViewing(true)}
            />
          </>
        )}
        {request.attachments.length > 0 && (
          <>
            <SectionTitle>첨부 파일 {request.attachments.length}</SectionTitle>
            <RequestAttachmentChips
              attachments={request.attachments}
              size="lg"
            />
          </>
        )}
      </div>

      <div className="flex shrink-0 items-center gap-1.5 border-t border-sz-n-200 px-6 py-3">
        <span className="flex-1 text-[12px] text-sz-n-600">
          {request.status === "WAITING" &&
            (request.replyDueAt
              ? `기다리는 중 · ${mmdd(request.replyDueAt)}까지 답이 없으면 자동으로 마감돼요`
              : "기다리는 중")}
          {request.status === "ACCEPTED" &&
            `${decidedAt}에 연결됐어요${
              request.proposal?.status === "WAITING"
                ? " · 제안서는 스레드에서 회신을 기다리는 중이에요"
                : ""
            }`}
          {request.status === "REJECTED" && `${decidedAt}에 거절했어요`}
          {request.status === "EXPIRED" && `기한 지남 · ${decidedAt}`}
          {request.status === "CANCELED" && `취소함 · ${decidedAt}`}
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
            variant="secondary"
            onClick={() => onOpenThread(request.threadId!)}
          >
            스레드 열기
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
