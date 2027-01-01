import toast from "@/common/lib/toast"
import { parseServerDateTime } from "@/common/utils/formatDate"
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
import { useState, type ReactNode } from "react"

const METHOD_LABEL: Record<SentProposal["method"], string> = {
  CONNECTION_REQUEST: "연결 요청",
  THREAD: "스레드",
}

/** 시안 `.pz-kv` — 윗선 · 이름 84px · 값 한 줄(넘치면 …) */
function Row(props: { label: string; title?: string; children: ReactNode }) {
  return (
    <div className="flex gap-2.5 border-t border-sz-n-100 py-[7px]">
      <dt className="w-[84px] shrink-0 text-sz-n-500">{props.label}</dt>
      <dd
        title={props.title}
        className="min-w-0 flex-1 truncate font-medium text-sz-n-900"
      >
        {props.children}
      </dd>
    </div>
  )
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
    <aside className="absolute top-0 right-0 bottom-0 z-[4] flex w-[400px] flex-col border-l border-sz-n-200 bg-white shadow-[-8px_0_24px_rgba(26,27,31,0.06)]">
      <div className="flex shrink-0 items-center gap-1.5 border-b border-sz-n-200 py-3 pr-3 pl-4">
        <b className="text-[13px] font-semibold text-sz-n-900">보낸 제안서</b>
        {proposals.length > 0 && (
          <span className="text-[12px] text-sz-n-500">{proposals.length}</span>
        )}
        <Btn
          className="ml-auto h-7 px-2.5"
          disabled={sendDisabled}
          onClick={onSendProposal}
        >
          제안서 보내기
        </Btn>
        <button
          type="button"
          aria-label="제안서 패널 닫기"
          onClick={onClose}
          className="flex size-7 items-center justify-center rounded-[6px] text-sz-n-500 hover:bg-sz-n-100"
        >
          <X className="size-3.5" aria-hidden />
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
          <ul className="shrink-0 border-b border-sz-n-200 [&>li:last-child>button]:border-b-0">
            {proposals.map(proposal => (
              <li key={proposal.sentProposalId}>
                <button
                  type="button"
                  onClick={() => onSelect(proposal.sentProposalId)}
                  className={cn(
                    "flex w-full items-center gap-2.5 border-b border-sz-n-100 px-4 py-2.5 text-left text-[12px]",
                    selected?.sentProposalId === proposal.sentProposalId
                      ? "bg-sz-n-50 font-semibold text-sz-n-900"
                      : "text-sz-n-700 hover:bg-sz-n-50"
                  )}
                >
                  <span className="min-w-0 flex-1 truncate">
                    {proposal.title}
                  </span>
                  <span className="shrink-0 text-[11px] font-normal text-sz-n-500">
                    {mmdd(proposal.sentAt)} · {METHOD_LABEL[proposal.method]}
                  </span>
                  <StatusText
                    className={cn(
                      "min-w-14 text-right",
                      proposal.status !== "ACCEPTED" && "font-normal"
                    )}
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
              <div className="text-[13px] font-semibold text-sz-n-900">
                {selected.title}
              </div>
              <div className="mt-0.5 mb-2.5 text-[11px] text-sz-n-500">
                {parseServerDateTime(selected.sentAt).format("YYYY.MM.DD")}{" "}
                {METHOD_LABEL[selected.method]}
                {selected.method === "THREAD" ? "로" : "으로"} 보냄
              </div>
              <dl className="text-[12px]">
                <Row label="상태">
                  <StatusText
                    tone={proposalStatusText(selected).tone}
                    className={cn(
                      "text-[12px]",
                      selected.status === "WAITING" && "font-semibold"
                    )}
                  >
                    {proposalStatusText(selected).text.replace(
                      "회신 기다리는",
                      "기다리는"
                    )}
                  </StatusText>
                </Row>
                {(detail ? proposalSummaryRows(detail.content) : []).map(
                  row => (
                    <Row key={row.label} label={row.label} title={row.value}>
                      {row.value}
                    </Row>
                  )
                )}
              </dl>
              {isLoadingDetail && (
                <div className="mt-2 text-[11px] text-sz-n-500">
                  내용을 불러오는 중…
                </div>
              )}
              <div className="mt-3 flex gap-1.5">
                <Btn onClick={() => onOpenDocument(selected)}>문서로 보기</Btn>
                <Btn
                  disabled={!detail}
                  isLoading={isDownloading}
                  onClick={() => void handleDownload()}
                >
                  PDF 다운로드
                </Btn>
              </div>
              {detail && detail.attachments.length > 0 && (
                <>
                  <div className="mt-[18px] text-[12px] font-semibold text-sz-n-900">
                    첨부 파일 {detail.attachments.length}
                  </div>
                  <RequestAttachmentChips
                    attachments={detail.attachments}
                    className="mt-2 flex-col"
                  />
                </>
              )}
              {detail?.attachments.length === 0 && (
                <div className="mt-[18px] text-[12px] text-sz-n-500">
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
