import toast from "@/common/lib/toast"
import BrandAvatar from "@/common/components/ProfileAvatar/BrandAvatar"
import {
  RequestAttachmentChips,
  StatusText,
} from "@/features/connections/components/Request/RequestParts"
import { proposalStatusText } from "@/features/connections/utils/requestStatus"
import {
  useSentProposal,
  useSentRequestDetail,
} from "@/features/connections/hooks/useConnectionRequests"
import type { SentProposal } from "@/features/connections/types"
import Btn from "@/features/contracts/components/shared/Btn"
import ProposalDocument from "@/features/proposals/components/document/ProposalDocument"
import { proposalService } from "@/features/proposals/services/proposalService"
import { ymd } from "@/features/proposals/utils/period"
import { cn } from "@/lib/utils"
import { X } from "lucide-react"
import { useEffect, useRef, useState } from "react"

const TOC = ["브랜드 소개", "상품 · 공구가", "진행 조건", "배송", "비고"]

const METHOD_LABEL: Record<SentProposal["method"], string> = {
  CONNECTION_REQUEST: "연결 요청으로",
  THREAD: "스레드로",
}

/**
 * 제안서 전체 보기(04 A15 · 스튜디오 S19와 같은 창) — 읽기만 · 보낸 때 사본.
 *
 * 위 = 제목 · 받는 사람 · 보낸 날 · 보낸 길 + [PDF 다운로드] · 왼쪽 목차 + 첨부 ·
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
  const filesRef = useRef<HTMLDivElement>(null)
  const { data: proposal, isLoading } = useSentProposal(sentProposalId)
  // 함께 보낸 메시지(A15 파란 상자) — 제안서 사본 응답에는 없어 연결 요청에서 읽는다
  const { data: request } = useSentRequestDetail(
    proposal?.connectionRequestId ?? null
  )
  const [activeSection, setActiveSection] = useState(0)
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

  // 비고가 없으면 5번이 없다
  const toc = proposal.content.memo?.trim() ? TOC : TOC.slice(0, 4)
  const { attachments } = proposal

  const jumpTo = (index: number) => {
    setActiveSection(index)
    const headings = docRef.current?.querySelectorAll("h2")
    headings?.[index]?.scrollIntoView({ behavior: "smooth", block: "start" })
  }

  /** 읽는 자리의 번호를 켠다 — 끝까지 내리면 마지막 번호 */
  const handleScroll = () => {
    const box = docRef.current
    if (!box) return
    const top = box.getBoundingClientRect().top + 80
    const headings = Array.from(box.querySelectorAll("h2"))
    const passed = headings.filter(
      heading => heading.getBoundingClientRect().top <= top
    ).length
    const isEnd = box.scrollTop + box.clientHeight >= box.scrollHeight - 2
    setActiveSection(isEnd ? headings.length - 1 : Math.max(0, passed - 1))
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40">
      <div className="flex h-[min(940px,92vh)] w-[920px] max-w-[94vw] flex-col overflow-hidden rounded-[8px] bg-white shadow-[0_8px_24px_rgba(26,27,31,0.12)]">
        <div className="flex shrink-0 items-center gap-3 border-b border-sz-n-200 py-3.5 pr-4 pl-5">
          <BrandAvatar src={proposal.content.brand.imageUrl} size={38} />
          <div className="min-w-0 flex-1">
            <div className="truncate text-[13px] font-semibold text-sz-n-900">
              {proposal.title}
            </div>
            <div className="mt-0.5 text-[11px] text-sz-n-500">
              {recipientName} · {ymd(proposal.sentAt)}{" "}
              {METHOD_LABEL[proposal.method]} 보냄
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
            className="p-1.5 text-sz-n-600 hover:text-sz-n-900"
          >
            <X className="size-4" aria-hidden />
          </button>
        </div>

        <div className="flex min-h-0 flex-1">
          <nav
            aria-label="제안서 목차"
            className="w-[190px] shrink-0 overflow-y-auto border-r border-sz-n-200 bg-sz-n-50 px-2.5 py-3"
          >
            {toc.map((label, index) => {
              const isOn = index === activeSection
              return (
                <button
                  key={label}
                  type="button"
                  aria-current={isOn || undefined}
                  onClick={() => jumpTo(index)}
                  className={cn(
                    "flex w-full items-center gap-2 rounded-[6px] px-2.5 py-[7px] text-left text-[12px] whitespace-nowrap",
                    isOn
                      ? "bg-sz-n-200 font-semibold text-sz-n-900"
                      : "text-sz-n-700 hover:bg-sz-n-100"
                  )}
                >
                  <span
                    className={cn(
                      "flex size-[18px] shrink-0 items-center justify-center rounded-[4px] text-[11px] font-bold",
                      isOn
                        ? "bg-sz-accent-500 text-white"
                        : "bg-sz-n-200 text-sz-n-700"
                    )}
                  >
                    {index + 1}
                  </span>
                  {label}
                </button>
              )
            })}
            {attachments.length > 0 && (
              <button
                type="button"
                onClick={() =>
                  filesRef.current?.scrollIntoView({ behavior: "smooth" })
                }
                className="mt-2 block w-full border-t border-sz-n-200 px-2.5 pt-3 pb-[7px] text-left text-[12px] text-sz-n-700"
              >
                첨부 파일 {attachments.length}
              </button>
            )}
          </nav>
          <div
            ref={docRef}
            onScroll={handleScroll}
            className="min-w-0 flex-1 overflow-y-auto px-10 pt-7 pb-10"
          >
            <ProposalDocument
              content={proposal.content}
              message={request?.message}
              sentAt={proposal.sentAt}
              recipientName={recipientName}
            />
            {attachments.length > 0 && (
              <div ref={filesRef} className="mx-auto mt-6 w-[560px]">
                <div className="mb-2 text-[13px] font-bold text-sz-n-900">
                  첨부 파일 {attachments.length}
                </div>
                <RequestAttachmentChips attachments={attachments} size="doc" />
              </div>
            )}
          </div>
        </div>

        <div className="flex shrink-0 items-center border-t border-sz-n-200 px-5 py-3">
          <StatusText
            tone={status.tone}
            className={cn(
              "text-[12px]",
              status.tone === "wait" && "font-semibold"
            )}
          >
            {status.text}
          </StatusText>
        </div>
      </div>
    </div>
  )
}
