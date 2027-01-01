import { ModalShell } from "@/common/components/ModalShell/ModalShell"
import { REQUEST_MESSAGE_MAX } from "@/features/connections/components/ConnectionRequestModal/ConnectionRequestModal"
import ProposalPicker from "@/features/connections/components/ConnectionRequestModal/ProposalPicker"
import RequestAttachmentField from "@/features/connections/components/ConnectionRequestModal/RequestAttachmentField"
import {
  FieldLabel,
  RequestTextarea,
} from "@/features/connections/components/Request/RequestParts"
import {
  isAttachmentUploading,
  toRequestAttachments,
  type RequestAttachmentDraft,
} from "@/features/connections/utils/requestAttachment"
import CounterpartAvatar from "@/features/connections/components/CounterpartAvatar/CounterpartAvatar"
import {
  useCreatorCandidates,
  useSendThreadProposal,
} from "@/features/connections/hooks/useConnectionRequests"
import { formatFollowerCount } from "@/features/connections/utils/format"
import { confirmDiscardDraft } from "@/features/connections/utils/confirmDiscard"
import Btn from "@/features/contracts/components/shared/Btn"
import { useState } from "react"

/**
 * 스레드로 제안서 보내기(04 A16 · 03a P3i와 같은 결과) — 받는 사람은 이 대화의 인플루언서로 고정 ·
 * 제안서 고르기(필수 · 답을 기다리는 제안서 · 「기간 지남」은 회색) · 메시지 200자 · 첨부 ·
 * [스레드로 보내기] → 대화에 제안서 카드(A12)가 들어가고 패널 목록 맨 위에 올라감.
 */
export default function SendToThreadModal(props: {
  creatorId: number
  counterpartName: string
  counterpartImageUrl: string | null
  waitingProposalIds: Array<number>
  onClose: () => void
  /** 새 카드(보낸 건 id) — 패널에서 고르고 대화에서 그 카드로 */
  onSent: (sentProposalId: number) => void
}) {
  const {
    creatorId,
    counterpartName,
    counterpartImageUrl,
    waitingProposalIds,
    onClose,
    onSent,
  } = props
  const [proposalId, setProposalId] = useState<number | null>(null)
  const [message, setMessage] = useState("")
  const [attachments, setAttachments] = useState<Array<RequestAttachmentDraft>>(
    []
  )
  const { mutateAsync: send, isPending } = useSendThreadProposal()
  // 스레드 목록에는 쇼룸 아이디 · 팔로워가 없어 이름으로 찾아 온다
  const { data: candidates } = useCreatorCandidates(counterpartName, null)
  const person = candidates?.find(item => item.creatorId === creatorId)
  const personLine = [
    person?.showroomHandle && `@${person.showroomHandle}`,
    person && formatFollowerCount(person.followerCount),
  ]
    .filter(Boolean)
    .join(" · ")

  const isDirty =
    proposalId !== null || message.trim().length > 0 || attachments.length > 0
  const canSend =
    proposalId !== null && !isAttachmentUploading(attachments) && !isPending

  const requestClose = async () => {
    if (isDirty && !(await confirmDiscardDraft())) return
    onClose()
  }

  const handleSend = async () => {
    if (proposalId === null || !canSend) return
    try {
      const sent = await send({
        creatorId,
        proposalId,
        message: message.trim() || null,
        attachments: toRequestAttachments(attachments),
      })
      // 토스트 없음 — 대화에 제안서 카드가 올라온다(17 T6 「띄우지 않는 곳」)
      onSent(sent.sendId)
      onClose()
    } catch {
      // 실패 사유(답을 기다리는 제안서 등)는 apiInstance가 토스트로 띄운다
    }
  }

  return (
    <ModalShell
      isOpen
      title="제안서 보내기"
      width={560}
      onClose={() => void requestClose()}
      bodyClassName="max-h-[calc(90vh-116px)] overflow-y-auto p-[22px]"
      footer={
        <>
          <Btn variant="secondary" onClick={() => void requestClose()}>
            닫기
          </Btn>
          <Btn
            variant="primary"
            disabled={!canSend}
            isLoading={isPending}
            onClick={() => void handleSend()}
          >
            스레드로 보내기
          </Btn>
        </>
      }
    >
      <div className="flex flex-col gap-3.5">
        <div>
          <FieldLabel>받는 사람</FieldLabel>
          <div className="flex items-center gap-2.5 rounded-[6px] border border-sz-n-200 px-3 py-2.5">
            <CounterpartAvatar
              name={counterpartName}
              imageUrl={counterpartImageUrl}
              className="size-[34px]"
            />
            <div className="min-w-0 flex-1">
              <div className="truncate text-[12px] font-semibold text-sz-n-900">
                {counterpartName}
                <span className="ml-1.5 inline-block h-[17px] rounded-[4px] bg-sz-success-bg px-[5px] align-[1px] text-[10.5px] leading-[17px] font-medium text-sz-success-text">
                  연결됨
                </span>
              </div>
              {personLine && (
                <div className="mt-px truncate text-[11px] text-sz-n-500">
                  {personLine}
                </div>
              )}
            </div>
          </div>
        </div>
        <div>
          <FieldLabel aside="필수">제안서</FieldLabel>
          <ProposalPicker
            required
            value={proposalId}
            onChange={setProposalId}
            waitingProposalIds={waitingProposalIds}
          />
        </div>
        <div>
          <FieldLabel
            aside={`선택 · ${message.length} / ${REQUEST_MESSAGE_MAX}`}
          >
            메시지
          </FieldLabel>
          <RequestTextarea
            aria-label="메시지"
            maxLength={REQUEST_MESSAGE_MAX}
            placeholder="제안서와 함께 보낼 말을 적어 주세요"
            value={message}
            onChange={event => setMessage(event.target.value)}
          />
        </div>
        <div>
          <RequestAttachmentField
            value={attachments}
            onChange={setAttachments}
          />
          <div className="mt-1.5 text-[11px] leading-[1.6] text-sz-n-500">
            스레드에 제안서 카드로 가요 · 이미 답을 기다리는 제안서는 목록에서
            고를 수 없어요
          </div>
        </div>
      </div>
    </ModalShell>
  )
}
