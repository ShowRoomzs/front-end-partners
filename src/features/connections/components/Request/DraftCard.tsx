import { ModalShell } from "@/common/components/ModalShell/ModalShell"
import toast from "@/common/lib/toast"
import { parseServerDateTime } from "@/common/utils/formatDate"
import { RequestAttachmentChips } from "@/features/connections/components/Request/RequestParts"
import { ThreadSysLine } from "@/features/connections/components/Request/ThreadProposalCards"

import type { DraftSubmissionCard } from "@/features/connections/types"
import { confirmDiscardDraft } from "@/features/connections/utils/confirmDiscard"
import { formatMessageTime } from "@/features/connections/utils/format"
import Btn from "@/features/contracts/components/shared/Btn"
import { CONTRACT_LIST_PATH } from "@/features/contracts/constants/params"
import { TEXTAREA_CLASS } from "@/features/contracts/components/shared/styles"
import { cn } from "@/lib/utils"
import { useReplyDraft } from "@/features/connections/hooks/useReplyDraft"
import { useState } from "react"
import { useNavigate } from "react-router-dom"

const REVISION_NOTE_MAX = 300

/** 「08.13 (목)」 */
const dayLabel = (value: string) => {
  const date = parseServerDateTime(value)
  return `${date.format("MM.DD")} (${"일월화수목금토"[date.day()]})`
}

/**
 * 콘텐츠 초안 카드(04 A19 ~ A22 · Y-22) — 인플루언서가 보낸 초안(왼쪽).
 * 기다리는 중 = 「MM.DD (요일)까지 회신해 주세요 · 지나면 승인한 것으로 처리돼요」 + [수정 요청][승인] ·
 * [승인]은 확인 창 없이 바로(A21) · 회신 뒤 아래 줄과 그날 대화의 회색 한 줄(자동 안내 E16).
 */
export default function DraftCard(props: { draft: DraftSubmissionCard }) {
  const { draft } = props
  const navigate = useNavigate()
  const [isRevising, setIsRevising] = useState(false)
  const { mutate: reply, isPending } = useReplyDraft()
  const contractPath = `${CONTRACT_LIST_PATH}/${draft.contractId}`
  const decided = draft.decidedAt ? dayLabel(draft.decidedAt).slice(0, 5) : ""

  return (
    <>
      <div className="flex items-end gap-1.5">
        <div className="w-[384px] max-w-full rounded-[8px] border border-sz-n-200 bg-white text-left">
          <div className="px-3.5 pt-3 pb-2">
            <div className="text-[11px] font-semibold text-sz-accent-600">
              콘텐츠 초안
            </div>
            <div className="mt-1 text-[13px] font-semibold text-sz-n-900">
              {draft.title}
            </div>
            <div className="mt-0.5 text-[11px] text-sz-n-500">
              {draft.groupBuyTitle} · {draft.contractNumber}
            </div>
          </div>
          <div className="px-3.5 pb-3">
            {draft.note && (
              <div className="text-[13px] leading-[1.6] break-words whitespace-pre-wrap text-sz-n-900">
                {draft.note}
              </div>
            )}
            <RequestAttachmentChips
              attachments={draft.attachments}
              source="thread"
              className="mt-2"
            />
          </div>

          {draft.status === "PENDING" && (
            <div className="flex items-center gap-1.5 border-t border-sz-n-200 px-3.5 py-2.5">
              <span className="flex-1 text-[12px] text-sz-n-600">
                {dayLabel(draft.reviewDueAt)}까지 회신해 주세요
                <em className="mt-px block text-[11px] font-normal text-sz-n-500 not-italic">
                  지나면 승인한 것으로 처리돼요
                </em>
              </span>
              <Btn
                variant="secondary"
                className="h-7 shrink-0 px-3"
                disabled={isPending}
                onClick={() => setIsRevising(true)}
              >
                수정 요청
              </Btn>
              <Btn
                variant="primary"
                className="h-7 shrink-0 px-3"
                isLoading={isPending}
                onClick={() =>
                  reply(
                    { draft, reply: { type: "APPROVE" } },
                    { onSuccess: () => toast.success("초안을 승인했어요") }
                  )
                }
              >
                승인
              </Btn>
            </div>
          )}
          {(draft.status === "APPROVED" ||
            draft.status === "DEEMED_APPROVED") && (
            <div
              className={cn(
                "flex items-center gap-1.5 px-3.5 py-2",
                draft.status === "APPROVED"
                  ? "rounded-b-[8px] bg-sz-success-bg"
                  : "border-t border-sz-n-200"
              )}
            >
              <span
                className={cn(
                  "flex-1 text-[12px]",
                  draft.status === "APPROVED"
                    ? "font-semibold text-sz-success-text"
                    : "text-sz-n-500"
                )}
              >
                {draft.status === "APPROVED" ? (
                  `${decided}에 승인했어요`
                ) : (
                  <>
                    회신 기한이 지나 승인됐어요
                    <em className="mt-px block text-[11px] font-normal not-italic">
                      {dayLabel(draft.reviewDueAt)} 23:59에 자동으로 처리
                    </em>
                  </>
                )}
              </span>
              <Btn
                variant="secondary"
                className="h-7 shrink-0 bg-white px-3"
                onClick={() => navigate(contractPath)}
              >
                계약에서 보기
              </Btn>
            </div>
          )}
          {draft.status === "REVISION_REQUESTED" && (
            <>
              <div className="border-t border-sz-n-200 px-3.5 py-2 text-[12px] text-sz-n-500">
                {decided}에 수정을 요청했어요
              </div>
              {draft.decisionNote && (
                <div className="-mt-0.5 px-3.5 pb-2.5 text-[12px] leading-[1.6] text-sz-n-600">
                  <b className="font-medium text-sz-n-700">요청한 내용</b> ·{" "}
                  {draft.decisionNote}
                </div>
              )}
            </>
          )}
        </div>
        <span className="text-[11px] text-sz-n-400">
          {formatMessageTime(draft.submittedAt)}
        </span>
      </div>

      {draft.status === "APPROVED" && (
        <ThreadSysLine>'{draft.title}'을 승인했어요</ThreadSysLine>
      )}
      {draft.status === "REVISION_REQUESTED" && (
        <ThreadSysLine>'{draft.title}' 수정을 요청했어요</ThreadSysLine>
      )}
      {draft.status === "DEEMED_APPROVED" && (
        <ThreadSysLine>
          회신 기한이 지나 '{draft.title}'이 승인된 것으로 처리됐어요
        </ThreadSysLine>
      )}

      {isRevising && (
        <RevisionModal
          draft={draft}
          isPending={isPending}
          onClose={() => setIsRevising(false)}
          onSubmit={note =>
            reply(
              { draft, reply: { type: "REVISION", note } },
              {
                onSuccess: () => {
                  toast.success("수정을 요청했어요")
                  setIsRevising(false)
                },
              }
            )
          }
        />
      )}
    </>
  )
}

