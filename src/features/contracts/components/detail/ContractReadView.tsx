import { operatorThreadPath } from "@/features/connections/utils/operatorRequest"
import {
  DetailHeader,
  DetailLayout,
} from "@/common/components/DetailLayout/DetailLayout"
import RecordNav from "@/common/components/RecordNav/RecordNav"
import ContractConditions from "@/features/contracts/components/detail/ContractConditions"
import ContractPanel from "@/features/contracts/components/detail/ContractPanel"
import DocumentsCard from "@/features/contracts/components/detail/DocumentsCard"
import DraftApprovalsCard from "@/features/contracts/components/detail/DraftApprovalsCard"
import ReasonCard from "@/features/contracts/components/detail/ReasonCard"
import CancelReviewModal from "@/features/contracts/components/modals/CancelReviewModal"
import DeleteDraftModal from "@/features/contracts/components/modals/DeleteDraftModal"
import TerminationRequestModal from "@/features/contracts/components/modals/TerminationRequestModal"
import { CONTRACT_LIST_PATH } from "@/features/contracts/constants/params"
import { TERMINATION_PENDING_TEXT } from "@/features/contracts/constants/provisional"
import {
  useCancelReviewRequest,
  useDeleteContract,
  useDuplicateContract,
  useRequestResend,
  useRequestTermination,
} from "@/features/contracts/hooks/useContractMutations"
import type {
  ContractDetailResponse,
  ContractDocumentType,
  ContractTerminationRequestBody,
} from "@/features/contracts/types"
import {
  CONCLUDED_VIEWS,
  headerMeta,
  type ContractViewState,
} from "@/features/contracts/utils/contractView"
import {
  contractStatusLabel,
  toneToVariant,
} from "@/features/contracts/utils/statusBadge"
import StatusBadge from "@/common/components/StatusBadge/StatusBadge"
import { useGetGroupBuyDetail } from "@/features/groupBuy/hooks/useGroupBuyQueries"
import { useAccountSuspension } from "@/features/suspension"
import { useCallback, useState } from "react"
import toast from "@/common/lib/toast"
import { useLocation, useNavigate } from "react-router-dom"

interface ContractReadViewProps {
  detail: ContractDetailResponse
  view: ContractViewState
  brandName: string
  onEditAfterReject: () => void
}

/**
 * 계약서 모드(B3c~B9) — 한 응답으로 상태별 화면을 모두 그린다.
 * 왼쪽: (사유 · 계약 문서) → 계약 내용 한 장 → 초안 승인 기록 / 오른쪽 고정 패널: 상태 문장 · 단계 · 버튼 · 이력.
 */
