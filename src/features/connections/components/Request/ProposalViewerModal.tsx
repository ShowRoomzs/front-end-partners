import toast from "@/common/lib/toast"
import {
  RequestAttachmentChips,
  StatusText,
} from "@/features/connections/components/Request/RequestParts"
import {
  mmdd,
  proposalStatusText,
} from "@/features/connections/utils/requestStatus"
import { useSentProposal } from "@/features/connections/hooks/useConnectionRequests"
import type { SentProposal } from "@/features/connections/types"
import Btn from "@/features/contracts/components/shared/Btn"
import ProposalDocument from "@/features/proposals/components/document/ProposalDocument"
import { proposalService } from "@/features/proposals/services/proposalService"
import { X } from "lucide-react"
import { useEffect, useRef, useState } from "react"

const TOC = [
  "브랜드 소개",
  "상품 소개",
  "상품 · 공구가",
  "진행 조건",
  "진행 일정(예정)",
  "콘텐츠 가이드",
  "배송",
  "회신 방법",
]

const METHOD_LABEL: Record<SentProposal["method"], string> = {
  CONNECTION_REQUEST: "연결 요청",
  THREAD: "스레드",
}

/**
 * 제안서 전체 보기(04 A15 · 스튜디오 S19와 같은 창) — 읽기만 · 보낸 때 사본.
 *
 * 위 = 제목 · 받는 사람 · 보낸 날 · 보낸 길 · 「보낸 때 그대로」 + [PDF 다운로드] · 왼쪽 목차 + 첨부 ·
 * 오른쪽 문서 · 아래 줄 = 상태 글자만(브랜드 쪽은 버튼 없음) · ✕로 닫힘.
 * 사본은 `GET /seller/proposal-sends/{sendId}`, PDF는 서버가 만든다(`…/{sendId}/pdf`).
 */
export default function ProposalViewerModal(props: {
  sentProposalId: number | null
  recipientName: string
  onClose: () => void
}) {
  const { sentProposalId, recipientName, onClose } = props
  const docRef = useRef<HTMLDivElement>(null)
  const { data: proposal, isLoading } = useSentProposal(sentProposalId)
  const [isDownloading, setIsDownloading] = useState(false)

  useEffect(() => {
    if (sentProposalId === null) return
    const handle = (event: KeyboardEvent) => {
      if (event.key === "Escape") onClose()
    }
    document.addEventListener("keydown", handle)
    return () => document.removeEventListener("keydown", handle)
  }, [sentProposalId, onClose])

  if (sentProposalId === null) return null
  if (!proposal) {
    return (
      <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40">
        <div className="flex w-[360px] flex-col items-center gap-3 rounded-[8px] bg-white p-6 text-[12px] text-sz-n-600">
          {isLoading ? "제안서를 불러오는 중…" : "제안서를 불러오지 못했어요"}
          <Btn variant="secondary" onClick={onClose}>
            닫기
          </Btn>
        </div>
      </div>
    )
  }
  const status = proposalStatusText(proposal)

  const handleDownload = async () => {
    setIsDownloading(true)
    try {
      await proposalService.downloadSendPdf(
        proposal.sentProposalId,
        `${proposal.content.brand.brandName}_${proposal.title}_제안서.pdf`
      )
      toast.neutral("PDF를 다운로드했어요")
    } catch {
      // 실패 사유는 apiInstance가 토스트로 띄운다
    } finally {
      setIsDownloading(false)
    }
  }

  const jumpTo = (index: number) => {
    const headings = docRef.current?.querySelectorAll("h2")
    headings?.[index]?.scrollIntoView({ behavior: "smooth", block: "start" })
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40">
      <div className="flex h-[90vh] w-[1000px] max-w-[94vw] flex-col overflow-hidden rounded-[8px] bg-white shadow-[0_8px_24px_rgba(26,27,31,0.12)]">
        <div className="flex shrink-0 items-center gap-3 border-b border-sz-n-200 px-[22px] py-3.5">
          <div className="min-w-0 flex-1">
            <div className="truncate text-[13px] font-semibold text-sz-n-900">
              {proposal.title}
            </div>
            <div className="mt-0.5 text-[11px] text-sz-n-500">
              {recipientName} · {mmdd(proposal.sentAt)} 보냄 ·{" "}
              {METHOD_LABEL[proposal.method]} · 보낸 때 그대로
            </div>
          </div>
          <Btn
            variant="secondary"
            isLoading={isDownloading}
            onClick={() => void handleDownload()}
          >
            PDF 다운로드
          </Btn>
          <button
            type="button"
            aria-label="닫기"
            onClick={onClose}
            className="text-sz-n-400 hover:text-sz-n-600"
          >
            <X className="size-4" aria-hidden />
          </button>
        </div>

        <div className="flex min-h-0 flex-1">
          <nav className="w-[200px] shrink-0 overflow-y-auto border-r border-sz-n-200 p-4">
            <ol className="flex flex-col gap-1">
              {TOC.map((label, index) => (
                <li key={label}>
                  <button
                    type="button"
                    onClick={() => jumpTo(index)}
                    className="w-full rounded-[4px] px-2 py-1 text-left text-[12px] text-sz-n-700 hover:bg-sz-n-100"
                  >
                    <span className="mr-1.5 text-sz-n-400 tabular-nums">
                      {index + 1}
                    </span>
                    {label}
                  </button>
                </li>
              ))}
            </ol>
            <div className="mt-4 border-t border-sz-n-100 pt-3 text-[11px] font-semibold text-sz-n-500">
              첨부 파일
            </div>
            {proposal.attachments.length > 0 ? (
              <RequestAttachmentChips
                attachments={proposal.attachments}
                className="mt-2 flex-col"
              />
            ) : (
              <div className="mt-1.5 text-[11px] text-sz-n-500">
                첨부 파일 없음
              </div>
            )}
          </nav>
          <div
            ref={docRef}
            className="min-w-0 flex-1 overflow-y-auto bg-sz-n-100 p-6"
          >
            <ProposalDocument
              content={proposal.content}
              sentAt={proposal.sentAt}
              recipientName={recipientName}
            />
          </div>
        </div>

        <div className="flex shrink-0 items-center border-t border-sz-n-200 px-[22px] py-3">
          <StatusText tone={status.tone} className="text-[12px]">
            {status.text}
          </StatusText>
        </div>
      </div>
    </div>
  )
}
