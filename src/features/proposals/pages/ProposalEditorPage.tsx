import BackButton from "@/common/components/BackButton/BackButton"
import { usePageSubtitle } from "@/common/components/MainLayout/usePageSubtitle"
import toast from "@/common/lib/toast"
import { formatDateOnly } from "@/common/utils/formatDate"
import { useAccountSuspension } from "@/features/suspension"
import EditorSidePanel from "@/features/proposals/components/editor/EditorSidePanel"
import {
  BrandCard,
  ConditionsCard,
  InfoCard,
  ItemsCard,
  MemoCard,
  ShippingCard,
} from "@/features/proposals/components/editor/ProposalCards"
import {
  ClosePublicLinkModal,
  ContactModal,
  LeaveConfirmModal,
  PublicLinkCard,
  RecipientsCard,
  RecipientsModal,
} from "@/features/proposals/components/editor/Recipients"
import SaveSentConfirmModal from "@/features/proposals/components/editor/SaveSentConfirmModal"
import ProposalPreview from "@/features/proposals/components/preview/ProposalPreview"
import SendProposalModal from "@/features/proposals/components/send/SendProposalModal"
import {
  PROPOSAL_LIST_PATH,
  proposalDetailPath,
} from "@/features/proposals/constants"
import {
  useClosePublicLink,
  useCopyInvite,
  useDuplicateContent,
  useOpenNewPublicLink,
  useProposalDetail,
  useProposalRecipients,
  useProposalSources,
  useSaveProposal,
} from "@/features/proposals/hooks/useProposalQueries"
import { scrollToSection } from "@/features/proposals/utils/editor"
import {
  missingTotal,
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
  useSearchParams,
} from "react-router-dom"

interface EditorLocationState {
  /** 새 제안서에서 [저장하고 보내기]로 넘어오면 저장된 주소에서 보내기 창을 바로 연다 */
  openSend?: boolean
  /** 목록 [복제] — 이 제안서의 복제 폼(서버 `duplicate-form`)으로 새 제안서를 연다 */
  duplicateFrom?: number
}

/**
 * P2 새 제안서 · P4 수정 — 왼쪽 카드 6개(= 문서 섹션 순서) + 오른쪽 고정 패널.
 * 저장할 때 검사(P2a) · 고친 뒤 나가면 확인 창(P4b · 사이드바 · 뒤로 가기 포함) · 미리보기(P3) · 보내기(P3b).
 * 새 제안서의 처음 값 = 서버 초안(`form-sources.draft`) · [복제]면 서버 복제 폼(저장 전).
 */
