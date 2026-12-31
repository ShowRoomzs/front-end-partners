import { ModalShell } from "@/common/components/ModalShell/ModalShell"
import toast from "@/common/lib/toast"
import CreatorSearchField from "@/features/connections/components/ConnectionRequestModal/CreatorSearchField"
import RequestAttachmentField from "@/features/connections/components/ConnectionRequestModal/RequestAttachmentField"
import {
  isAttachmentUploading,
  toRequestAttachments,
  type RequestAttachmentDraft,
} from "@/features/connections/utils/requestAttachment"
import {
  useSendConnectionRequest,
  useSendThreadProposal,
} from "@/features/connections/hooks/useConnectionRequests"
import type { CreatorCandidate } from "@/features/connections/types"
import { confirmDiscardDraft } from "@/features/connections/utils/confirmDiscard"
import Btn from "@/features/contracts/components/shared/Btn"
import SegmentedControl from "@/features/contracts/components/shared/SegmentedControl"
import { TEXTAREA_CLASS } from "@/features/contracts/components/shared/styles"
import { PROPOSAL_LIMITS } from "@/features/proposals/constants"
import {
  PublicLinkClosedError,
  useCopyInvite,
  useInvalidateProposals,
  useOpenNewPublicLink,
  useProposalDetail,
} from "@/features/proposals/hooks/useProposalQueries"
import type { ProposalExternalMethod } from "@/features/proposals/types"
import ClosedLinkNotice from "@/features/proposals/components/send/ClosedLinkNotice"
import { sendBlockReason } from "@/features/proposals/utils/period"
import {
  closedPublicLinkOf,
  closedPublicLinkText,
} from "@/features/proposals/utils/publicLink"
import { cn } from "@/lib/utils"
import { useState } from "react"
import { useNavigate } from "react-router-dom"

type RecipientKind = "REGISTERED" | "EXTERNAL"

const KIND_OPTIONS: Array<{ value: RecipientKind; label: string }> = [
  { value: "REGISTERED", label: "입점 인플루언서" },
  { value: "EXTERNAL", label: "미가입 인플루언서" },
]

const EXTERNAL_WAYS: Array<{
  channel: ProposalExternalMethod
  name: string
  button: string
}> = [
  { channel: "LINK", name: "공용 링크", button: "링크 복사" },
  { channel: "GUIDE_TEXT", name: "안내문", button: "안내문 복사" },
]

function Label(props: { children: string; sub?: string }) {
  return (
    <div className="mt-3.5 mb-1.5 flex justify-between text-[12px] font-medium text-sz-n-700 first:mt-0">
      {props.children}
      {props.sub && (
        <span className="text-[11px] font-normal text-sz-n-500">
          {props.sub}
        </span>
      )}
    </div>
  )
}

/**
 * 보내기 창(P3b 입점 · P3e 미가입) — 맨 위 탭으로 받는 사람 종류를 고른다.
 * 받는 사람 · 메시지(200자) · 첨부는 입점 탭에만 있고 제안서에 저장하지 않는다.
 *
 * - 입점: 쇼룸명 · 아이디 검색 → 1명(P3f · P3h) → [요청 보내기](연결 요청에 제안서가 붙음) ·
 *   이미 연결된 쇼룸은 [스레드로 보내기](P3i) · 보낸 뒤 창을 닫고 토스트(P4c)
 * - 미가입: [링크 복사] · [안내문 복사]뿐 · 창은 닫지 않고 토스트만(AK-87)
 * - 공용 링크를 닫았으면 복사가 꺼지고 [새 링크 만들기](P3k). 회신 기한이 「링크를 닫을 때까지」면 입점 탭도 같다(AK-88)
 * - 바깥을 눌러서는 닫히지 않고, 쓴 내용이 있으면 ✕ · [닫기]에 확인(04 B4와 같은 규칙)
 */
