import OperatorMessageCard from "@/features/connections/components/OperatorChannel/OperatorCards"
import ImageLightbox from "@/features/connections/components/ThreadPanel/ImageLightbox"
import { askCard } from "@/features/connections/utils/askCard"
import { formatWhen, requestLabel } from "@/features/connections/utils/format"
import type { OperatorRequest } from "@/features/connections/utils/operatorRequest"
import { confirm } from "@/common/components/ConfirmModal/confirm"
import { parseServerDateTime } from "@/common/utils/formatDate"
import { Button } from "@/components/ui/button"
import CounterpartAvatar from "@/features/connections/components/CounterpartAvatar/CounterpartAvatar"
import {
  AcceptModal,
  CounterModal,
} from "@/features/connections/components/IssueThread/AdjustmentModals"
import IssuePanel from "@/features/connections/components/IssueThread/IssuePanel"
import { isClosedStatus } from "@/features/connections/components/IssueThread/issueView"
import type { AdjustmentResponse } from "@/features/connections/components/IssueThread/SystemCard"
import MessageInput from "@/features/connections/components/MessageInput/MessageInput"
import MessageList from "@/features/connections/components/MessageList/MessageList"
import VideoPlayerModal from "@/features/connections/components/VideoPlayerModal/VideoPlayerModal"
import {
  CONNECTED_THREAD_STATUS_TEXT,
  ISSUE_CLOSED_INPUT_TEXT,
  ISSUE_NOTICE_TEXT,
  OPERATOR_CHANNEL_STATUS_TEXT,
  OPERATOR_NOTICE_TEXT,
} from "@/features/connections/constants/params"
import { useGetThreadMessages } from "@/features/connections/hooks/useGetThreadMessages"
import { useMarkThreadRead } from "@/features/connections/hooks/useMarkThreadRead"
import { useOpenDeals } from "@/features/connections/hooks/useOpenDeals"
import { useOutgoingMessages } from "@/features/connections/hooks/useOutgoingMessages"
import {
  useAdjustmentActions,
  useGetThreadAdjustment,
} from "@/features/connections/hooks/useThreadAdjustment"
import type {
  AttachmentSummary,
  ThreadListItem,
} from "@/features/connections/services/threadService"
import Btn from "@/features/contracts/components/shared/Btn"
import { CONTRACT_LIST_PATH } from "@/features/contracts/constants/params"
import { useCreateContract } from "@/features/contracts/hooks/useContractMutations"
import { SETTLEMENT_LIST_PATH } from "@/features/settlement/constants/params"
import { useGetSettlementDetail } from "@/features/settlement/hooks/useSettlementQueries"
import CreatorInfoPopover from "@/features/connections/components/ThreadPanel/CreatorInfoPopover"
import DraftCard from "@/features/connections/components/Request/DraftCard"
import ProposalSidePanel from "@/features/connections/components/Request/ProposalSidePanel"
import ProposalViewerModal from "@/features/connections/components/Request/ProposalViewerModal"
import SendToThreadModal from "@/features/connections/components/Request/SendToThreadModal"
import {
  FirstRequestCard,
  ProposalResultLine,
  ThreadProposalCard,
  ThreadSysLine,
} from "@/features/connections/components/Request/ThreadProposalCards"
import {
  useCancelThreadProposal,
  useDraftSubmissions,
  useThreadProposals,
} from "@/features/connections/hooks/useConnectionRequests"
import { isOperatorCard } from "@/features/connections/utils/operatorCard"
import { sentProposalFromCard } from "@/features/connections/services/requestService"
import type { MessageItem } from "@/features/connections/services/threadService"
import type { SentProposal } from "@/features/connections/types"
import {
  SuspensionBlockedTip,
  useAccountSuspension,
} from "@/features/suspension"
import { cn } from "@/lib/utils"
import { isAxiosError } from "axios"
import { useEffect, useMemo, useState } from "react"
import toast from "@/common/lib/toast"
import { useNavigate } from "react-router-dom"