export default function ProposalEditorPage() {
  const navigate = useNavigate()
  const location = useLocation()
  const locationState = (location.state ?? {}) as EditorLocationState
  const params = useParams<{ proposalId: string }>()
  const proposalId = params.proposalId ? Number(params.proposalId) : null
  const isNew = proposalId === null
  const duplicateFrom = isNew ? (locationState.duplicateFrom ?? null) : null

  const {
    data: detail,
    isLoading: isLoadingDetail,
    refetch: refetchDetail,
  } = useProposalDetail(proposalId)
  const { data: sources } = useProposalSources()
  const { data: duplicateContent, isError: isDuplicateError } =
    useDuplicateContent(duplicateFrom)
  const save = useSaveProposal()
  const closeLink = useClosePublicLink()
  const openNewLink = useOpenNewPublicLink()
  const copyInvite = useCopyInvite()
  const { isSuspended } = useAccountSuspension()

  const [searchParams, setSearchParams] = useSearchParams()
  const { data: allRecipients } = useProposalRecipients(
    proposalId ?? 0,
    proposalId !== null && searchParams.has("contact")
  )

  usePageSubtitle(isNew ? "새 제안서" : "제안서 수정")

  const [content, setContent] = useState<ProposalContent | null>(null)
  // 고친 내용 판정의 기준 — 새 제안서는 처음 채운 값, 수정은 저장된 값
  const [savedJson, setSavedJson] = useState<string | null>(null)
  const [errors, setErrors] = useState<ProposalErrors | null>(null)
  const [isPreviewOpen, setIsPreviewOpen] = useState(false)
  const [isSendOpen, setIsSendOpen] = useState(
    () => locationState.openSend === true
  )
  const [isAllOpen, setIsAllOpen] = useState(false)
  const [contactId, setContactId] = useState<number | null>(null)
  const [isCloseLinkOpen, setIsCloseLinkOpen] = useState(false)
  // P4i — 확인을 기다리는 저장. SEND면 저장한 뒤 보내기 창을 연다
  const [pendingSave, setPendingSave] = useState<"SAVE" | "SEND" | null>(null)
  // 저장 직후 새 주소로 옮길 때는 확인 창을 띄우지 않는다
  const skipBlockRef = useRef(false)

  // 처음 한 번 — 새 제안서는 서버 초안(또는 복제 폼), 수정은 저장된 값
  const initial: ProposalContent | null = isNew
    ? duplicateFrom !== null
      ? // 복제 폼을 못 읽으면 초안으로 연다
        (duplicateContent ??
        (isDuplicateError ? (sources?.draft ?? null) : null))
      : (sources?.draft ?? null)
    : (detail?.content ?? null)
  useEffect(() => {
    if (content || !initial) return
    setContent(initial)
    setSavedJson(JSON.stringify(initial))
  }, [content, initial])

  const displayedProductIds = useMemo(
    () => new Set((sources?.products ?? []).map(product => product.productId)),
    [sources]
  )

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
      isDirty &&
      currentLocation.pathname !== nextLocation.pathname
  )

  if (!content) {
    return (
      <div className="py-20 text-center text-[12px] text-sz-n-500">
        {isLoadingDetail || (isNew && !sources)
          ? "불러오는 중…"
          : "제안서를 찾을 수 없어요"}
      </div>
    )
  }

  const update = (patch: Partial<ProposalContent>) =>
    setContent(current => (current ? { ...current, ...patch } : current))

  /** 저장 — 검사(P2a) 뒤 저장 · 토스트 「제안서를 저장했어요」 · 성공하면 제안서 id */
  const handleSave = async (openSend = false): Promise<number | null> => {
    const found = validateProposal(content)
    if (totalErrorCount(found) > 0) {
      setErrors(found)
      return null
    }
    setErrors(null)
    try {
      const saved = await save.mutateAsync({
        proposalId,
        content,
        version: detail?.version ?? null,
      })
      toast.success("제안서를 저장했어요")
      if (isNew) {
        skipBlockRef.current = true
        navigate(proposalDetailPath(saved.proposalId), {
          replace: true,
          state: { openSend },
        })
        return saved.proposalId
      }
      // 서버가 정리한 값(빈 칸 · 소개 · 버전)으로 다시 맞춘다
      const fresh = await refetchDetail()
      const next = fresh.data?.content ?? content
      setContent(next)
      setSavedJson(JSON.stringify(next))
      return saved.proposalId
    } catch {
      // 실패 사유(칸 오류 · 버전 충돌 · 10개 한도)는 인터셉터가 서버 문구로 띄운다
      return null
    }
  }

  const runSave = async (kind: "SAVE" | "SEND") => {
    const savedId = await handleSave(isNew && kind === "SEND")
    // 새 제안서는 저장된 주소에서 보내기 창이 열린다
    if (kind === "SEND" && savedId !== null && !isNew) setIsSendOpen(true)
  }

  const waitingCount = detail?.waitingCount ?? 0
  const hasOpenPublicLink =
    !!detail?.publicLink?.open && !detail.publicLink.expired

  /**
   * [저장만 하기] · [저장하고 보내기] — 함께 바뀌는 제안서(기다리는 사람 · 열린 공용 링크)가 있으면
   * 먼저 묻는다(P4i). 제목은 목록에서만 보이므로 제목만 바꿨으면 묻지 않는다.
   */
  const requestSave = (kind: "SAVE" | "SEND") => {
    const found = validateProposal(content)
    if (totalErrorCount(found) > 0) {
      setErrors(found)
      return
    }
    const saved = savedJson ? (JSON.parse(savedJson) as ProposalContent) : null
    const onlyTitle =
      saved !== null &&
      JSON.stringify({ ...content, title: saved.title }) === savedJson
    if ((waitingCount > 0 || hasOpenPublicLink) && !onlyTitle) {
      setPendingSave(kind)
      return
    }
    void runSave(kind)
  }

  /** [보내기] — 고친 내용이 있으면 [저장하고 보내기](저장한 뒤 보내기 창) */
  const handleSend = () => {
    if (isNew || isDirty) requestSave("SEND")
    else setIsSendOpen(true)
  }

  const openThread = (recipient: ProposalRecipient) => {
    if (recipient.threadId === null) return
    navigate(`/connections?threadId=${recipient.threadId}`)
  }

  // 「연락처를 남겼어요」 알림으로 들어오면 그 사람의 연락처 창이 열려 있다(22 N5)
  const contactKey = contactId ?? Number(searchParams.get("contact") ?? 0)
  const contact =
    [...(detail?.recipients ?? []), ...(allRecipients ?? [])].find(
      recipient => recipient.recipientId === contactKey && recipient.contact
    ) ?? null

  const goToSection = (section: Parameters<typeof scrollToSection>[0]) => {
    setIsPreviewOpen(false)
    setIsSendOpen(false)
    window.setTimeout(() => scrollToSection(section), 50)
  }

  const cardProps = { content, onChange: update, errors: liveErrors }
  const stats = detail && detail.recipientCount > 0 ? detail.stats : null

  return (
    <div className="flex shrink-0 flex-col">
      <div className="mb-4 flex items-center">
        <BackButton
          label="제안 목록으로"
          onClick={() => navigate(PROPOSAL_LIST_PATH)}
        />
        <div className="min-w-0">
          <h1 className="text-[20px] font-semibold text-sz-n-900">
            {isNew ? "새 제안서" : content.title || "제안서"}
          </h1>
          {stats && (
            <p className="mt-0.5 text-[12px] text-sz-n-600">
              보낸 적 있는 제안서예요
            </p>
          )}
        </div>
      </div>

      <div className="grid grid-cols-[minmax(0,1fr)_320px] items-start gap-4">
        <div className="flex flex-col gap-4">
          <InfoCard {...cardProps} />
          <BrandCard {...cardProps} />
          <ItemsCard {...cardProps} products={sources?.products ?? []} />
          <ConditionsCard {...cardProps} />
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
          sentCount={detail?.recipientCount ?? 0}
          updatedAt={detail ? formatDateOnly(detail.updatedAt) : null}
          onSave={() => requestSave("SAVE")}
          onPreview={() => setIsPreviewOpen(true)}
          onSend={handleSend}
          onCancel={() => navigate(PROPOSAL_LIST_PATH)}
          hasPublicLink={!!detail?.publicLink}
        >
          {detail && detail.recipientCount > 0 && (
            <RecipientsCard
              recipients={detail.recipients}
              recipientCount={detail.recipientCount}
              onOpenAll={() => setIsAllOpen(true)}
              onOpenThread={openThread}
              onOpenContact={recipient => setContactId(recipient.recipientId)}
            />
          )}
          {detail?.publicLink && (
            <PublicLinkCard
              publicLink={detail.publicLink}
              isExternalSale={detail.content.salesMethod === "EXTERNAL_LINK"}
              isPending={openNewLink.isPending || copyInvite.isPending}
              isSuspended={isSuspended}
              onClose={() => setIsCloseLinkOpen(true)}
              onCopy={() =>
                copyInvite.mutate({
                  proposalId: detail.proposalId,
                  channel: "LINK",
                })
              }
              onOpenNew={() =>
                // 토스트 없음 — 이 카드가 열린 상태로 바뀐다(P4d)
                openNewLink.mutate(detail.proposalId)
              }
            />
          )}
        </EditorSidePanel>
      </div>

      {isPreviewOpen && (
        <ProposalPreview
          content={content}
          proposalId={proposalId}
          isSaved={!isNew && !isDirty}
          displayedProductIds={displayedProductIds}
          canSend={totalErrors === 0 && missingTotal(content) === 0}
          onClose={() => setIsPreviewOpen(false)}
          onSend={() => {
            setIsPreviewOpen(false)
            handleSend()
          }}
        />
      )}
      {isSendOpen && proposalId !== null && (
        <SendProposalModal
          proposalId={proposalId}
          onClose={() => setIsSendOpen(false)}
          onEditProposal={() => goToSection("items")}
        />
      )}
      {isAllOpen && detail && (
        <RecipientsModal
          proposalId={detail.proposalId}
          title={detail.content.title}
          onClose={() => setIsAllOpen(false)}
          onOpenThread={openThread}
        />
      )}
      {contact && (
        <ContactModal
          recipient={contact}
          onClose={() => {
            setContactId(null)
            if (searchParams.has("contact"))
              setSearchParams({}, { replace: true })
          }}
        />
      )}
      {pendingSave && (
        <SaveSentConfirmModal
          waitingCount={waitingCount}
          hasOpenPublicLink={hasOpenPublicLink}
          hasAccepted={(detail?.stats.accepted ?? 0) > 0}
          isPending={save.isPending}
          onClose={() => setPendingSave(null)}
          onConfirm={() =>
            void runSave(pendingSave).finally(() => setPendingSave(null))
          }
        />
      )}
      {isCloseLinkOpen && detail && (
        <ClosePublicLinkModal
          isExternalSale={detail.content.salesMethod === "EXTERNAL_LINK"}
          closingCount={detail.publicLink?.closingCount ?? 0}
          isPending={closeLink.isPending}
          onClose={() => setIsCloseLinkOpen(false)}
          onConfirm={() =>
            // 토스트 없음 — 「MM.DD에 닫았어요」로 바뀐다(17 T6 「띄우지 않는 곳」)
            closeLink.mutate(detail.proposalId, {
              onSettled: () => setIsCloseLinkOpen(false),
            })
          }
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
