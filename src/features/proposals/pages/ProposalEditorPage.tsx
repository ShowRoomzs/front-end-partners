import { usePageSubtitle } from "@/common/components/MainLayout/usePageSubtitle"
import toast from "@/common/lib/toast"
import { formatDateOnly } from "@/common/utils/formatDate"
import Btn from "@/features/contracts/components/shared/Btn"
import { useAccountSuspension } from "@/features/suspension"
import EditorSidePanel from "@/features/proposals/components/editor/EditorSidePanel"
import {
  BrandCard,
  ConditionsCard,
  ContentGuideCard,
  InfoCard,
  IntroCard,
  ItemsCard,
  MemoCard,
  ShippingCard,
} from "@/features/proposals/components/editor/ProposalCards"
import {
  LeaveConfirmModal,
  RecipientsCard,
  RecipientsModal,
} from "@/features/proposals/components/editor/Recipients"
import ScheduleCard from "@/features/proposals/components/editor/ScheduleCard"
import ProposalPreview from "@/features/proposals/components/preview/ProposalPreview"
import SendProposalModal from "@/features/proposals/components/send/SendProposalModal"
import {
  PROPOSAL_LIST_PATH,
  proposalDetailPath,
} from "@/features/proposals/constants"
import {
  useClosePublicLink,
  useProposalDetail,
  useProposalSources,
  useSaveProposal,
} from "@/features/proposals/hooks/useProposalQueries"
import { makeDraft, scrollToSection } from "@/features/proposals/utils/editor"
import {
  sectionErrorCounts,
  totalErrorCount,
  validateProposal,
  type ProposalErrors,
} from "@/features/proposals/utils/validate"
import type {
  ProposalContent,
  ProposalRecipient,
} from "@/features/proposals/types"
import { useEffect, useMemo, useRef, useState } from "react"
import {
  useBlocker,
  useLocation,
  useNavigate,
  useParams,
} from "react-router-dom"

/**
 * P2 새 제안서 · P4 수정 — 왼쪽 카드 9개(= 문서 섹션 순서) + 오른쪽 고정 패널.
 * 저장할 때 검사(P2a) · 고친 뒤 나가면 확인 창(P4b · 사이드바 · 뒤로 가기 포함) · 미리보기(P3) · 보내기(P3b).
 */