interface ThreadPanelProps {
  thread: ThreadListItem
  /** 03a 보낸 사람 [스레드 열기]로 왔을 때 — 그 제안서 카드로 이동 + 인디고 테두리 */
  focusSentProposalId?: number | null
  /** 운영팀 스레드를 연 자리의 요청 이름 · 대상(05b 맨 위 표) */
  operatorRequest?: OperatorRequest | null
  /** 같은 인플루언서와의 1:1 스레드 — 종료된 이슈의 잠금 줄에서 넘어간다. 없으면 null */
  pairThread: ThreadListItem | null
  onOpenThread: (threadId: number) => void
}

/** 열린 응답 모달 — 어느 제안에 답하는지 함께 든다 */
interface ResponseState {
  response: AdjustmentResponse
  proposalId: number
}

interface LightboxState {
  images: Array<AttachmentSummary>
  index: number
  mine: boolean
  when: string
}

/**
 * 우측 소통 스레드 (시안 `.cs-thread`).
 *
 * 정산 조정 이슈(kind = SETTLEMENT_ADJUSTMENT · 시안 14)는 가운데에 대화와 한 줄 안내만 두고,
 * 금액 · 사유 · 단계 · 버튼 · 이력은 오른쪽 패널(`IssuePanel`)이 맡는다. 종료 뒤에는 입력창 대신
 * 잠금 줄 + 1:1 대화 링크. 버튼 권한 · 차례는 전부 서버 값이다.
 *
 * 연결된 인플루언서 스레드(04 A1 · A12 ~ A22)은 머리 [제안서] → 오른쪽 패널(A13), 수락한 연결 요청 첫 카드 ·
 * 제안서 카드 · 회색 한 줄(서버 메시지 카드 CONNECTION_REQUEST_ACCEPTED · PROPOSAL_*)이 더해진다.
 * 콘텐츠 초안 카드(A19 ~ A22)는 메시지의 `draft`로 그린다. 옛 서버는 없어 계약 상세의 초안을 메시지 id로 맞춘다.
 */
