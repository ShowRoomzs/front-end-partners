import { ModalShell } from "@/common/components/ModalShell/ModalShell"
import toast from "@/common/lib/toast"
import CreatorSearchField from "@/features/connections/components/ConnectionRequestModal/CreatorSearchField"
import ProposalPicker from "@/features/connections/components/ConnectionRequestModal/ProposalPicker"
import RequestAttachmentField from "@/features/connections/components/ConnectionRequestModal/RequestAttachmentField"
import {
  isAttachmentUploading,
  toRequestAttachments,
  type RequestAttachmentDraft,
} from "@/features/connections/utils/requestAttachment"
import { useSendConnectionRequest } from "@/features/connections/hooks/useConnectionRequests"
import { IS_REQUEST_MOCK } from "@/features/connections/services/requestService"
import type {
  CreatorCandidate,
  SentConnectionRequest,
} from "@/features/connections/types"
import { confirmDiscardDraft } from "@/features/connections/utils/confirmDiscard"
import Btn from "@/features/contracts/components/shared/Btn"
import { TEXTAREA_CLASS } from "@/features/contracts/components/shared/styles"
import { useState } from "react"

/** 메시지 200자(12.16 · 500 → 200) */
export const REQUEST_MESSAGE_MAX = 200

interface ConnectionRequestModalProps {
  isOpen: boolean
  /** [다시 요청](B7c) — 그 사람이 골라진 채로 연다. 메시지 · 제안서 · 첨부는 빈 채로 */
  initialCandidate?: CreatorCandidate | null
  onClose: () => void
  /** 보낸 뒤 — 보낸 요청 탭의 그 줄을 골라 연다(B7 · 토스트 없음). 배포본은 null */
  onSent: (request: SentConnectionRequest | null) => void
  onOpenThread: (threadId: number) => void
  onViewSentRequest: (requestId: number) => void
}

function Label(props: { children: React.ReactNode; aside?: React.ReactNode }) {
  return (
    <div className="mb-1.5 flex items-center gap-1.5 text-[12px] font-medium text-sz-n-700">
      {props.children}
      {props.aside && (
        <span className="ml-auto text-[11px] font-normal text-sz-n-500">
          {props.aside}
        </span>
      )}
    </div>
  )
}

/**
 * 연결 요청 창(04 B1 ~ B3a · B4 · B7c). 연결코드 탭은 없앴다(12.16 · B4 ~ B6 삭제).
 *
 * 받는 사람(검색 → 고른 뒤 [바꾸기]) · 제안서(선택 · 처음엔 붙이지 않기) · 메시지 200자 · 첨부(최대 3개).
 * 고르기 전에는 메시지 · 제안서 · [파일 추가] · [요청 보내기]가 꺼진다. 바깥을 눌러서는 닫히지 않고,
 * 쓴 내용이 있으면 ✕ · [취소] · Esc에 확인 창(B4). [요청 보내기] 뒤 토스트 없이 보낸 요청 탭의 그 줄로(Y-6).
 *
 * 배포본: 서버 연결 요청이 creatorId만 받아 메시지 · 제안서 · 첨부 칸을 숨기고, 보낸 요청 탭도 없어
 * 결과를 보여 줄 곳이 없으므로 토스트 한 줄로 알린다.
 */
export default function ConnectionRequestModal(
  props: ConnectionRequestModalProps
) {
  if (!props.isOpen) return null
  // 열 때마다 새 상태 — [다시 요청]은 그 사람만 골라진 빈 창
  return <RequestForm key={props.initialCandidate?.creatorId ?? 0} {...props} />
}

function RequestForm(props: ConnectionRequestModalProps) {
  const {
    initialCandidate = null,
    onClose,
    onSent,
    onOpenThread,
    onViewSentRequest,
  } = props
  const [candidate, setCandidate] = useState<CreatorCandidate | null>(
    initialCandidate
  )
  const [proposalId, setProposalId] = useState<number | null>(null)
  const [message, setMessage] = useState("")
  const [attachments, setAttachments] = useState<Array<RequestAttachmentDraft>>(
    []
  )
  const { mutateAsync: send, isPending } = useSendConnectionRequest()

  const isDirty =
    message.trim().length > 0 || proposalId !== null || attachments.length > 0
  const isUploading = isAttachmentUploading(attachments)
  const canSend = candidate !== null && !isUploading && !isPending

  const requestClose = async () => {
    if (isDirty && !(await confirmDiscardDraft())) return
    onClose()
  }

  const handleSubmit = async () => {
    if (!candidate || !canSend) return
    try {
      const sent = await send({
        creatorId: candidate.creatorId,
        message: message.trim() || null,
        proposalId,
        attachments: toRequestAttachments(attachments),
      })
      if (!IS_REQUEST_MOCK) {
        toast.info(
          "연결 요청을 보냈어요. 인플루언서가 수락하면 대화방이 열려요."
        )
      }
      onSent(sent)
      onClose()
    } catch {
      // 실패 사유(중복 요청 등)는 인터셉터가 토스트로 띄운다
    }
  }

  return (
    <ModalShell
      isOpen
      title="연결 요청"
      width={520}
      onClose={() => void requestClose()}
      bodyClassName="p-[22px]"
      footer={
        <>
          <Btn variant="secondary" onClick={() => void requestClose()}>
            취소
          </Btn>
          <span
            title={candidate ? undefined : "받는 사람을 골라 주세요"}
            className="inline-flex"
          >
            <Btn
              variant="primary"
              disabled={!canSend}
              isLoading={isPending}
              onClick={() => void handleSubmit()}
            >
              요청 보내기
            </Btn>
          </span>
        </>
      }
    >
      <div className="flex flex-col gap-4">
        <div>
          <Label>인플루언서</Label>
          <CreatorSearchField
            mode="request"
            selected={candidate}
            onSelect={setCandidate}
            onChange={() => setCandidate(null)}
            onOpenThread={threadId => {
              onOpenThread(threadId)
              onClose()
            }}
            onViewSentRequest={requestId => {
              onViewSentRequest(requestId)
              onClose()
            }}
          />
        </div>

        {IS_REQUEST_MOCK && (
          <>
            <div>
              <Label aside="선택 · 회신 기한은 제안서를 붙인 요청에만 있어요">
                제안서
              </Label>
              <ProposalPicker
                value={proposalId}
                onChange={setProposalId}
                waitingProposalIds={candidate?.waitingProposalIds}
                disabled={candidate === null}
              />
            </div>

            <div>
              <Label aside={`${message.length} / ${REQUEST_MESSAGE_MAX}`}>
                메시지
              </Label>
              <textarea
                aria-label="메시지"
                className={TEXTAREA_CLASS}
                maxLength={REQUEST_MESSAGE_MAX}
                disabled={candidate === null}
                placeholder="인사와 함께 연결하고 싶은 이유를 적어 주세요"
                value={message}
                onChange={event => setMessage(event.target.value)}
              />
            </div>

            <RequestAttachmentField
              value={attachments}
              onChange={setAttachments}
              disabled={candidate === null}
            />
          </>
        )}
      </div>
    </ModalShell>
  )
}
