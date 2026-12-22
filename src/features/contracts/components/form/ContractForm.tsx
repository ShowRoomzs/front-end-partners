import { reviewRejectReasonLabel } from "@/features/contracts/constants/labels"
import { confirm } from "@/common/components/ConfirmModal/confirm"
import DetailCard, { FieldRow } from "@/common/components/DetailCard/DetailCard"
import Notice from "@/common/components/Notice/Notice"
import RecordNav from "@/common/components/RecordNav/RecordNav"
import { formatDateTimeShort } from "@/common/utils/formatDate"
import ClausesCard from "@/features/contracts/components/form/ClausesCard"
import ContentCard from "@/features/contracts/components/form/ContentCard"
import CounterpartyCard from "@/features/contracts/components/form/CounterpartyCard"
import DuplicateSourceBanner from "@/features/contracts/components/form/DuplicateSourceBanner"
import FixedFeeCard from "@/features/contracts/components/form/FixedFeeCard"
import FormActionBar from "@/features/contracts/components/form/FormActionBar"
import ItemsCard from "@/features/contracts/components/form/ItemsCard"
import NoteCard from "@/features/contracts/components/form/NoteCard"
import PeriodCard from "@/features/contracts/components/form/PeriodCard"
import SettlementSummaryCard from "@/features/contracts/components/form/SettlementSummaryCard"
import SanctionNotice from "@/features/contracts/components/shared/SanctionNotice"
import ClausesModal from "@/features/contracts/components/modals/ClausesModal"
import DeleteDraftModal from "@/features/contracts/components/modals/DeleteDraftModal"
import ReviewRequestModal from "@/features/contracts/components/modals/ReviewRequestModal"
import UnsavedLeaveModal from "@/features/contracts/components/modals/UnsavedLeaveModal"
import { FSUB_CLASS } from "@/features/contracts/components/shared/styles"
import { CONTRACT_LIST_PATH } from "@/features/contracts/constants/params"
import { VIOLATION_FIELD_CARD } from "@/features/contracts/constants/labels"
import { DRAFT_SUSPENDED_NOTICE } from "@/features/contracts/constants/suspension"
import { useContractForm } from "@/features/contracts/hooks/useContractForm"
import {
  useDeleteContract,
  useRequestReview,
  useUpdateContract,
  useValidateContract,
} from "@/features/contracts/hooks/useContractMutations"
import { useUnsavedLeaveGuard } from "@/features/contracts/hooks/useUnsavedLeaveGuard"
import type {
  ContractClausesResponse,
  ContractDetailResponse,
  ContractFormSourcesResponse,
  ContractViolation,
  ContractWarning,
} from "@/features/contracts/types"
import {
  getApiErrorCode,
  getApiErrorMessage,
  isContractValidationError,
} from "@/features/contracts/utils/apiError"
import { saveDevContractExtras } from "@/features/contracts/contracts.devMock"
import { CONTRACT_1220_SERVER_FIELDS } from "@/features/contracts/constants/serverGaps"
import {
  pickDevExtras,
  toUpdateRequest,
} from "@/features/contracts/utils/contractForm"
import {
  applyProposal,
  loadAcceptedProposals,
  type AcceptedProposalOption,
  type ProposalImportResult,
} from "@/features/contracts/utils/proposalImport"
import { useAccountSuspension } from "@/features/suspension"
import { useCallback, useEffect, useRef, useState } from "react"
import toast from "@/common/lib/toast"
import { useLocation, useNavigate } from "react-router-dom"

interface ContractFormProps {
  detail: ContractDetailResponse
  sources: ContractFormSourcesResponse
  clauses: ContractClausesResponse | undefined
  /** 상세를 다시 받아 폼을 되돌릴 때(편집 충돌) */
  onRefetch: () => Promise<ContractDetailResponse | undefined>
}

interface LocationState {
  /** 재작성 직후 — 복사 즉시 재검증 결과와 출처 공구명 */
  duplicateValidation?: { hardViolations: Array<ContractViolation> }
  sourceTitle?: string | null
  /**
   * 연결·소통 대화방의 수락한 제안서 카드 [이 조건으로 계약 작성](04 A14 → 07 B1p) — 새 초안을 만든 뒤
   * 이 값을 state로 넘기면 들어오자마자 그 제안서를 가져온다
   */
  importProposalId?: number
}