/** 수정 요청 창(04 A20) — 고칠 내용 필수 300자 · 쓴 내용이 있을 때 닫으면 확인 창(B4와 같은 규칙) */
function RevisionModal(props: {
  draft: DraftSubmissionCard
  isPending: boolean
  onClose: () => void
  onSubmit: (note: string) => void
}) {
  const { draft, isPending, onClose, onSubmit } = props
  const [note, setNote] = useState("")
  const trimmed = note.trim()

  const requestClose = async () => {
    if (trimmed && !(await confirmDiscardDraft())) return
    onClose()
  }

  return (
    <ModalShell
      isOpen
      title="수정을 요청할까요?"
      width={460}
      onClose={() => void requestClose()}
      bodyClassName="p-[22px]"
      footer={
        <>
          <Btn variant="secondary" onClick={() => void requestClose()}>
            취소
          </Btn>
          <Btn
            variant="primary"
            disabled={!trimmed}
            isLoading={isPending}
            onClick={() => onSubmit(trimmed)}
          >
            수정 요청 보내기
          </Btn>
        </>
      }
    >
      <div className="mb-3.5 flex flex-col gap-0.5 rounded-[6px] border border-sz-n-200 bg-sz-n-50 px-3 py-2.5">
        <b className="text-[12px] font-semibold text-sz-n-900">{draft.title}</b>
        <span className="text-[11px] text-sz-n-600">
          {draft.groupBuyTitle} · {draft.contractNumber}
        </span>
      </div>
      <div className="mb-1.5 flex items-center text-[12px] font-medium text-sz-n-700">
        고칠 내용 <span className="ml-0.5 text-sz-danger-text">*</span>
        <span className="ml-auto text-[11px] font-normal text-sz-n-500">
          {note.length} / {REVISION_NOTE_MAX}
        </span>
      </div>
      <textarea
        aria-label="고칠 내용"
        autoFocus
        className={TEXTAREA_CLASS}
        maxLength={REVISION_NOTE_MAX}
        placeholder="수정 요청 내용을 입력해 주세요"
        value={note}
        onChange={event => setNote(event.target.value)}
      />
      <div className="mt-2 text-[11px] leading-[1.6] text-sz-n-500">
        보내면 인플루언서가 고쳐서 다시 보내요. 고친 초안은 새 카드로 오고 회신
        기한은 그날부터 다시 세요.
      </div>
    </ModalShell>
  )
}
