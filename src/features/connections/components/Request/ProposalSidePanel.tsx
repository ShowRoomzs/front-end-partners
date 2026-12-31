import toast from "@/common/lib/toast"
import {
  RequestAttachmentChips,
  StatusText,
} from "@/features/connections/components/Request/RequestParts"
import {
  mmdd,
  proposalStatusText,
  SENT_STATUS_LABEL,
} from "@/features/connections/utils/requestStatus"
import { useSentProposal } from "@/features/connections/hooks/useConnectionRequests"
import type { SentProposal } from "@/features/connections/types"
import Btn from "@/features/contracts/components/shared/Btn"
import { proposalService } from "@/features/proposals/services/proposalService"
import { proposalSummaryRows } from "@/features/proposals/utils/summary"
import { cn } from "@/lib/utils"
import { X } from "lucide-react"
import { useState } from "react"

const METHOD_LABEL: Record<SentProposal["method"], string> = {
  CONNECTION_REQUEST: "연결 요청",
  THREAD: "스레드",
}

/**
 * [제안서] 패널(04 A13 · A13a) — 대화 위 오른쪽 400px로 겹침(아래 입력칸은 가리지 않음).
 * 위 = 이 인플루언서에게 보낸 제안서(최신이 맨 위 · 제목 · 보낸 날 · 보낸 길 · 상태) · 아래 = 고른 제안서 요약 +
 * [문서로 보기](A15) · [PDF 다운로드] · 첨부. 머리 [제안서 보내기](A16). 보낸 제안서만 보인다(보낸 때 사본).
 * 목록 = `GET /seller/threads/{threadId}/proposals` · 요약 = `GET /seller/proposal-sends/{sendId}` · PDF = 서버.
 */
export default function ProposalSidePanel(props: {
  proposals: Array<SentProposal>
  selectedId: number | null
  isLoading?: boolean
  onSelect: (sentProposalId: number) => void
  onClose: () => void
  onOpenDocument: (proposal: SentProposal) => void
  onSendProposal: () => void
  sendDisabled?: boolean
}) {
  const {
    proposals,
    selectedId,
    isLoading = false,
    onSelect,
    onClose,
    onOpenDocument,
    onSendProposal,
    sendDisabled = false,
  } = props
  const selected =
    proposals.find(proposal => proposal.sentProposalId === selectedId) ??
    proposals[0] ??
    null
  const { data: detail, isLoading: isLoadingDetail } = useSentProposal(
    selected?.sentProposalId ?? null
  )
  const [isDownloading, setIsDownloading] = useState(false)

  const handleDownload = async () => {
    if (!detail) return
    setIsDownloading(true)
    try {
      await proposalService.downloadSendPdf(
        detail.sentProposalId,
        `${detail.content.brand.brandName}_${detail.title}_제안서.pdf`
      )
      toast.neutral("PDF를 다운로드했어요")
    } catch {
      // 실패 사유는 apiInstance가 토스트로 띄운다
    } finally {
      setIsDownloading(false)
    }
  }

  return (
    <aside className="absolute top-0 right-0 bottom-0 z-[4] flex w-[400px] flex-col border-l border-sz-n-200 bg-white shadow-[-4px_0_16px_rgba(26,27,31,0.06)]">
      <div className="flex h-12 shrink-0 items-center gap-2 border-b border-sz-n-200 px-4">
        <span className="flex-1 text-[13px] font-semibold text-sz-n-900">
          제안서
        </span>
        <Btn
          variant="secondary"
          disabled={sendDisabled}
          onClick={onSendProposal}
        >
          제안서 보내기
        </Btn>
        <button
          type="button"
          aria-label="제안서 패널 닫기"
          onClick={onClose}
          className="text-sz-n-400 hover:text-sz-n-600"
        >
          <X className="size-4" aria-hidden />
        </button>
      </div>

      {isLoading && proposals.length === 0 ? (
        <div className="flex flex-1 items-center justify-center p-8 text-[12px] text-sz-n-500">
          불러오는 중…
        </div>
      ) : proposals.length === 0 ? (
        <div className="flex flex-1 flex-col items-center justify-center gap-3 p-8 text-center">
          <div className="text-[12px] text-sz-n-600">
            아직 보낸 제안서가 없어요
          </div>
          <Btn
            variant="primary"
            disabled={sendDisabled}
            onClick={onSendProposal}
          >
            제안서 보내기
          </Btn>
        </div>
      ) : (
        <div className="flex min-h-0 flex-1 flex-col overflow-y-auto">
          <ul className="shrink-0 border-b border-sz-n-200">
            {proposals.map(proposal => (
              <li key={proposal.sentProposalId}>
                <button
                  type="button"
                  onClick={() => onSelect(proposal.sentProposalId)}
                  className={cn(
                    "flex w-full items-center gap-2 border-b border-sz-n-100 px-4 py-2.5 text-left last:border-b-0",
                    selected?.sentProposalId === proposal.sentProposalId
                      ? "bg-sz-accent-50"
                      : "hover:bg-sz-n-50"
                  )}
                >
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-[12px] font-semibold text-sz-n-900">
                      {proposal.title}
                    </span>
                    <span className="block text-[11px] text-sz-n-500">
                      {mmdd(proposal.sentAt)} · {METHOD_LABEL[proposal.method]}
                    </span>
                  </span>
                  <StatusText
                    tone={
                      proposal.status === "ACCEPTED"
                        ? "ok"
                        : proposal.status === "WAITING"
                          ? "wait"
                          : "muted"
                    }
                  >
                    {SENT_STATUS_LABEL[proposal.status]}
                  </StatusText>
                </button>
              </li>
            ))}
          </ul>

          {selected && (
            <div className="p-4">
              <dl className="flex flex-col gap-1.5 text-[12px]">
                <div className="flex gap-2.5">
                  <dt className="w-[84px] shrink-0 text-sz-n-500">상태</dt>
                  <dd className="flex-1">
                    <StatusText
                      tone={proposalStatusText(selected).tone}
                      className="text-[12px]"
                    >
                      {proposalStatusText(selected).text}
                    </StatusText>
                  </dd>
                </div>
                {(detail ? proposalSummaryRows(detail.content) : []).map(
                  row => (
                    <div key={row.label} className="flex gap-2.5">
                      <dt className="w-[84px] shrink-0 text-sz-n-500">
                        {row.label}
                      </dt>
                      <dd className="flex-1 leading-[1.6] text-sz-n-900">
                        {row.value}
                      </dd>
                    </div>
                  )
                )}
              </dl>
              {isLoadingDetail && (
                <div className="mt-2 text-[11px] text-sz-n-500">
                  내용을 불러오는 중…
                </div>
              )}
              <div className="mt-3 flex gap-2">
                <Btn
                  variant="secondary"
                  className="flex-1"
                  onClick={() => onOpenDocument(selected)}
                >
                  문서로 보기
                </Btn>
                <Btn
                  variant="secondary"
                  className="flex-1"
                  disabled={!detail}
                  isLoading={isDownloading}
                  onClick={() => void handleDownload()}
                >
                  PDF 다운로드
                </Btn>
              </div>
              <div className="mt-4 text-[11px] font-semibold text-sz-n-500">
                첨부 파일
              </div>
              {detail && detail.attachments.length > 0 ? (
                <RequestAttachmentChips
                  attachments={detail.attachments}
                  className="mt-1.5 flex-col"
                />
              ) : (
                <div className="mt-1 text-[11px] text-sz-n-500">
                  첨부 파일 없음
                </div>
              )}
            </div>
          )}
        </div>
      )}
    </aside>
  )
}
