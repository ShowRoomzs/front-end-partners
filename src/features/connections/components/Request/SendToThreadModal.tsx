import { ModalShell } from "@/common/components/ModalShell/ModalShell"
import toast from "@/common/lib/toast"
import { REQUEST_MESSAGE_MAX } from "@/features/connections/components/ConnectionRequestModal/ConnectionRequestModal"
import ProposalPicker from "@/features/connections/components/ConnectionRequestModal/ProposalPicker"
import RequestAttachmentField from "@/features/connections/components/ConnectionRequestModal/RequestAttachmentField"
import {
  isAttachmentUploading,
  toRequestAttachments,
  type RequestAttachmentDraft,
} from "@/features/connections/utils/requestAttachment"
import CounterpartAvatar from "@/features/connections/components/CounterpartAvatar/CounterpartAvatar"
import { useSendThreadProposal } from "@/features/connections/hooks/useConnectionRequests"
import type { SentProposal } from "@/features/connections/types"
import { confirmDiscardDraft } from "@/features/connections/utils/confirmDiscard"
import Btn from "@/features/contracts/components/shared/Btn"
import { TEXTAREA_CLASS } from "@/features/contracts/components/shared/styles"
import { useState } from "react"

/**
 * 대화방으로 제안서 보내기(04 A16 · 03a P3i와 같은 결과) — 받는 사람은 이 대화의 인플루언서로 고정 ·
 * 제안서 고르기(필수 · 답을 기다리는 제안서 · 「기간 지남」은 회색) · 메시지 200자 · 첨부 ·
 * [대화방으로 보내기] → 대화에 제안서 카드(A12)가 들어가고 패널 목록 맨 위에 올라감.
 */
export default function SendToThreadModal(props: {
  creatorId: number
  counterpartName: string
  counterpartImageUrl: string | null
  waitingProposalIds: Array<number>
  onClose: () => void
  onSent: (proposal: SentProposal) => void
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
      onSent(sent)
      onClose()
    } catch (error) {
      toast.error(
        error instanceof Error ? error.message : "제안서를 보내지 못했어요"
      )
    }
  }

  return (
    <ModalShell
      isOpen
      title="제안서 보내기"
      width={520}
      onClose={() => void requestClose()}
      bodyClassName="p-[22px]"
      footer={
        <>
          <Btn variant="secondary" onClick={() => void requestClose()}>
            취소
          </Btn>
          <Btn
            variant="primary"
            disabled={!canSend}
            isLoading={isPending}
            onClick={() => void handleSend()}
          >
            대화방으로 보내기
          </Btn>
        </>
      }
    >
      <div className="flex flex-col gap-4">
        <div>
          <div className="mb-1.5 text-[12px] font-medium text-sz-n-700">
            받는 사람
          </div>
          <div className="flex items-center gap-2.5 rounded-[6px] border border-sz-n-200 bg-sz-n-50 px-3 py-2.5">
            <CounterpartAvatar
              name={counterpartName}
              imageUrl={counterpartImageUrl}
              className="h-8 w-8"
            />
            <span className="text-[13px] font-semibold text-sz-n-900">
              {counterpartName}
            </span>
            <span className="rounded-[4px] bg-sz-success-bg px-1 text-[10.5px] leading-4 font-medium text-sz-success-text">
              연결됨
            </span>
          </div>
        </div>
        <div>
          <div className="mb-1.5 text-[12px] font-medium text-sz-n-700">
            제안서 <span className="text-sz-danger-text">*</span>
          </div>
          <ProposalPicker
            required
            value={proposalId}
            onChange={setProposalId}
            waitingProposalIds={waitingProposalIds}
          />
        </div>
        <div>
          <div className="mb-1.5 flex items-center text-[12px] font-medium text-sz-n-700">
            메시지
            <span className="ml-auto text-[11px] font-normal text-sz-n-500">
              {message.length} / {REQUEST_MESSAGE_MAX}
            </span>
          </div>
          <textarea
            aria-label="메시지"
            className={TEXTAREA_CLASS}
            maxLength={REQUEST_MESSAGE_MAX}
            placeholder="제안서와 함께 보낼 말을 적어 주세요"
            value={message}
            onChange={event => setMessage(event.target.value)}
          />
        </div>
        <RequestAttachmentField value={attachments} onChange={setAttachments} />
      </div>
    </ModalShell>
  )
}