export default function SendProposalModal(props: {
  proposalId: number
  onClose: () => void
  /** 상품이 바뀌어 못 보낼 때 [제안서 수정하러 가기] */
  onEditProposal: () => void
}) {
  const { proposalId, onClose, onEditProposal } = props
  const navigate = useNavigate()
  const { data: detail } = useProposalDetail(proposalId)
  const sendRequest = useSendConnectionRequest()
  const sendToThread = useSendThreadProposal()
  const copyInvite = useCopyInvite()
  const openNewLink = useOpenNewPublicLink()
  const invalidateProposals = useInvalidateProposals()

  const [kind, setKind] = useState<RecipientKind>("REGISTERED")
  const [selected, setSelected] = useState<CreatorCandidate | null>(null)
  const [message, setMessage] = useState("")
  const [attachments, setAttachments] = useState<Array<RequestAttachmentDraft>>(
    []
  )

  const content = detail?.content ?? null
  // 판정은 서버(`sendability`) — 보내기 API도 같은 판정으로 409를 던진다
  const block = detail ? sendBlockReason(detail.sendability) : null
  const closedLink = closedPublicLinkOf(detail)
  const isLinkBlocked =
    closedLink !== null &&
    (kind === "EXTERNAL" || content?.replyDays === "UNTIL_CLOSED")
  const isBlocked = !content || block !== null || isLinkBlocked
  const isConnected = selected?.connectionStatus === "CONNECTED"
  const isSending = sendRequest.isPending || sendToThread.isPending
  const copyingChannel = copyInvite.isPending
    ? copyInvite.variables.channel
    : null
  const hasDraft =
    selected !== null || message.trim() !== "" || attachments.length > 0

  const requestClose = async () => {
    // 복사하는 중에는 닫지 않는다
    if (copyInvite.isPending) return
    if (hasDraft && !(await confirmDiscardDraft())) return
    onClose()
  }

  const handleRegisteredSend = () => {
    if (!selected || isBlocked) return
    const body = {
      creatorId: selected.creatorId,
      proposalId,
      message: message.trim() || null,
      attachments: toRequestAttachments(attachments),
    }
    const onSuccess = () => {
      void invalidateProposals()
      toast.success(`${selected.showroomName}님에게 제안서를 보냈어요`, {
        description: "보낸 사람 목록에서 회신을 볼 수 있어요",
      })
      onClose()
    }
    // 실패 사유(상품 변동 · 이미 기다리는 중 · 정지)는 인터셉터가 서버 문구로 띄운다
    if (isConnected) sendToThread.mutate(body, { onSuccess })
    else sendRequest.mutate(body, { onSuccess })
  }

  const handleCopy = async (channel: ProposalExternalMethod) => {
    try {
      await copyInvite.mutateAsync({ proposalId, channel })
    } catch (error) {
      // 다른 창에서 링크를 닫았다 — 버튼이 꺼지고 안내 줄이 보인다
      if (error instanceof PublicLinkClosedError) return
      // 실패 사유는 인터셉터가 서버 문구로 띄운다
    }
  }

  return (
    <ModalShell
      isOpen
      title={`보내기 · ${content?.title ?? ""}`}
      width={560}
      allowOverflow
      onClose={() => void requestClose()}
      bodyClassName="p-5"
      footer={
        <>
          <Btn onClick={() => void requestClose()}>닫기</Btn>
          {kind === "REGISTERED" && (
            <Btn
              variant="primary"
              disabled={
                !selected || isBlocked || isAttachmentUploading(attachments)
              }
              isLoading={isSending}
              onClick={handleRegisteredSend}
            >
              {isConnected ? "스레드로 보내기" : "요청 보내기"}
            </Btn>
          )}
        </>
      }
    >
      <div className="[&_[role=radio]]:h-[38px] [&_[role=radio]]:flex-1 [&_[role=radio]]:justify-center [&_[role=radiogroup]]:flex">
        <SegmentedControl
          options={KIND_OPTIONS}
          value={kind}
          onChange={setKind}
        />
      </div>

      {block && (
        <div className="mt-2.5 mb-1 rounded-[6px] border border-[#E9C9C9] bg-sz-danger-bg px-3.5 py-3 text-[12px] leading-[1.65] text-sz-n-900">
          <b className="mb-0.5 block font-semibold text-sz-danger-text">
            {block.title}
          </b>
          {block.detail}{" "}
          <button
            type="button"
            className="font-semibold underline underline-offset-2"
            onClick={() => {
              onClose()
              onEditProposal()
            }}
          >
            제안서 수정하러 가기
          </button>
        </div>
      )}
      {isLinkBlocked && (
        <ClosedLinkNotice
          className="mt-3"
          text={closedPublicLinkText(closedLink.closedAt)}
          isPending={openNewLink.isPending}
          onOpenNew={() => openNewLink.mutate(proposalId)}
        />
      )}

      {kind === "REGISTERED" ? (
        <>
          <Label>받는 사람</Label>
          <CreatorSearchField
            mode="proposal"
            proposalId={proposalId}
            selected={selected}
            disabled={isBlocked}
            onSelect={setSelected}
            onChange={() => setSelected(null)}
            onOpenThread={threadId => {
              onClose()
              navigate(`/connections?threadId=${threadId}`)
            }}
            onViewSentRequest={creatorId => {
              onClose()
              navigate(`/connections?tab=sent&creatorId=${creatorId}`)
            }}
          />

          <Label sub={`선택 · ${message.length} / ${PROPOSAL_LIMITS.message}`}>
            메시지
          </Label>
          <textarea
            aria-label="메시지"
            className={cn(TEXTAREA_CLASS, "block min-h-24")}
            value={message}
            maxLength={PROPOSAL_LIMITS.message}
            disabled={isBlocked}
            placeholder="하고 싶은 말을 적어 주세요"
            onChange={event => setMessage(event.target.value)}
          />
          {isConnected && (
            <div className="mt-1.5 text-[11px] text-sz-n-500">
              이미 연결된 인플루언서라 스레드로 바로 가요
            </div>
          )}

          <Label sub="선택">첨부 파일</Label>
          <RequestAttachmentField
            value={attachments}
            onChange={setAttachments}
            disabled={isBlocked}
            hideLabel
          />
        </>
      ) : (
        <ul className="m-0 mt-3 list-none rounded-[6px] border border-sz-n-200 p-0">
          {EXTERNAL_WAYS.map(way => (
            <li
              key={way.channel}
              className="flex items-center gap-3 border-b border-sz-n-100 px-3 py-2.5 last:border-b-0"
            >
              <b className="min-w-0 flex-1 text-[12px] font-semibold text-sz-n-900">
                {way.name}
              </b>
              <Btn
                className="h-7 w-[104px] shrink-0"
                disabled={isBlocked || copyInvite.isPending}
                isLoading={copyingChannel === way.channel}
                onClick={() => void handleCopy(way.channel)}
              >
                {way.button}
              </Btn>
            </li>
          ))}
        </ul>
      )}
    </ModalShell>
  )
}
