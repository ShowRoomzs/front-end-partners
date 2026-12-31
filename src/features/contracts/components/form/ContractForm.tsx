import { confirm } from "@/common/components/ConfirmModal/confirm"
import {
  DetailHeader,
  DetailLayout,
} from "@/common/components/DetailLayout/DetailLayout"
import StatusBadge from "@/common/components/StatusBadge/StatusBadge"
import ReasonCard from "@/features/contracts/components/detail/ReasonCard"
import ClausesCard from "@/features/contracts/components/form/ClausesCard"
import ContentCard from "@/features/contracts/components/form/ContentCard"
import ContractFormPanel from "@/features/contracts/components/form/ContractFormPanel"
import ContractSummaryCard from "@/features/contracts/components/form/ContractSummaryCard"
import CounterpartyCard from "@/features/contracts/components/form/CounterpartyCard"
import DuplicateSourceBanner from "@/features/contracts/components/form/DuplicateSourceBanner"
import FixedFeeCard from "@/features/contracts/components/form/FixedFeeCard"
import ItemsCard from "@/features/contracts/components/form/ItemsCard"
import NoteCard from "@/features/contracts/components/form/NoteCard"
import PeriodCard from "@/features/contracts/components/form/PeriodCard"
import SettlementSummaryCard from "@/features/contracts/components/form/SettlementSummaryCard"
import ClausesModal from "@/features/contracts/components/modals/ClausesModal"
import DeleteDraftModal from "@/features/contracts/components/modals/DeleteDraftModal"
import ReviewRequestModal from "@/features/contracts/components/modals/ReviewRequestModal"
import SaveDraftModal from "@/features/contracts/components/modals/SaveDraftModal"
import UnsavedLeaveModal from "@/features/contracts/components/modals/UnsavedLeaveModal"
import { CONTRACT_LIST_PATH } from "@/features/contracts/constants/params"
import { VIOLATION_FIELD_CARD } from "@/features/contracts/constants/labels"
import { useContractForm } from "@/features/contracts/hooks/useContractForm"
import {
  useDeleteContract,
  useRequestReview,
  useUpdateContract,
  useValidateContract,
} from "@/features/contracts/hooks/useContractMutations"
import { useDiscardBlankDraft } from "@/features/contracts/hooks/useDiscardBlankDraft"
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
import {
  countMissing,
  initialFormValues,
  isBlankDraft,
  missingRequired,
  previewWarnings,
  toUpdateRequest,
} from "@/features/contracts/utils/contractForm"
import { formatMonthDayTime } from "@/features/contracts/utils/datetime"
import {
  contractStatusLabel,
  toneToVariant,
} from "@/features/contracts/utils/statusBadge"
import {
  importProposal,
  toAcceptedProposalOptions,
  type AcceptedProposalOption,
  type ProposalImportResult,
} from "@/features/contracts/utils/proposalImport"
import { useAccountSuspension } from "@/features/suspension"
import { useCallback, useEffect, useMemo, useRef, useState } from "react"
import toast from "@/common/lib/toast"
import { useLocation, useNavigate } from "react-router-dom"

interface ContractFormProps {
  detail: ContractDetailResponse
  sources: ContractFormSourcesResponse
  clauses: ContractClausesResponse | undefined
  /** 표준 조항 · 정산 안내에 적는 내 브랜드명 */
  brandName: string
  /** 상세를 다시 받아 폼을 되돌릴 때(편집 충돌) */
  onRefetch: () => Promise<ContractDetailResponse | undefined>
}

interface LocationState {
  /** 재작성 직후 — 복사 즉시 재검증 결과와 출처 공구명 */
  duplicateValidation?: { hardViolations: Array<ContractViolation> }
  sourceTitle?: string | null
  /**
   * 연결·소통 스레드의 수락한 제안서 카드 [이 조건으로 계약 작성](04 A14 → 07 B1p) — 서버가 그 보낸 건으로
   * 채운 초안을 만든 뒤 이 값을 넘기면 고르기 칸에 그 제안서가 골라진 채로 열린다
   */
  importedProposalSendId?: number
}

