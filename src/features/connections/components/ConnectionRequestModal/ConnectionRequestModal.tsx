import { ModalShell } from "@/common/components/ModalShell/ModalShell"
import CreatorSearchField from "@/features/connections/components/ConnectionRequestModal/CreatorSearchField"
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
import {
  useCreatorCandidates,
  useSendConnectionRequest,
} from "@/features/connections/hooks/useConnectionRequests"
import type { CreatorCandidate } from "@/features/connections/types"
import { confirmDiscardDraft } from "@/features/connections/utils/confirmDiscard"
import Btn from "@/features/contracts/components/shared/Btn"
import { useState } from "react"

/** 메시지 200자(12.16 · 500 → 200) */
export const REQUEST_MESSAGE_MAX = 200

interface ConnectionRequestModalProps {
  isOpen: boolean
  /** [다시 요청](B7c) — 그 사람이 골라진 채로 연다. 메시지 · 제안서 · 첨부는 빈 채로 */
  initialCandidate?: CreatorCandidate | null
  onClose: () => void
  /** 보낸 뒤 — 보낸 요청 탭의 그 줄을 골라 연다(B7 · 토스트 없음) */
  onSent: (request: { requestId: number }) => void
  onOpenThread: (threadId: number) => void
  /** 검색 줄 「요청 중」 [보낸 요청 보기] — 그 사람(creatorId)의 요청 줄로 */
  onViewSentRequest: (creatorId: number) => void
}

/**
 * 연결 요청 창(04 B1 ~ B3a · B4 · B7c). 연결코드 탭은 없앴다(12.16 · B4 ~ B6 삭제).
 *
 * 받는 사람(검색 → 고른 뒤 [바꾸기]) · 메시지 200자 · 제안서(선택 · 처음엔 붙이지 않기) · 첨부(최대 3개).
 * 고르기 전에는 메시지 · 제안서 · [파일 추가] · [요청 보내기]가 꺼진다. 바깥을 눌러서는 닫히지 않고,
 * 쓴 내용이 있으면 ✕ · [닫기] · Esc에 확인 창(B4). [요청 보내기] 뒤 토스트 없이 보낸 요청 탭의 그 줄로(Y-6 · 17 T6).
 * 서버 `POST /seller/connection-requests`(메시지 200자 · 첨부 3개 · 제안서 하나).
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
  // [다시 요청]은 보낸 요청에 팔로워가 없어 이름으로 찾아 채운다
  const needsFollower = candidate !== null && candidate.followerCount === null
  const { data: found } = useCreatorCandidates(
    needsFollower ? candidate.showroomName : "",
    null
  )
  const shownCandidate = needsFollower
    ? {
        ...candidate,
        followerCount:
          found?.find(item => item.creatorId === candidate.creatorId)
            ?.followerCount ?? null,
      }
    : candidate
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
      // 토스트 없음 — 「보낸 요청」 탭의 그 줄이 골라진 채 열린다(ui-partner-17-toast T6 「띄우지 않는 곳」)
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
      width={560}
      // 찾은 사람 목록은 창 밖으로 나와도 잘리지 않는다
      allowOverflow={candidate === null}
      onClose={() => void requestClose()}
      bodyClassName={
        candidate === null
          ? "p-[22px]"
          : "max-h-[calc(90vh-116px)] overflow-y-auto p-[22px]"
      }
      footer={
        <>
          <Btn variant="secondary" onClick={() => void requestClose()}>
            닫기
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
      <div className="flex flex-col gap-3.5">
        <div>
          <FieldLabel>인플루언서</FieldLabel>
          <CreatorSearchField
            mode="request"
            selected={shownCandidate}
            onSelect={setCandidate}
            onChange={() => setCandidate(null)}
            onOpenThread={threadId => {
              onOpenThread(threadId)
              onClose()
            }}
            onViewSentRequest={creatorId => {
              onViewSentRequest(creatorId)
              onClose()
            }}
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
            disabled={candidate === null}
            placeholder={
              candidate
                ? "인플루언서에게 보낼 메시지를 적어 주세요"
                : "인플루언서를 고르면 쓸 수 있어요"
            }
            value={message}
            onChange={event => setMessage(event.target.value)}
          />
        </div>

        <div>
          <FieldLabel aside="선택">제안서</FieldLabel>
          <ProposalPicker
            value={proposalId}
            onChange={setProposalId}
            waitingProposalIds={candidate?.waitingProposalIds}
            disabled={candidate === null}
          />
        </div>

        <RequestAttachmentField
          value={attachments}
          onChange={setAttachments}
          disabled={candidate === null}
        />
      </div>
    </ModalShell>
  )
}