export default function ProposalEditorPage() {
  const navigate = useNavigate()
  const location = useLocation()
  const params = useParams<{ proposalId: string }>()
  const proposalId = params.proposalId ? Number(params.proposalId) : null
  const isNew = proposalId === null

  const { data: detail, isLoading: isLoadingDetail } =
    useProposalDetail(proposalId)
  const { data: sources } = useProposalSources()
  const save = useSaveProposal()
  const closeLink = useClosePublicLink()
  const { isSuspended } = useAccountSuspension()

  usePageSubtitle(isNew ? "새 제안서" : "제안서 수정")

  const [content, setContent] = useState<ProposalContent | null>(null)
  const [savedJson, setSavedJson] = useState<string | null>(null)
  const [errors, setErrors] = useState<ProposalErrors | null>(null)
  const [isPreviewOpen, setIsPreviewOpen] = useState(false)
  // 새 제안서에서 [저장하고 보내기]로 넘어오면 저장된 주소에서 보내기 창을 바로 연다
  const [isSendOpen, setIsSendOpen] = useState(
    () => (location.state as { openSend?: boolean } | null)?.openSend === true
  )
  const [isAllOpen, setIsAllOpen] = useState(false)
  // 저장 직후 새 주소로 옮길 때는 확인 창을 띄우지 않는다
  const skipBlockRef = useRef(false)

  // 처음 한 번 — 새 제안서는 초안, 수정은 저장된 값
  useEffect(() => {
    if (content) return
    if (isNew && sources) {
      setContent(makeDraft(sources))
      setSavedJson(null)
    } else if (!isNew && detail) {
      setContent(detail.content)
      setSavedJson(JSON.stringify(detail.content))
    }
  }, [content, detail, isNew, sources])

  const isDirty = content !== null && JSON.stringify(content) !== savedJson
  // 저장할 때 드러난 오류는 고치는 대로 다시 센다
  const liveErrors = useMemo(
    () => (errors && content ? validateProposal(content) : null),
    [errors, content]
  )
  const errorCounts = liveErrors ? sectionErrorCounts(liveErrors) : null
  const totalErrors = liveErrors ? totalErrorCount(liveErrors) : 0

  const blocker = useBlocker(
    ({ currentLocation, nextLocation }) =>
      !skipBlockRef.current &&
      (isNew ? content !== null && isDirtyForNew(content, sources) : isDirty) &&
      currentLocation.pathname !== nextLocation.pathname
  )

  if (!content) {
    return (
      <div className="py-20 text-center text-[12px] text-sz-n-500">
        {isLoadingDetail || !sources
          ? "불러오는 중…"
          : "제안서를 찾을 수 없어요"}
      </div>
    )
  }

  const update = (patch: Partial<ProposalContent>) =>
    setContent(current => (current ? { ...current, ...patch } : current))

  /** 저장 — 검사(P2a) 뒤 저장 · 토스트 「제안서를 저장했어요」 · 성공하면 true */
  const handleSave = async (openSend = false): Promise<number | null> => {
    const found = validateProposal(content)
    if (totalErrorCount(found) > 0) {
      setErrors(found)
      return null
    }
    setErrors(null)
    try {
      const saved = await save.mutateAsync({ proposalId, content })
      setSavedJson(JSON.stringify(saved.content))
      setContent(saved.content)
      toast.success("제안서를 저장했어요")
      if (isNew) {
        skipBlockRef.current = true
        navigate(proposalDetailPath(saved.proposalId), {
          replace: true,
          state: { openSend },
        })
      }
      return saved.proposalId
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "저장하지 못했어요")
      return null
    }
  }

  /** [보내기] — 고친 내용이 있으면 [저장하고 보내기](저장한 뒤 보내기 창) */
  const handleSend = async () => {
    if (isNew || isDirty) {
      const savedId = await handleSave(isNew)
      if (savedId === null || isNew) return // 새 제안서는 저장된 주소에서 보내기 창이 열린다
    }
    setIsSendOpen(true)
  }

  const openThread = (recipient: ProposalRecipient) => {
    if (recipient.threadId === null) return
    navigate(`/connections?threadId=${recipient.threadId}`)
  }

  const goToSection = (section: Parameters<typeof scrollToSection>[0]) => {
    setIsPreviewOpen(false)
    setIsSendOpen(false)
    window.setTimeout(() => scrollToSection(section), 50)
  }

  const cardProps = { content, onChange: update, errors: liveErrors }
  const stats =
    detail && detail.recipients.length > 0
      ? {
          accepted: detail.recipients.filter(r => r.status === "ACCEPTED")
            .length,
          rejected: detail.recipients.filter(r => r.status === "REJECTED")
            .length,
        }
      : null

  return (
    <div className="flex shrink-0 flex-col">
      <div className="mb-4 flex items-start justify-between">
        <div>
          <h1 className="text-[20px] font-semibold text-sz-n-900">
            {isNew ? "새 제안서" : content.title || "제안서"}
          </h1>
          <p className="mt-0.5 text-[12px] text-sz-n-600">
            {stats
              ? "보낸 적 있는 제안서예요 · 고친 내용은 다음에 보내는 사람부터 보여요"
              : "한 번 만들어 두면 문서(PDF) · 요청함 · 제안 링크 · 안내문으로 보낼 수 있어요"}
          </p>
        </div>
        <Btn onClick={() => navigate(PROPOSAL_LIST_PATH)}>목록</Btn>
      </div>

      <div className="grid grid-cols-[minmax(0,1fr)_320px] items-start gap-4">
        <div className="flex flex-col gap-4">
          <InfoCard {...cardProps} />
          <BrandCard {...cardProps} />
          <IntroCard {...cardProps} />
          <ItemsCard {...cardProps} products={sources?.products ?? []} />
          <ConditionsCard {...cardProps} />
          <ScheduleCard {...cardProps} />
          <ContentGuideCard {...cardProps} />
          <ShippingCard {...cardProps} />
          <MemoCard {...cardProps} />
        </div>
        <EditorSidePanel
          content={content}
          isNew={isNew}
          isDirty={isDirty}
          isSaving={save.isPending}
          isSuspended={isSuspended}
          errorCounts={errorCounts}
          totalErrors={totalErrors}
          stats={stats}
          updatedAt={detail ? formatDateOnly(detail.updatedAt) : null}
          onSave={() => void handleSave()}
          onPreview={() => setIsPreviewOpen(true)}
          onSend={() => void handleSend()}
          onCancel={() => navigate(PROPOSAL_LIST_PATH)}
          recipientsSlot={
            detail &&
            (detail.recipients.length > 0 || detail.publicLink?.open) ? (
              <RecipientsCard
                recipients={detail.recipients}
                publicLink={detail.publicLink}
                onOpenAll={() => setIsAllOpen(true)}
                onOpenThread={openThread}
                isClosingLink={closeLink.isPending}
                onClosePublicLink={() =>
                  closeLink.mutate(detail.proposalId, {
                    onSuccess: () => toast.success("공용 링크를 닫았어요"),
                  })
                }
              />
            ) : null
          }
        />
      </div>

      {isPreviewOpen && (
        <ProposalPreview
          content={content}
          proposalId={proposalId}
          isSaved={!isNew && !isDirty}
          onClose={() => setIsPreviewOpen(false)}
          onSend={() => {
            setIsPreviewOpen(false)
            void handleSend()
          }}
          onGoToSection={goToSection}
        />
      )}
      {isSendOpen && proposalId !== null && (
        <SendProposalModal
          proposalId={proposalId}
          onClose={() => setIsSendOpen(false)}
          onEditProposal={() => goToSection("conditions")}
        />
      )}
      {isAllOpen && detail && (
        <RecipientsModal
          title={detail.content.title}
          recipients={detail.recipients}
          onClose={() => setIsAllOpen(false)}
          onOpenThread={openThread}
        />
      )}
      {blocker.state === "blocked" && (
        <LeaveConfirmModal
          onLeave={() => blocker.proceed()}
          onStay={() => blocker.reset()}
        />
      )}
    </div>
  )
}

/** 새 제안서는 초안과 달라졌을 때만 「고친 내용」이다 */
function isDirtyForNew(
  content: ProposalContent,
  sources: Parameters<typeof makeDraft>[0] | undefined
) {
  return (
    !sources || JSON.stringify(content) !== JSON.stringify(makeDraft(sources))
  )
}