/**
 * B1·B2·B3·B2a(작성중) · B3d 편집 — 한 화면이다. 값과 버튼 상태만 바뀐다.
 *
 * 필수 미입력은 에러 문구 없이 [검토 요청] 비활성, 규칙 위반에만 인라인 문구(절대 규칙).
 * 규칙의 정본은 서버(`/validate`)이고, 여기 판정은 즉시 피드백이다.
 */
export default function ContractForm(props: ContractFormProps) {
  const { detail, sources, clauses, onRefetch } = props
  const navigate = useNavigate()
  const location = useLocation()
  const locationState = (location.state ?? {}) as LocationState

  const form = useContractForm(detail, sources.products)
  /*
    시안 15 S4a — 정지 전에 써 둔 초안은 열람 · 삭제만. 작성 · 수정 · 임시저장 · 검토 요청은 서버도 409로 막는다
    (CONTRACT_UPDATE · CONTRACT_REVIEW_REQUEST). 해제되면 같은 초안에서 이어 쓰니 값은 그대로 보여준다.
  */
  const { isSuspended } = useAccountSuspension()
  const {
    values,
    version,
    hasErrors,
    requiredOk,
    isDirty,
    changedSections,
    hydrate,
    applyViolations,
    set: setValues,
  } = form

  const { mutateAsync: updateContract, isPending: isSaving } =
    useUpdateContract()
  const { mutateAsync: deleteContract, isPending: isDeleting } =
    useDeleteContract()
  const { mutateAsync: validateContract } = useValidateContract()
  const { mutateAsync: requestReview, isPending: isRequesting } =
    useRequestReview()

  // 시안 B2a — 저장본으로 다시 들어오면 서버의 마지막 임시저장 시각부터 보여준다
  const [savedAt, setSavedAt] = useState<string | null>(detail.updatedAt)
  const hasSavedOnceRef = useRef(false)
  const [isValidating, setIsValidating] = useState(false)
  const [reviewWarnings, setReviewWarnings] =
    useState<Array<ContractWarning> | null>(null)
  const [isDeleteOpen, setIsDeleteOpen] = useState(false)
  const [isClausesOpen, setIsClausesOpen] = useState(false)

  const guard = useUnsavedLeaveGuard({ when: isDirty })

  /*
    [제안서에서 가져오기](B1 · B1p) — 서버 API가 없어 DEV 목업만 읽는다(배포본은 빈 목록 → 줄째 숨김).
    스레드로 상대가 고정된 계약이면 그 상대가 수락한 제안서만 보인다.
  */
  const [acceptedProposals, setAcceptedProposals] = useState<
    Array<AcceptedProposalOption>
  >([])
  const [importedKey, setImportedKey] = useState<string | null>(null)
  const [importResult, setImportResult] = useState<ProposalImportResult | null>(
    null
  )
  useEffect(() => {
    let alive = true
    void loadAcceptedProposals().then(options => {
      if (!alive) {
        return
      }
      const fixed = detail.counterparty.fixed ? detail.counterparty : null
      setAcceptedProposals(
        fixed
          ? options.filter(
              option =>
                option.creatorId === fixed.creatorId ||
                option.showroomName === fixed.showroomName
            )
          : options
      )
    })
    return () => {
      alive = false
    }
  }, [detail.counterparty])

  const applyImport = useCallback(
    (option: AcceptedProposalOption) => {
      const result = applyProposal(
        option,
        sources.counterparties,
        sources.products
      )
      setValues(result.patch)
      setImportedKey(option.key)
      setImportResult(result)
    },
    [setValues, sources.counterparties, sources.products]
  )

  const handleImport = useCallback(
    async (key: string | null) => {
      // 「가져오지 않음」으로 돌려도 채운 값은 그대로 둔다(B1p) — 상대 잠금만 풀린다
      if (key === null) {
        setImportedKey(null)
        setImportResult(null)
        return
      }
      const option = acceptedProposals.find(item => item.key === key)
      if (!option) {
        return
      }
      if (importedKey !== null && importedKey !== key) {
        const ok = await confirm({
          title: "다른 제안서에서 가져올까요?",
          content:
            "가져온 칸을 이 제안서의 값으로 덮어써요. 직접 넣은 옵션별 최소 물량 · 지급 시점도 다시 넣어야 해요.",
          confirmText: "가져오기",
        })
        if (!ok) {
          return
        }
      }
      applyImport(option)
    },
    [acceptedProposals, applyImport, importedKey]
  )

  // 대화방 [이 조건으로 계약 작성]으로 들어오면 한 번 바로 가져온다
  const appliedEntryImportRef = useRef(false)
  useEffect(() => {
    const proposalId = locationState.importProposalId
    if (appliedEntryImportRef.current || proposalId === undefined) {
      return
    }
    const option = acceptedProposals.find(
      item =>
        item.proposalId === proposalId &&
        (detail.counterparty.creatorId === null ||
          item.creatorId === detail.counterparty.creatorId ||
          item.showroomName === detail.counterparty.showroomName)
    )
    if (option) {
      appliedEntryImportRef.current = true
      applyImport(option)
    }
  }, [
    acceptedProposals,
    applyImport,
    detail.counterparty,
    locationState.importProposalId,
  ])

  // 재작성 직후 — 복사 즉시 재검증 결과를 위반 행에 띄운다(§26-5). 한 번만.
  const appliedDuplicateRef = useRef(false)
  useEffect(() => {
    if (appliedDuplicateRef.current || !locationState.duplicateValidation) {
      return
    }
    appliedDuplicateRef.current = true
    applyViolations(locationState.duplicateValidation.hardViolations)
  }, [applyViolations, locationState.duplicateValidation])

  const goToList = useCallback(() => {
    navigate({ pathname: CONTRACT_LIST_PATH, search: location.search })
  }, [navigate, location.search])

  const scrollToFirstViolation = useCallback(
    (violations: Array<ContractViolation>) => {
      const first = violations.find(violation => violation.kind === "RULE")
      const field = first?.field ?? ""
      const target = VIOLATION_FIELD_CARD.find(entry =>
        field.startsWith(entry.prefix)
      )
      if (target) {
        document
          .getElementById(target.cardId)
          ?.scrollIntoView({ behavior: "smooth", block: "center" })
      }
    },
    []
  )

  /** 임시저장 — 성공하면 서버가 돌려준 상세로 폼을 되돌린다(버전 갱신 포함) */
  /**
   * 다른 탭·늦게 끝난 요청 때문에 서버 상태가 이미 바뀌었으면(검토 요청됨 등) 상세를 다시 불러온다.
   * 폼은 `key`에 상태가 들어 있어 새 상태의 화면으로 다시 그려진다.
   */
  const refetchIfStatusChanged = useCallback(
    async (code: string | undefined) => {
      if (
        code === "CONTRACT_STATUS_CONFLICT" ||
        code === "CONTRACT_EDIT_LOCKED"
      ) {
        await onRefetch()
      }
    },
    [onRefetch]
  )

  const save = useCallback(async (): Promise<ContractDetailResponse | null> => {
    try {
      // 서버가 아직 받지 않는 1220 새 칸은 DEV 저장소에만 남긴다(배포본은 이 분기가 빠진다)
      if (import.meta.env.DEV && !CONTRACT_1220_SERVER_FIELDS) {
        saveDevContractExtras(detail.contractId, pickDevExtras(values))
      }
      const saved = await updateContract({
        contractId: detail.contractId,
        body: toUpdateRequest(values, version),
      })
      hydrate(saved)
      hasSavedOnceRef.current = true
      setSavedAt(saved.updatedAt ?? new Date().toISOString())
      return saved
    } catch (error) {
      const code = getApiErrorCode(error)
      if (code === "CONTRACT_MODIFIED_ELSEWHERE") {
        const reload = await confirm({
          title: "다른 곳에서 먼저 저장되었습니다",
          content:
            "이 계약이 다른 탭이나 기기에서 먼저 저장되었습니다. 서버에 저장된 내용을 불러올까요? 지금 입력한 내용은 사라집니다.",
          confirmText: "불러오기",
          cancelText: "유지",
        })
        if (reload) {
          const fresh = await onRefetch()
          if (fresh) {
            hydrate(fresh)
          }
        }
        return null
      }
      toast.error(getApiErrorMessage(error) ?? "임시저장하지 못했습니다")
      await refetchIfStatusChanged(code)
      return null
    }
  }, [
    detail.contractId,
    hydrate,
    onRefetch,
    refetchIfStatusChanged,
    updateContract,
    values,
    version,
  ])

  const handleSave = useCallback(async () => {
    if (isSaving || isSuspended) {
      return
    }
    const saved = await save()
    if (saved) {
      toast.neutral("임시저장했습니다")
    }
  }, [isSaving, isSuspended, save])

  /**
   * [검토 요청] — ① 변경분 저장 ② 서버 검증 ③ 경고 열거 모달(C3) ④ 확정.
   * 하드 위반이 남아 있으면 모달을 열지 않고 위반 칸으로 보낸다.
   */
  const handleRequestReview = useCallback(async () => {
    if (isValidating || isRequesting || isSuspended) {
      return
    }
    setIsValidating(true)
    try {
      if (isDirty) {
        const saved = await save()
        if (!saved) {
          return
        }
      }
      const validation = await validateContract(detail.contractId)
      if (!validation.canSubmit) {
        applyViolations(validation.hardViolations)
        scrollToFirstViolation(validation.hardViolations)
        if (validation.hardViolations.every(v => v.kind === "REQUIRED")) {
          toast.warning("아직 입력하지 않은 필수 항목이 있습니다")
        }
        return
      }
      setReviewWarnings(validation.warnings)
    } finally {
      setIsValidating(false)
    }
  }, [
    applyViolations,
    detail.contractId,
    isDirty,
    isRequesting,
    isSuspended,
    isValidating,
    save,
    scrollToFirstViolation,
    validateContract,
  ])

  const handleConfirmReview = useCallback(async () => {
    if (!reviewWarnings || isRequesting) {
      return
    }
    try {
      await requestReview({
        contractId: detail.contractId,
        body: { acknowledgedWarnings: reviewWarnings.map(w => w.code) },
      })
      setReviewWarnings(null)
      toast.success(
        detail.title
          ? `「${detail.title}」 계약 검토를 요청했습니다`
          : "계약 검토를 요청했습니다",
        { description: "운영팀 검토 결과는 알림으로 알려 드립니다" }
      )
      // 상태가 바뀌어 같은 라우트가 검토 대기 화면으로 다시 그려진다(무효화는 훅이 한다)
    } catch (error) {
      setReviewWarnings(null)
      if (isContractValidationError(error)) {
        const violations = error.response?.data.hardViolations ?? []
        applyViolations(violations)
        scrollToFirstViolation(violations)
        toast.error("계약 내용을 다시 확인해 주세요.")
        return
      }
      const code = getApiErrorCode(error)
      if (code === "CONTRACT_WARNING_MISMATCH") {
        toast.error(
          getApiErrorMessage(error) ??
            "확인한 주의 항목이 현재 내용과 다릅니다. 다시 확인해 주세요."
        )
        // 경고 집합이 바뀌었으니 다시 판정해 모달을 새로 띄운다
        const validation = await validateContract(detail.contractId)
        if (validation.canSubmit) {
          setReviewWarnings(validation.warnings)
        } else {
          applyViolations(validation.hardViolations)
        }
        return
      }
      toast.error(getApiErrorMessage(error) ?? "검토를 요청하지 못했습니다")
      await refetchIfStatusChanged(code)
    }
  }, [
    applyViolations,
    detail.contractId,
    detail.title,
    isRequesting,
    refetchIfStatusChanged,
    requestReview,
    reviewWarnings,
    scrollToFirstViolation,
    validateContract,
  ])

  const handleDelete = useCallback(async () => {
    if (isDeleting) {
      return
    }
    try {
      await deleteContract(detail.contractId)
      setIsDeleteOpen(false)
      guard.bypassNext()
      toast.success("작성 중인 계약을 삭제했습니다.")
      navigate(CONTRACT_LIST_PATH)
    } catch {
      // 인터셉터가 서버 문구를 토스트로 띄운다
    }
  }, [deleteContract, detail.contractId, guard, isDeleting, navigate])

  /** C6 [저장 없이 나가기] — 한 번도 저장하지 않은 빈 초안은 지워서 작성중 탭에 쌓이지 않게 한다 */
  const handleLeaveWithoutSave = useCallback(() => {
    if (version === 0 && !hasSavedOnceRef.current) {
      void deleteContract(detail.contractId).catch(() => undefined)
    }
    guard.proceed()
  }, [deleteContract, detail.contractId, guard, version])

  const handleSaveAndLeave = useCallback(async () => {
    const saved = await save()
    if (saved) {
      guard.proceed()
    } else {
      guard.stay()
    }
  }, [guard, save])

  const isRejected = detail.status === "REVIEW_REJECTED"
  const canRequestReview =
    detail.permissions.canRequestReview && requiredOk && !hasErrors

  return (
    <>
      <div className="mb-4 flex items-end justify-between gap-4">
        <div>
          <h1 className="text-[20px] font-semibold text-sz-n-900">계약 작성</h1>
          <p className="mt-0.5 text-[12px] text-sz-n-600">
            검토 요청 전까지 임시저장할 수 있어요.{" "}
            <b className="font-semibold text-sz-n-900">
              검토 요청을 보내면 운영팀 검토로 넘어가고 편집이 잠겨요
            </b>
            . 검토 중에는 [요청 취소]로 되돌릴 수 있어요.
          </p>
        </div>
        <RecordNav onList={goToList} />
      </div>

      {isSuspended && (
        <SanctionNotice tone="neutral" title={DRAFT_SUSPENDED_NOTICE.title}>
          {DRAFT_SUSPENDED_NOTICE.body}
        </SanctionNotice>
      )}

      {detail.sourceContractId !== null && (
        <DuplicateSourceBanner
          sourceContractId={detail.sourceContractId}
          sourceTitle={locationState.sourceTitle ?? null}
        />
      )}

      {isRejected && (
        <DetailCard
          title="검토 반려 사유"
          note={`${formatDateTimeShort(detail.review.rejectedAt)} · 어드민`}
          className="mb-4"
        >
          <Notice tone="warn" className="mb-3">
            <b className="font-semibold">어드민이 검토를 반려했습니다.</b> 아래
            사유를 반영해 수정한 뒤{" "}
            <b className="font-semibold">다시 검토를 요청</b>해 주세요.
          </Notice>
          <FieldRow label="반려 사유">
            {reviewRejectReasonLabel(detail.review.rejectReason?.code)}
            {detail.review.rejectReason?.detail && (
              <div className={FSUB_CLASS}>
                {detail.review.rejectReason.detail}
              </div>
            )}
          </FieldRow>
        </DetailCard>
      )}

      <div className="flex flex-col gap-4">
        {/*
          정지 중 읽기 전용 — 카드마다 disabled를 내리지 않고 fieldset 하나로 입력 · 선택 · 추가 버튼을 함께 잠근다.
          조항 전문 보기는 읽는 일이라 fieldset 밖에 둔다.
        */}
        <fieldset
          disabled={isSuspended}
          className="m-0 flex min-w-0 flex-col gap-4 border-0 p-0"
        >
          <CounterpartyCard
            form={form}
            detail={detail}
            counterparties={sources.counterparties}
            savedAt={savedAt}
            proposals={acceptedProposals}
            importedKey={importedKey}
            importResult={importResult}
            onImport={key => void handleImport(key)}
          />
          <PeriodCard form={form} />
          <ItemsCard form={form} products={sources.products} />
          <FixedFeeCard
            form={form}
            paymentBusinessDays={detail.fixedFee.paymentBusinessDays}
          />
          <ContentCard form={form} fromProposal={importedKey !== null} />
          <NoteCard form={form} />
        </fieldset>
        <SettlementSummaryCard
          settlement={detail.settlement}
          fixedFeeAmount={values.fixedFeeAmount}
          hasCounterparty={values.creatorId !== null}
        />
        <ClausesCard
          clauses={clauses}
          onOpenFullText={() => setIsClausesOpen(true)}
        />
      </div>

      <FormActionBar
        canDelete={detail.permissions.canDelete}
        canRequestReview={canRequestReview}
        isSaving={isSaving}
        isRequesting={isValidating || isRequesting}
        onDelete={() => setIsDeleteOpen(true)}
        onSave={handleSave}
        onRequestReview={handleRequestReview}
        suspended={isSuspended}
      />

      {reviewWarnings && (
        <ReviewRequestModal
          values={values}
          counterparties={sources.counterparties}
          warnings={reviewWarnings}
          isPending={isRequesting}
          onCancel={() => setReviewWarnings(null)}
          onConfirm={handleConfirmReview}
        />
      )}

      {isDeleteOpen && (
        <DeleteDraftModal
          isPending={isDeleting}
          onClose={() => setIsDeleteOpen(false)}
          onConfirm={handleDelete}
        />
      )}

      {isClausesOpen && (
        <ClausesModal
          clauses={clauses}
          onClose={() => setIsClausesOpen(false)}
        />
      )}

      {guard.isBlocked && (
        <UnsavedLeaveModal
          changedSections={changedSections}
          isSaving={isSaving}
          onLeave={handleLeaveWithoutSave}
          onSaveAndLeave={handleSaveAndLeave}
          onStay={guard.stay}
        />
      )}
    </>
  )
}