/**
 * B1·B2·B3·B2a(작성중) · B3d 편집 — 한 화면이다. 값과 버튼 상태만 바뀐다.
 *
 * 필수 미입력은 에러 문구 없이 [검토 요청] 비활성, 규칙 위반에만 인라인 문구(절대 규칙).
 * 규칙의 정본은 서버(`/validate`)이고, 여기 판정은 즉시 피드백이다.
 */
export default function ContractForm(props: ContractFormProps) {
  const { detail, sources, clauses, brandName, onRefetch } = props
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
    errors,
    hasErrors,
    isDirty,
    contentTermsSynced,
    changedSections,
    hydrate,
    applyViolations,
    clearServerErrors,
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
  const [hasSavedInSession, setHasSavedInSession] = useState(false)
  const [isValidating, setIsValidating] = useState(false)
  const [reviewWarnings, setReviewWarnings] =
    useState<Array<ContractWarning> | null>(null)
  const [isDeleteOpen, setIsDeleteOpen] = useState(false)
  const [isSaveOpen, setIsSaveOpen] = useState(false)
  const [isClausesOpen, setIsClausesOpen] = useState(false)

  const guard = useUnsavedLeaveGuard({ when: isDirty })
  // 한 번도 저장하지 않은 빈 초안은 나갈 때 지워 작성 중 탭에 쌓이지 않게 한다(결정 7-62)
  const blankDraft = useDiscardBlankDraft(
    detail.contractId,
    isBlankDraft(detail) && !hasSavedInSession
  )

  /*
    [제안서에서 가져오기](B1 · B1p) — form-sources의 수락한 제안(없으면 줄째 숨김) + 서버 미리보기
    (`proposal-import` · 쓰기 없음). 스레드로 상대가 고정된 계약이면 그 상대가 수락한 것만 보인다.
  */
  const acceptedProposals = useMemo(() => {
    const options = toAcceptedProposalOptions(sources.acceptedProposals)
    const fixedId = detail.counterparty.fixed
      ? detail.counterparty.creatorId
      : null
    return fixedId === null
      ? options
      : options.filter(option => option.creatorId === fixedId)
  }, [sources.acceptedProposals, detail.counterparty])
  const [importedKey, setImportedKey] = useState<string | null>(null)
  const [importResult, setImportResult] = useState<ProposalImportResult | null>(
    null
  )
  const [isImporting, setIsImporting] = useState(false)

  /** 서버 미리보기를 받아 칸을 덮어쓴다(`fill` = false면 알림 · 위반만 — 서버가 이미 채운 초안) */
  const applyImport = useCallback(
    async (option: AcceptedProposalOption, fill = true) => {
      setIsImporting(true)
      try {
        const result = await importProposal(
          option.proposalSendId,
          sources.products
        )
        if (fill) {
          setValues(result.patch)
        }
        applyViolations(result.violations)
        setImportedKey(option.key)
        setImportResult(result)
      } catch {
        // 실패 사유(수락 취소 · 연결 끊김 등)는 apiInstance가 토스트로 띄운다
      } finally {
        setIsImporting(false)
      }
    },
    [applyViolations, setValues, sources.products]
  )

  const handleImport = useCallback(
    async (key: string | null) => {
      // 「가져오지 않음」 — 직접 적은 값까지 모두 비우고 새 계약의 처음 값으로 돌린다(AK-109)
      if (key === null) {
        setValues(
          initialFormValues(
            detail.counterparty.fixed ? detail.counterparty.creatorId : null
          )
        )
        clearServerErrors()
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
      await applyImport(option)
    },
    [
      acceptedProposals,
      applyImport,
      clearServerErrors,
      detail.counterparty,
      importedKey,
      setValues,
    ]
  )

  /*
    스레드 [이 조건으로 계약 작성]으로 들어오면 서버가 이미 그 제안서 값으로 초안을 채웠다(ContractCreateRequest
    proposalSendId) — 고르기 칸에 그 제안서를 보여 주고 알림 · 위반만 한 번 띄운다.
  */
  const appliedEntryImportRef = useRef(false)
  useEffect(() => {
    const proposalSendId = locationState.importedProposalSendId
    if (appliedEntryImportRef.current || proposalSendId === undefined) {
      return
    }
    const option = acceptedProposals.find(
      item => item.proposalSendId === proposalSendId
    )
    if (option) {
      appliedEntryImportRef.current = true
      void applyImport(option, false)
    }
  }, [acceptedProposals, applyImport, locationState.importedProposalSendId])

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
    // 반려 편집의 `?mode=edit`까지 목록에 넘기면 다음에 여는 반려 건이 바로 편집으로 열린다
    const next = new URLSearchParams(location.search)
    next.delete("mode")
    navigate({ pathname: CONTRACT_LIST_PATH, search: next.toString() })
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
      const saved = await updateContract({
        contractId: detail.contractId,
        body: toUpdateRequest(
          values,
          version,
          importResult?.proposalSendId ?? null
        ),
      })
      hydrate(saved)
      setHasSavedInSession(true)
      setSavedAt(saved.updatedAt ?? new Date().toISOString())
      return saved
    } catch (error) {
      // 저장하지 못하면 확인 창(C11)을 닫고 쓰던 화면에 남는다
      setIsSaveOpen(false)
      const code = getApiErrorCode(error)
      if (code === "CONTRACT_MODIFIED_ELSEWHERE") {
        const reload = await confirm({
          title: "다른 곳에서 먼저 저장되었어요",
          content:
            "이 계약이 다른 탭이나 기기에서 먼저 저장되었어요. 서버에 저장된 내용을 불러올까요? 지금 입력한 내용은 사라져요.",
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
      toast.error(getApiErrorMessage(error) ?? "임시저장하지 못했어요")
      await refetchIfStatusChanged(code)
      return null
    }
  }, [
    detail.contractId,
    hydrate,
    importResult,
    onRefetch,
    refetchIfStatusChanged,
    updateContract,
    values,
    version,
  ])

  /** 확인 창(C11)의 [임시저장] — 저장하고 목록으로 간다(결정 7-62). 실패하면 이 화면에 남는다 */
  const handleSave = useCallback(async () => {
    if (isSaving || isSuspended) {
      return
    }
    const saved = await save()
    if (!saved) {
      return
    }
    setIsSaveOpen(false)
    guard.bypassNext()
    toast.success(
      saved.title
        ? `「${saved.title}」 계약을 임시저장했어요`
        : "계약을 임시저장했어요"
    )
    goToList()
  }, [goToList, guard, isSaving, isSuspended, save])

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
      // 게시 기한 · 유지가 고정값과 다르게 남은 옛 임시저장은 바꾼 것이 없어도 한 번 저장해 맞춘다
      if (isDirty || !contentTermsSynced) {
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
          toast.warning("아직 입력하지 않은 필수 항목이 있어요")
        }
        return
      }
      setReviewWarnings(validation.warnings)
    } finally {
      setIsValidating(false)
    }
  }, [
    applyViolations,
    contentTermsSynced,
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
          ? `「${detail.title}」 계약 검토를 요청했어요`
          : "계약 검토를 요청했어요",
        { description: "운영팀 검토 결과는 알림으로 알려 드려요" }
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
            "확인한 주의 항목이 현재 내용과 달라요. 다시 확인해 주세요."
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
      toast.error(getApiErrorMessage(error) ?? "검토를 요청하지 못했어요")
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
      blankDraft.keep()
      guard.bypassNext()
      toast.success("작성 중인 계약을 삭제했어요")
      navigate(CONTRACT_LIST_PATH)
    } catch {
      // 인터셉터가 서버 문구를 토스트로 띄운다
    }
  }, [
    blankDraft,
    deleteContract,
    detail.contractId,
    guard,
    isDeleting,
    navigate,
  ])

  const handleSaveAndLeave = useCallback(async () => {
    const saved = await save()
    if (saved) {
      guard.proceed()
    } else {
      guard.stay()
    }
  }, [guard, save])

  const isRejected = detail.status === "REVIEW_REJECTED"
  const missing = missingRequired(values)
  const canRequestReview =
    detail.permissions.canRequestReview &&
    countMissing(missing) === 0 &&
    !hasErrors

  return (
    <>
      <DetailHeader
        back={{ label: "계약 목록으로", onClick: goToList }}
        title="계약 작성"
        badge={
          <StatusBadge variant={toneToVariant(detail.statusTone)}>
            {contractStatusLabel(detail.status, detail.statusLabel)}
          </StatusBadge>
        }
        // 시안 B2a — 임시저장본을 불러온 직후에만 저장 시각을 적는다
        description={
          savedAt && !isDirty && !hasSavedInSession
            ? `임시저장 ${formatMonthDayTime(savedAt)}`
            : undefined
        }
      />

      <DetailLayout
        panel={
          <ContractFormPanel
            missing={missing}
            errors={errors}
            warnings={previewWarnings(values, sources.products)}
            savedAt={savedAt}
            isRestored={!isDirty && !hasSavedInSession}
            isImported={importedKey !== null}
            canDelete={detail.permissions.canDelete}
            canRequestReview={canRequestReview}
            isSaving={isSaving}
            canSave={isDirty}
            isRequesting={isValidating || isRequesting}
            suspended={isSuspended}
            isRejected={isRejected}
            onDelete={() => setIsDeleteOpen(true)}
            onSave={() => setIsSaveOpen(true)}
            onRequestReview={handleRequestReview}
          />
        }
      >
        {detail.sourceContractId !== null && (
          <DuplicateSourceBanner
            sourceContractId={detail.sourceContractId}
            sourceTitle={locationState.sourceTitle ?? null}
          />
        )}
        {isRejected && (
          <ReasonCard
            detail={detail}
            view="reviewRejected"
            brandName={brandName}
          />
        )}
        {/*
          정지 중 읽기 전용 — 카드마다 disabled를 내리지 않고 fieldset 하나로 입력 · 선택 · 추가 버튼을 함께 잠근다.
          조항 전문 보기는 읽는 일이라 fieldset 밖에 둔다.
        */}
        <fieldset
          disabled={isSuspended}
          className="m-0 flex min-w-0 flex-col gap-3 border-0 p-0 [&>section]:scroll-mt-4"
        >
          <CounterpartyCard
            form={form}
            detail={detail}
            counterparties={sources.counterparties}
            proposals={acceptedProposals}
            importedKey={importedKey}
            importResult={importResult}
            isImporting={isImporting}
            onImport={key => void handleImport(key)}
          />
          <PeriodCard
            form={form}
            proposalPeriodText={importResult?.proposalPeriodText}
          />
          <ItemsCard form={form} products={sources.products} />
          <FixedFeeCard
            form={form}
            paymentBusinessDays={detail.fixedFee.paymentBusinessDays}
          />
          <ContentCard form={form} />
          <NoteCard form={form} />
        </fieldset>
        <ContractSummaryCard
          values={values}
          counterparties={sources.counterparties}
          fallbackCounterpartyName={detail.counterparty.showroomName}
          products={sources.products}
        />
        <SettlementSummaryCard
          settlement={detail.settlement}
          fixedFeeAmount={values.fixedFeeAmount}
          isTaxKnown={
            values.creatorId !== null &&
            values.creatorId === detail.counterparty.creatorId
          }
          brandName={brandName}
        />
        <ClausesCard
          clauses={clauses}
          onOpenFullText={() => setIsClausesOpen(true)}
        />
      </DetailLayout>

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

      {isSaveOpen && (
        <SaveDraftModal
          isPending={isSaving}
          onClose={() => setIsSaveOpen(false)}
          onConfirm={handleSave}
        />
      )}

      {isDeleteOpen && (
        <DeleteDraftModal
          title={values.title.trim()}
          counterpartyName={
            sources.counterparties.find(
              item => item.creatorId === values.creatorId
            )?.showroomName ??
            (values.creatorId === null
              ? null
              : detail.counterparty.showroomName)
          }
          savedAt={savedAt}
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
          onLeave={guard.proceed}
          onSaveAndLeave={handleSaveAndLeave}
          onStay={guard.stay}
        />
      )}
    </>
  )
}