export default function ContractReadView(props: ContractReadViewProps) {
  const { detail, view, brandName, onEditAfterReject } = props
  const navigate = useNavigate()
  const location = useLocation()
  const { isSuspended, sanction } = useAccountSuspension()

  const { mutateAsync: requestResend, isPending: isResending } =
    useRequestResend()
  const { mutateAsync: cancelReview, isPending: isCanceling } =
    useCancelReviewRequest()
  const { mutateAsync: duplicate, isPending: isDuplicating } =
    useDuplicateContract()
  const { mutateAsync: deleteContract, isPending: isDeleting } =
    useDeleteContract()
  const {
    mutateAsync: requestTermination,
    isPending: isRequestingTermination,
  } = useRequestTermination()

  const [isCancelOpen, setIsCancelOpen] = useState(false)
  const [isDeleteOpen, setIsDeleteOpen] = useState(false)
  const [isTerminationOpen, setIsTerminationOpen] = useState(false)

  const isConcluded = CONCLUDED_VIEWS.includes(view)

  // 공구 상태 · 열린 시각 — 상태는 계약 응답에 있으면 그 값을, 없으면 공구 상세 값을 쓴다
  const { groupBuyId, status, statusLabel, statusTone } = detail.groupBuy
  const { data: groupBuyDetail } = useGetGroupBuyDetail(
    isConcluded && groupBuyId !== null ? groupBuyId : NaN,
    {}
  )
  const groupBuy = groupBuyDetail?.groupBuy
  const groupBuyState =
    status && statusLabel && statusTone
      ? { status, label: statusLabel, tone: statusTone }
      : groupBuy
        ? {
            status: groupBuy.status,
            label: groupBuy.statusLabel,
            tone: groupBuy.statusTone,
          }
        : null

  // 이전 · 다음은 서버가 목록 조건으로 계산한다(navigation · 5d6789ec) — 페이지 경계 너머도 잇는다
  const prevId = detail.navigation?.prevContractId ?? null
  const nextId = detail.navigation?.nextContractId ?? null
  const goToRecord = useCallback(
    (id: number) => {
      navigate({
        pathname: `${CONTRACT_LIST_PATH}/${id}`,
        search: location.search,
      })
    },
    [navigate, location.search]
  )

  const goToList = useCallback(() => {
    navigate({ pathname: CONTRACT_LIST_PATH, search: location.search })
  }, [navigate, location.search])

  const openThread = useCallback(() => {
    // connectionId가 있으면 그 연결의 대화방을 바로 고른다 — 상대 이름은 목록에 없을 때의 예비
    const { connectionId, showroomName } = detail.counterparty
    const params = new URLSearchParams()
    if (connectionId != null) params.set("connectionId", String(connectionId))
    if (showroomName) params.set("counterpart", showroomName)
    const query = params.toString()
    navigate(query ? `/connections?${query}` : "/connections")
  }, [detail.counterparty, navigate])

  /** [어드민에 문의] — 운영팀 소통 스레드로 간다(별도 요청 화면을 두지 않는다 · §25-3a) */
  const contactAdmin = useCallback(() => {
    navigate(
      operatorThreadPath("CONTRACT_INQUIRY", {
        id: detail.contractId,
        name: detail.title,
      })
    )
  }, [detail.contractId, detail.title, navigate])

  const openDocument = useCallback(
    (type: ContractDocumentType) => {
      const doc = detail.documents.find(item => item.type === type)
      if (doc) {
        window.open(doc.downloadUrl, "_blank")
      }
    },
    [detail.documents]
  )

  const handleResend = useCallback(async () => {
    if (isResending || isSuspended) {
      return
    }
    try {
      const result = await requestResend(detail.contractId)
      if (result.alreadyRequested) {
        toast.info(
          "이미 접수된 재발송 요청이 있어요. 운영팀 확인을 기다려 주세요."
        )
      } else {
        toast.info(
          "서명 안내 재발송을 요청했어요. 운영팀이 확인한 뒤 전자계약 서비스에서 다시 보내요."
        )
      }
    } catch {
      // 인터셉터가 서버 문구를 토스트로 띄운다
    }
  }, [detail.contractId, isResending, isSuspended, requestResend])

  const handleCancelReview = useCallback(async () => {
    if (isCanceling) {
      return
    }
    try {
      await cancelReview(detail.contractId)
      setIsCancelOpen(false)
      toast.success("검토 요청을 취소했어요. 작성 중으로 돌아가요.")
    } catch {
      setIsCancelOpen(false)
    }
  }, [cancelReview, detail.contractId, isCanceling])

  const handleDuplicate = useCallback(async () => {
    // 재작성도 새 계약의 시작이다 — 정지 중엔 서버가 CONTRACT_CREATE로 막는다
    if (isDuplicating || isSuspended) {
      return
    }
    try {
      const result = await duplicate(detail.contractId)
      // 작성 화면 상단 배너가 출처를 계속 보여 준다 — 토스트는 방금 한 복사의 결과(ui-partner-17-toast T6)
      toast.neutral(
        detail.title
          ? `「${detail.title}」의 조건을 복사했어요`
          : "계약 조건을 복사했어요"
      )
      navigate(`${CONTRACT_LIST_PATH}/${result.contractId}`, {
        state: {
          duplicateValidation: result.validation,
          sourceTitle: detail.title,
        },
      })
    } catch {
      // 인터셉터가 서버 문구를 토스트로 띄운다
    }
  }, [
    detail.contractId,
    detail.title,
    duplicate,
    isDuplicating,
    isSuspended,
    navigate,
  ])

  const handleRequestTermination = useCallback(
    async (body: ContractTerminationRequestBody) => {
      if (isRequestingTermination) {
        return
      }
      try {
        await requestTermination({ detail, body })
        setIsTerminationOpen(false)
        toast.info(TERMINATION_PENDING_TEXT.toast)
      } catch {
        // 인터셉터가 서버 문구를 토스트로 띄운다
      }
    },
    [detail, isRequestingTermination, requestTermination]
  )

  const handleDelete = useCallback(async () => {
    if (isDeleting) {
      return
    }
    try {
      await deleteContract(detail.contractId)
      setIsDeleteOpen(false)
      toast.success("계약을 삭제했어요.")
      navigate(CONTRACT_LIST_PATH)
    } catch {
      setIsDeleteOpen(false)
    }
  }, [deleteContract, detail.contractId, isDeleting, navigate])

  return (
    <>
      <DetailHeader
        back={{ label: "계약 목록으로", onClick: goToList }}
        title={detail.title ?? "(공구명 미입력)"}
        badge={
          <StatusBadge variant={toneToVariant(detail.statusTone)}>
            {contractStatusLabel(detail.status, detail.statusLabel)}
          </StatusBadge>
        }
        description={headerMeta(detail, view)}
        right={
          <RecordNav
            onPrev={prevId !== null ? () => goToRecord(prevId) : undefined}
            onNext={nextId !== null ? () => goToRecord(nextId) : undefined}
          />
        }
      />

      <DetailLayout
        panel={
          <ContractPanel
            detail={detail}
            view={view}
            brandName={brandName}
            groupBuyState={groupBuyState}
            groupBuyOpenedAt={groupBuy?.openedAt ?? null}
            suspended={isSuspended}
            suspendedAt={sanction?.suspendedAt ?? null}
            isResending={isResending}
            isCanceling={isCanceling}
            isDuplicating={isDuplicating}
            onOpenDraft={() => openDocument("GENERATED_DRAFT")}
            onOpenThread={openThread}
            onOpenGroupBuy={() =>
              navigate(
                detail.groupBuy.groupBuyId !== null
                  ? `/group-buy/${detail.groupBuy.groupBuyId}`
                  : "/group-buy"
              )
            }
            onContactAdmin={contactAdmin}
            onCancelRequest={() => setIsCancelOpen(true)}
            onEditAfterReject={onEditAfterReject}
            onDelete={() => setIsDeleteOpen(true)}
            onResend={handleResend}
            onRequestTermination={() => setIsTerminationOpen(true)}
            onDuplicate={handleDuplicate}
          />
        }
      >
        <ReasonCard detail={detail} view={view} brandName={brandName} />

        {isConcluded && (
          <DocumentsCard
            contractId={detail.contractId}
            contractNumber={detail.contractNumber}
            documents={detail.documents}
          />
        )}

        <ContractConditions
          detail={detail}
          view={view}
          onOpenDraft={
            detail.documents.some(doc => doc.type === "GENERATED_DRAFT")
              ? () => openDocument("GENERATED_DRAFT")
              : undefined
          }
        />

        {/* 기-30 — 값이 없으면 카드째 숨김 */}
        {isConcluded && detail.draftApprovals && (
          <DraftApprovalsCard
            approvals={detail.draftApprovals}
            onOpenThread={openThread}
          />
        )}
      </DetailLayout>

      {isCancelOpen && (
        <CancelReviewModal
          detail={detail}
          isPending={isCanceling}
          onClose={() => setIsCancelOpen(false)}
          onConfirm={handleCancelReview}
        />
      )}

      {isTerminationOpen && (
        <TerminationRequestModal
          title={detail.title}
          counterpartyName={detail.counterparty.showroomName}
          establishedAt={detail.establishedAt ?? null}
          openAt={detail.period.startAt}
          fixedFeeAmount={detail.fixedFee.amount}
          isPending={isRequestingTermination}
          onClose={() => setIsTerminationOpen(false)}
          onConfirm={handleRequestTermination}
        />
      )}

      {isDeleteOpen && (
        <DeleteDraftModal
          title={detail.title}
          counterpartyName={detail.counterparty.showroomName}
          savedAt={detail.updatedAt}
          isPending={isDeleting}
          onClose={() => setIsDeleteOpen(false)}
          onConfirm={handleDelete}
        />
      )}
    </>
  )
}