export default function ThreadPanel(props: ThreadPanelProps) {
  const {
    thread,
    focusSentProposalId = null,
    operatorRequest = null,
    pairThread,
    onOpenThread,
  } = props
  const [attachedRequest, setAttachedRequest] = useState(operatorRequest)
  const navigate = useNavigate()
  const { isSuspended } = useAccountSuspension()

  const {
    messages,
    isLoading: isLoadingMessages,
    hasNextPage,
    isFetchingNextPage,
    fetchNextPage,
  } = useGetThreadMessages(thread.threadId)
  const { outgoing, send, retry, cancel } = useOutgoingMessages(thread.threadId)
  useMarkThreadRead(thread.threadId, thread.unreadCount)
  const { mutateAsync: createContract, isPending: isCreatingContract } =
    useCreateContract()

  const isIssue = thread.kind === "SETTLEMENT_ADJUSTMENT"
  const { data: issueView, error: issueError } = useGetThreadAdjustment(
    thread.threadId,
    isIssue
  )
  // 이력의 「정산 생성」(시안 14) — 조정 응답에는 없어 정산 상세에서 읽는다
  const { data: issueSettlement } = useGetSettlementDetail(
    issueView?.settlement.settlementId ?? NaN
  )
  const { counter, accept, withdraw } = useAdjustmentActions(thread.threadId)
  const [responding, setResponding] = useState<ResponseState | null>(null)
  const isResponding =
    counter.isPending || accept.isPending || withdraw.isPending

  /* ── 스레드 제안서 · 첫 카드(A12 ~ A18) · 초안(A19 ~ A22) ── */
  const isPair =
    !thread.operatorChannel && !isIssue && thread.creatorId !== null
  const pairCreatorId = isPair ? thread.creatorId : null
  const { data: threadProposals = [], isLoading: isLoadingProposals } =
    useThreadProposals(isPair ? thread.threadId : null)
  const { data: contractDrafts = [] } = useDraftSubmissions(
    messages.some(message => message.draft === undefined)
      ? pairCreatorId
      : null,
    thread.counterpartName
  )
  const { contractPath, groupBuyPath } = useOpenDeals(
    thread.counterpartName,
    isPair
  )
  const { mutate: cancelThreadProposal } = useCancelThreadProposal()
  const [isPanelOpen, setIsPanelOpen] = useState(false)
  const [panelSelectedId, setPanelSelectedId] = useState<number | null>(
    focusSentProposalId
  )
  const [highlightedId, setHighlightedId] = useState<number | null>(
    focusSentProposalId
  )
  const [viewing, setViewing] = useState<number | null>(null)
  const [lightbox, setLightbox] = useState<LightboxState | null>(null)
  const [playingVideo, setPlayingVideo] = useState<AttachmentSummary | null>(
    null
  )
  const [isSendOpen, setIsSendOpen] = useState(false)

  /** 패널 목록 — 연결 요청에 붙어 온 것 + 스레드로 보낸 것 · 최신이 맨 위(서버) */
  const allProposals = threadProposals
  const waitingProposalIds = allProposals.flatMap(proposal =>
    proposal.status === "WAITING" && proposal.proposalId !== null
      ? [proposal.proposalId]
      : []
  )

  /** 연결일 — 불러온 메시지 안에 수락 첫 카드가 있으면 그 시각 */
  const connectedAt = useMemo(
    () =>
      messages.find(
        message => message.card?.cardType === "CONNECTION_REQUEST_ACCEPTED"
      )?.card?.connectionRequest?.acceptedAt ?? null,
    [messages]
  )

  // 03a에서 온 카드 · 패널에서 새로 보낸 카드로 이동
  useEffect(() => {
    if (highlightedId === null) return
    const timer = setTimeout(() => {
      document
        .getElementById(`sent-proposal-${highlightedId}`)
        ?.scrollIntoView({ behavior: "smooth", block: "center" })
    }, 200)
    return () => clearTimeout(timer)
  }, [highlightedId, allProposals.length])

  const openProposal = (proposal: SentProposal) => {
    setPanelSelectedId(proposal.sentProposalId)
    setHighlightedId(proposal.sentProposalId)
    setIsPanelOpen(true)
  }

  // A17 — 「보내기 취소」 확인 창
  const handleCancelProposal = async (proposal: SentProposal) => {
    const ok = await askCard({
      title: "보내기를 취소할까요?",
      large: true,
      body: (
        <>
          <b>{proposal.title}</b>을 거둬들여요. {thread.counterpartName}님
          스레드의 카드는 「브랜드가 제안을 거둬들였어요」로 바뀌고 더는 답할 수
          없어요. 대화와 연결은 그대로예요. 취소한 뒤에 다시 보낼 수 있어요.
        </>
      ),
      buttons: [
        { label: "닫기", value: false },
        { label: "보내기 취소", variant: "danger", value: true },
      ],
    })
    if (!ok) return
    cancelThreadProposal(proposal.sentProposalId, {
      // 성공 토스트 없음 — 카드 아래 줄이 바뀐다(17 T6 「띄우지 않는 곳」)
      onError: error =>
        toast.error(
          error instanceof Error ? error.message : "취소하지 못했어요"
        ),
    })
  }

  const cardActions = {
    highlightedId: isPanelOpen ? highlightedId : focusSentProposalId,
    onView: openProposal,
    onCancel: (proposal: SentProposal) => void handleCancelProposal(proposal),
    // [이 조건으로 계약 작성](A14) — 서버가 그 보낸 건의 값으로 채운 초안을 만든다
    onCreateContract: (proposal: SentProposal) =>
      void handleCreateContract(proposal.sentProposalId),
  }

  /** 인플루언서가 초안을 담아 보낸 메시지면 초안 카드(A19 ~ A22) */
  const renderDraft = (message: MessageItem) => {
    const attachments = message.attachments.map(attachment => ({
      attachmentId: attachment.attachmentId,
      fileName: attachment.originalName,
      sizeBytes: attachment.sizeBytes,
      durationSeconds: attachment.durationSeconds,
    }))
    if (message.draft) {
      return (
        <DraftCard
          senderName={thread.counterpartName}
          draft={{
            ...message.draft,
            groupBuyTitle: message.draft.contractTitle,
            attachments,
          }}
        />
      )
    }
    for (const { submissions, ...contract } of contractDrafts) {
      const submission = submissions.find(
        item => item.threadMessageId === message.messageId
      )
      if (submission) {
        return (
          <DraftCard
            senderName={thread.counterpartName}
            draft={{
              ...contract,
              ...submission,
              attachments,
            }}
          />
        )
      }
    }
    return null
  }

  /** 메시지 중 이 화면이 그리는 것(콘텐츠 초안 · 연결 요청 수락 첫 카드 · 제안서 카드 · 회색 한 줄) */
  const renderCard = (message: MessageItem) => {
    if (thread.operatorChannel) {
      if (!isOperatorCard(message)) return null
      return (
        <OperatorMessageCard
          message={message}
          isAnswering={outgoing.some(
            item => item.context?.replyToMessageId === message.messageId
          )}
          onAnswer={answer =>
            send(answer, [], {
              body: { replyToMessageId: message.messageId },
              label: requestLabel(
                message.card?.title ?? "",
                message.card?.detail?.inquiryCheck?.orderNumber
              ),
            })
          }
          onClickImage={(images, index) =>
            setLightbox({
              images,
              index,
              mine: false,
              when: formatWhen(message.createdAt),
            })
          }
          onPlayVideo={setPlayingVideo}
        />
      )
    }
    if (message.messageType === "TEXT") return renderDraft(message)
    const card = message.card
    if (!card || !isPair) return null
    switch (card.cardType) {
      case "CONNECTION_REQUEST_ACCEPTED":
        if (!card.connectionRequest) return null
        return (
          <FirstRequestCard
            request={card.connectionRequest}
            proposal={
              card.proposal
                ? sentProposalFromCard(card.proposal, {
                    sentAt: card.connectionRequest.requestedAt,
                    method: "CONNECTION_REQUEST",
                  })
                : null
            }
            counterpartName={thread.counterpartName}
            {...cardActions}
          />
        )
      case "PROPOSAL_SENT": {
        const proposal = card.proposal
          ? sentProposalFromCard(card.proposal, {
              sentAt: message.createdAt,
              method: "THREAD",
            })
          : null
        return proposal ? (
          <ThreadProposalCard proposal={proposal} {...cardActions} />
        ) : null
      }
      case "PROPOSAL_MODIFIED":
        return <ThreadSysLine>제안서를 수정했어요</ThreadSysLine>
      case "PROPOSAL_ACCEPTED":
      case "PROPOSAL_REJECTED":
      case "PROPOSAL_CANCELED":
        return card.proposal ? (
          <ProposalResultLine
            cardType={card.cardType}
            proposal={card.proposal}
            at={message.createdAt}
            counterpartName={thread.counterpartName}
          />
        ) : null
      default:
        return null
    }
  }

  /**
   * [요청 철회](시안 T1 · 기-14) — 시안에는 확인 단계가 없지만, 철회하면 원래 금액으로 바로 확정되고
   * 같은 사안을 다시 요청할 수 없어 되돌릴 수 없는 결정이라 한 번 확인받는다.
   */
  const handleWithdraw = async () => {
    if (!issueView || withdraw.isPending) return
    const ok = await confirm({
      title: "정산 조정 요청을 철회할까요?",
      content:
        "철회하면 원래 금액으로 바로 확정되고 이슈가 종료돼요. 같은 사안으로 다시 요청할 수 없어요.",
      confirmText: "요청 철회",
    })
    if (!ok) return
    withdraw.mutate(issueView, {
      onSuccess: () =>
        toast.success("요청을 철회했어요. 원래 금액으로 확정됐어요."),
    })
  }

  const openSettlement = (settlementId: number) =>
    navigate(`${SETTLEMENT_LIST_PATH}/${settlementId}`)

  /**
   * [계약 작성] — 스레드 경유 진입은 상대가 **자동 지정 · 변경 불가**다(§25-6-1).
   * 스레드 행의 creatorId·connectionId를 초안 생성 요청에 그대로 보낸다.
   * 수락한 제안서 카드의 [이 조건으로 계약 작성](A14)이면 그 보낸 건(proposalSendId)도 보내 서버가 제안서 값으로 채운다.
   */
  const handleCreateContract = async (proposalSendId?: number) => {
    if (isCreatingContract || thread.creatorId === null) {
      return
    }
    try {
      const created = await createContract({
        creatorId: thread.creatorId,
        connectionId: thread.connectionId,
        ...(proposalSendId !== undefined && { proposalSendId }),
      })
      navigate(`${CONTRACT_LIST_PATH}/${created.contractId}`, {
        state:
          proposalSendId !== undefined
            ? { importedProposalSendId: proposalSendId }
            : undefined,
      })
    } catch {
      // 인터셉터가 서버 문구를 토스트로 띄운다
    }
  }

  // 시안 T5 — 이슈가 없다(스레드 종류는 이슈인데 협의를 찾지 못함). 여기서 만들 수 없어 CTA가 없다
  if (
    isIssue &&
    isAxiosError(issueError) &&
    issueError.response?.status === 404
  ) {
    return (
      <div className="flex min-w-0 flex-1 flex-col items-center justify-center gap-2 bg-sz-n-50 p-10 text-center">
        <div className="text-[13px] font-semibold text-sz-n-600">
          진행 중인 이슈가 없어요
        </div>
        <div className="max-w-[340px] text-[12px] leading-[1.7] text-sz-n-500">
          공구 종료 후 정산 확인 기간에 <b>정산 조정 요청</b>이 들어오면 정산이
          보류되고 이슈가 자동으로 열려요. 그 밖의 이견은 상대와의 스레드에서
          이야기해 주세요.
        </div>
      </div>
    )
  }

  // 협의 내용을 아직 못 읽었으면 목록 줄의 요약으로 잠금을 정한다
  const issueStatus = issueView?.status ?? thread.adjustment?.status ?? "OPEN"
  const isIssueClosed = isIssue && isClosedStatus(issueStatus)
  const canSend = issueView ? issueView.permissions.canSend : !isIssueClosed
  const issueTitle = [issueView?.groupBuy.title, "정산 조정"]
    .filter(Boolean)
    .join(" · ")
  const deadlineNoticeAt =
    messages.find(
      message =>
        message.card?.cardType === "SETTLEMENT_ADJUSTMENT_DEADLINE_NOTICE"
    )?.createdAt ?? null

  const respondingProposal =
    responding && issueView
      ? (issueView.proposals.find(
          proposal => proposal.proposalId === responding.proposalId
        ) ?? issueView.latestProposal)
      : null
  const closeResponse = () => setResponding(null)

  /** 대화 맨 위 회색 한 줄 — 운영팀 스레드에는 없다(05 A1 · 05b W4) */
  const pairNotice = thread.operatorChannel ? undefined : OPERATOR_NOTICE_TEXT
  const noticeText = isIssue ? ISSUE_NOTICE_TEXT : pairNotice
  const pairStatusText = connectedAt
    ? `${parseServerDateTime(connectedAt).format("MM.DD")} 연결`
    : CONNECTED_THREAD_STATUS_TEXT

  const conversation = (
    <div className="flex min-h-0 min-w-0 flex-1 flex-col bg-sz-n-50">
      <div className="flex h-16 shrink-0 items-center gap-3 border-b border-sz-n-200 bg-white px-5">
        {!thread.operatorChannel && (
          <CounterpartAvatar
            name={thread.counterpartName}
            imageUrl={thread.counterpartImageUrl}
            className="h-8 w-8"
          />
        )}
        <div className="min-w-0 flex-1">
          {isPair ? (
            <CreatorInfoPopover
              threadId={thread.threadId}
              name={thread.counterpartName}
              connectedAt={connectedAt}
            />
          ) : (
            <div className="flex items-center gap-1.5 text-[13px] font-semibold text-sz-n-900">
              {thread.operatorChannel && (
                <span className="inline-flex h-[18px] shrink-0 items-center rounded-[4px] bg-sz-n-100 px-1.5 text-[10px] text-sz-n-600">
                  운영
                </span>
              )}
              <span className="truncate">{thread.counterpartName}</span>
            </div>
          )}
          <div className="mt-0.5 truncate text-[11px] text-sz-n-500">
            {isIssue
              ? issueTitle
              : thread.operatorChannel
                ? OPERATOR_CHANNEL_STATUS_TEXT
                : pairStatusText}
          </div>
        </div>
        {/*
          [계약 작성]은 연결됨일 때만 활성이다(§13-5). 운영자 채널엔 계약 개념이
          없어 버튼 자체를 두지 않는다. 누르면 이 상대로 고정된 빈 초안이 만들어지고
          작성 화면으로 넘어간다.
        */}
        {isIssue && (
          <Btn
            variant="secondary"
            disabled={!issueView}
            onClick={() =>
              issueView && openSettlement(issueView.settlement.settlementId)
            }
          >
            정산 상세
          </Btn>
        )}
        <div className="flex shrink-0 items-center gap-1.5">
          {contractPath && (
            <Btn onClick={() => navigate(contractPath)}>계약 보기</Btn>
          )}
          {groupBuyPath && (
            <Btn onClick={() => navigate(groupBuyPath)}>공구 보기</Btn>
          )}
          {/* [제안서] — 연결된 인플루언서면 늘 보임(A1 · A13). 패널이 열려 있으면 눌린 모양 */}
          {isPair && (
            <Btn
              variant="secondary"
              aria-pressed={isPanelOpen}
              className={cn(
                "min-w-[72px] justify-center",
                isPanelOpen && "border-sz-n-400 bg-sz-n-100"
              )}
              onClick={() => setIsPanelOpen(open => !open)}
            >
              제안서
            </Btn>
          )}
          {!thread.operatorChannel && !isIssue && (
            <SuspensionBlockedTip blocked={isSuspended}>
              <Button
                type="button"
                size="sm"
                disabled={
                  thread.connectionStatus !== "CONNECTED" || isSuspended
                }
                isLoading={isCreatingContract}
                onClick={() => void handleCreateContract()}
              >
                계약 작성
              </Button>
            </SuspensionBlockedTip>
          )}
        </div>
      </div>

      <div className="relative flex min-h-0 flex-1 flex-col">
        <MessageList
          renderCard={renderCard}
          messages={messages}
          outgoing={outgoing}
          counterpartName={thread.counterpartName}
          isLoading={isLoadingMessages}
          hasOlderMessages={Boolean(hasNextPage)}
          isFetchingOlder={isFetchingNextPage}
          onLoadOlder={() => void fetchNextPage()}
          onRetry={retry}
          onCancel={cancel}
          onClickImage={(images, index, mine, when) =>
            setLightbox({ images, index, mine, when })
          }
          onPlayVideo={setPlayingVideo}
          issueView={isIssue ? (issueView ?? null) : null}
          notice={noticeText}
        />

        {isPanelOpen && isPair && (
          <ProposalSidePanel
            proposals={allProposals}
            selectedId={panelSelectedId}
            isLoading={isLoadingProposals}
            onSelect={id => {
              setPanelSelectedId(id)
              setHighlightedId(id)
            }}
            onClose={() => {
              setIsPanelOpen(false)
              setHighlightedId(null)
            }}
            onOpenDocument={proposal => setViewing(proposal.sentProposalId)}
            onSendProposal={() => setIsSendOpen(true)}
            sendDisabled={isSuspended}
          />
        )}
      </div>

      {canSend ? (
        <MessageInput
          onSend={send}
          request={attachedRequest}
          onClearRequest={() => setAttachedRequest(null)}
        />
      ) : (
        <p className="flex h-16 shrink-0 items-center justify-center border-t border-sz-n-200 bg-white px-5 text-center text-[12px] text-sz-n-500">
          <span>
            {ISSUE_CLOSED_INPUT_TEXT}
            {pairThread && (
              <>
                {" · 일반 대화는 "}
                <button
                  type="button"
                  onClick={() => onOpenThread(pairThread.threadId)}
                  className="cursor-pointer font-medium text-sz-accent-600 hover:underline"
                >
                  {pairThread.counterpartName} 1:1 대화 →
                </button>
              </>
            )}
          </span>
        </p>
      )}

      {issueView &&
        respondingProposal &&
        responding?.response === "COUNTER" && (
          <CounterModal
            view={issueView}
            proposal={respondingProposal}
            isPending={counter.isPending}
            onClose={closeResponse}
            onSubmit={(rewardAmount, reason) =>
              counter.mutate(
                {
                  adjustmentId: issueView.adjustmentId,
                  body: { rewardAmount, reason: reason || undefined },
                },
                {
                  onSuccess: () => toast.success("다른 금액을 제안했어요"),
                  onSettled: closeResponse,
                }
              )
            }
          />
        )}
      {issueView && respondingProposal && responding?.response === "ACCEPT" && (
        <AcceptModal
          view={issueView}
          proposal={respondingProposal}
          isPending={accept.isPending}
          onClose={closeResponse}
          onSubmit={() =>
            accept.mutate(
              {
                adjustmentId: issueView.adjustmentId,
                proposalId: respondingProposal.proposalId,
              },
              {
                onSuccess: () =>
                  toast.success(
                    "동의했어요. 정산 금액이 바뀌고 보류가 풀렸어요."
                  ),
                onSettled: closeResponse,
              }
            )
          }
        />
      )}

      {lightbox && (
        <ImageLightbox
          images={lightbox.images}
          index={lightbox.index}
          senderName={lightbox.mine ? "나" : thread.counterpartName}
          senderImageUrl={lightbox.mine ? null : thread.counterpartImageUrl}
          when={lightbox.when}
          onIndexChange={index => setLightbox({ ...lightbox, index })}
          onClose={() => setLightbox(null)}
        />
      )}

      <ProposalViewerModal
        sentProposalId={viewing}
        recipientName={thread.counterpartName}
        onClose={() => setViewing(null)}
      />

      {isSendOpen && pairCreatorId !== null && (
        <SendToThreadModal
          creatorId={pairCreatorId}
          counterpartName={thread.counterpartName}
          counterpartImageUrl={thread.counterpartImageUrl}
          waitingProposalIds={waitingProposalIds}
          onClose={() => setIsSendOpen(false)}
          onSent={sentProposalId => {
            setPanelSelectedId(sentProposalId)
            setHighlightedId(sentProposalId)
          }}
        />
      )}

      <VideoPlayerModal
        attachment={playingVideo}
        onClose={() => setPlayingVideo(null)}
      />
    </div>
  )

  if (!isIssue) return conversation

  return (
    // 좁은 창에서는 패널을 대화 위로 올린다 — 옆에 두면 대화 칸이 글자 하나 폭까지 줄어든다
    <div className="flex min-w-0 flex-1 max-xl:flex-col-reverse">
      {conversation}
      {issueView && (
        <IssuePanel
          view={issueView}
          deadlineNoticeAt={deadlineNoticeAt}
          settlementCreatedAt={issueSettlement?.dates.createdAt ?? null}
          isResponding={isResponding}
          onRespond={(response, proposalId) =>
            response === "WITHDRAW"
              ? void handleWithdraw()
              : setResponding({ response, proposalId })
          }
          onOpenSettlement={() =>
            openSettlement(issueView.settlement.settlementId)
          }
        />
      )}
    </div>
  )
}
