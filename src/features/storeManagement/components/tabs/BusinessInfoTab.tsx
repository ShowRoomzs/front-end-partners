import StatusBadge from "@/common/components/StatusBadge/StatusBadge"
import { Button } from "@/components/ui/button"
import { formatDateTimeShort } from "@/common/utils/formatDate"
import {
  BIRTHDATE_PLACEHOLDER,
  BIRTHDATE_REQUIRED_ERROR,
  isRepresentativeBirthdateRequired,
  sanitizeBirthdateInput,
  validateBirthdate,
} from "@/features/auth/utils/representativeBirthdate"
import { validateEmailFormat } from "@/features/auth/utils/validationHelpers"
import { BusinessInfoRequestModal } from "@/features/storeManagement/components/ChangeRequestModal/BusinessInfoRequestModal"
import { SubmittedModal } from "@/features/storeManagement/components/ChangeRequestModal/SubmittedModal"
import RequestBanner from "@/features/storeManagement/components/RequestBanner/RequestBanner"
import {
  StoreButtonRow,
  StoreField,
  StoreFormCard,
  StoreHint,
  StoreSection,
  STORE_BUTTON_CLASS,
  STORE_INPUT_CLASS,
} from "@/features/storeManagement/components/StoreFormLayout/StoreFormLayout"
import { BASIC_INFO_QUERY_KEYS } from "@/features/storeManagement/constants/queryKeys"
import { useGetBusinessInfo } from "@/features/storeManagement/hooks/useGetBusinessInfo"
import {
  basicInfoService,
  type BusinessInfoResponse,
} from "@/features/storeManagement/services/basicInfoService"
import {
  getBannerActionLabel,
  getBannerDate,
  getBannerTitle,
  getBannerTone,
} from "@/features/storeManagement/utils/changeRequestBanner"
import {
  changeRequestService,
  type ChangeRequestCreateResponse,
} from "@/features/storeManagement/services/changeRequestService"
import { cn } from "@/lib/utils"
import { useQueryClient } from "@tanstack/react-query"
import { Fragment, useEffect, useState } from "react"
import toast from "@/common/lib/toast"

/**
 * 등록 정보(글자 목록 · 조회 전용 · 시안 06 rev.19 1-A). 브랜드명은 12.15부터 계정 › 브랜드 프로필에서 바로 고친다(여기서 뺌).
 * 전부 `string | null`이라 렌더 시 「-」로 대체한다 — Extract는 이름이 응답 스키마와 어긋나면 컴파일 에러를 내려고 쓴다.
 */
type ReadonlyFieldKey = Extract<
  keyof BusinessInfoResponse,
  | "businessType"
  | "representativeName"
  | "companyName"
  | "businessRegistrationNumber"
  | "businessCondition"
  | "businessAddress"
  | "mailOrderRegNumber"
>

const READONLY_FIELDS: Array<{
  key: ReadonlyFieldKey
  label: string
}> = [
  { key: "businessType", label: "사업자 유형" },
  { key: "representativeName", label: "대표자명" },
  { key: "companyName", label: "사업자등록증 상호" },
  { key: "businessRegistrationNumber", label: "사업자등록번호" },
  { key: "businessCondition", label: "업태" },
  { key: "businessAddress", label: "사업장 주소" },
  { key: "mailOrderRegNumber", label: "통신판매업 신고번호" },
]

const TAX_EMAIL_FORMAT_ERROR =
  "이메일 형식이 올바르지 않아요. (예: example@domain.com)"

export default function BusinessInfoTab() {
  const { data, isLoading } = useGetBusinessInfo()
  const queryClient = useQueryClient()

  const [taxEmail, setTaxEmail] = useState("")
  /** 미등록 브랜드의 첫 생년월일 입력 — 등록된 값을 바꾸는 것은 변경 요청(V-4)이다 */
  const [birthdate, setBirthdate] = useState("")
  const [touched, setTouched] = useState<{
    taxEmail: boolean
    birthdate: boolean
  }>({
    taxEmail: false,
    birthdate: false,
  })
  const [isSaving, setIsSaving] = useState(false)
  const [isRequestModalOpen, setIsRequestModalOpen] = useState(false)
  const [submitted, setSubmitted] =
    useState<ChangeRequestCreateResponse | null>(null)
  const [isBannerActionLoading, setIsBannerActionLoading] = useState(false)

  // 서버는 null을 내려줄 수 있다(가입 심사 중·미입력 계정).
  // 상태에 담기 전 여기서 한 번만 ""로 정규화하고, 이후 로직은 문자열만 다룬다.
  useEffect(() => {
    if (data) {
      setTaxEmail(data.taxEmail ?? "")
      setBirthdate("")
    }
  }, [data])

  const taxEmailValidation = validateEmailFormat(taxEmail)
  const isTaxEmailValid =
    taxEmailValidation === true && taxEmail.trim().length > 0
  const taxEmailError =
    touched.taxEmail && !isTaxEmailValid
      ? taxEmail.trim().length === 0
        ? "세금계산서 이메일을 입력해 주세요."
        : TAX_EMAIL_FORMAT_ERROR
      : undefined

  /**
   * 대표자 생년월일(1220 V-1 · V-4) — 등록 정보에 값(yyyy.MM.dd)을 그대로 보이고, 바꾸는 것은 [변경 요청].
   * 직접 수정 칸은 미등록 브랜드에만 둔다(서버가 첫 입력만 받는다 · 등록된 값과 다르면 400).
   */
  const isBirthdateInputShown =
    data?.representativeBirthdateRegistered === false
  const isBirthdateRequired =
    isBirthdateInputShown &&
    isRepresentativeBirthdateRequired(data?.businessType)
  const birthdateValidation = validateBirthdate(birthdate)
  const isBirthdateValid =
    birthdateValidation === true && (!isBirthdateRequired || birthdate !== "")
  const birthdateError =
    touched.birthdate && !isBirthdateValid
      ? birthdate === ""
        ? BIRTHDATE_REQUIRED_ERROR
        : (birthdateValidation as string)
      : undefined

  // 비교 대상도 같은 방식으로 정규화해야 한다 — null과 ""를 다르게 보면
  // 값이 비어 있는 계정은 아무것도 안 건드려도 항상 dirty로 잡힌다.
  const isDirty = !!data && (taxEmail !== (data.taxEmail ?? "") || !!birthdate)
  const isValid = isTaxEmailValid && isBirthdateValid

  const invalidateBusiness = () =>
    queryClient.invalidateQueries({
      queryKey: [BASIC_INFO_QUERY_KEYS.BUSINESS],
    })

  const handleSave = async () => {
    setTouched({ taxEmail: true, birthdate: true })
    if (!data || !isDirty || !isValid || isSaving) {
      return
    }
    setIsSaving(true)
    try {
      await basicInfoService.updateBusinessInfo({
        // 사이트 링크는 계정 › 브랜드 프로필에서 고친다 — 보내지 않으면 서버가 그대로 둔다(5fe54620)
        taxEmail,
        ...(birthdate && { representativeBirthdate: birthdate }),
      })
      toast.success("저장했어요")
      setTouched({ taxEmail: false, birthdate: false })
      invalidateBusiness()
    } catch {
      // 실패 사유는 apiInstance 인터셉터가 토스트로 띄운다
    } finally {
      setIsSaving(false)
    }
  }

  const handleCancelRequest = async (requestId: number) => {
    setIsBannerActionLoading(true)
    try {
      await changeRequestService.cancel(requestId)
      invalidateBusiness()
    } catch {
      // 인터셉터가 토스트 처리
    } finally {
      setIsBannerActionLoading(false)
    }
  }

  const handleAcknowledge = async (requestId: number) => {
    setIsBannerActionLoading(true)
    try {
      await changeRequestService.acknowledge(requestId)
      invalidateBusiness()
    } catch {
      // 인터셉터가 토스트 처리
    } finally {
      setIsBannerActionLoading(false)
    }
  }

  if (isLoading || !data) {
    return (
      <StoreFormCard title="사업자 정보">
        <div className="p-5 text-[12px] text-sz-n-500">불러오는 중…</div>
      </StoreFormCard>
    )
  }

  const banner = data.changeRequest
  const isRequestPending = banner?.status === "PENDING"

  return (
    <>
      <StoreFormCard title="사업자 정보">
        {banner && (
          <RequestBanner
            tone={getBannerTone(banner.status)}
            title={getBannerTitle(banner.status, "사업자 정보")}
            body={
              <>
                {formatDateTimeShort(getBannerDate(banner))}{" "}
                {banner.status === "PENDING"
                  ? "요청"
                  : banner.status === "APPROVED"
                    ? "승인"
                    : "반려"}{" "}
                · {banner.changedFieldLabels.join(", ")}
                {banner.status === "PENDING" && " · 결과는 알림으로 알려드려요"}
                {banner.status === "APPROVED" && "가 아래 정보에 반영됐어요."}
              </>
            }
            rejectReason={
              banner.status === "REJECTED" ? banner.rejectReason : null
            }
            rejectReasonDetail={banner.rejectReasonDetail}
            actionLabel={getBannerActionLabel(banner.status)}
            isSubmitting={isBannerActionLoading}
            onAction={() =>
              isRequestPending
                ? handleCancelRequest(banner.requestId)
                : handleAcknowledge(banner.requestId)
            }
          />
        )}

        {/* 시안 1-A `.sec` 등록 정보 — 글자 목록(조회 전용 · V-5) */}
        <StoreSection>
          <h3 className="mb-4 text-[13px] font-semibold text-sz-n-900">
            등록 정보
            <span className="ml-2 text-[11px] font-normal text-sz-n-500">
              바꾸려면 [변경 요청]
            </span>
          </h3>
          <dl className="grid grid-cols-[150px_1fr] items-baseline gap-x-3 gap-y-2.5">
            {READONLY_FIELDS.map(({ key, label }) => (
              <Fragment key={key}>
                <dt className="text-[12px] text-sz-n-600">{label}</dt>
                <dd className="min-w-0 text-[13px] break-words text-sz-n-900">
                  {data[key] || "-"}
                </dd>
                {/* 대표자명 바로 아래(시안 B1 · V-1) — 값 그대로 yyyy.MM.dd */}
                {key === "representativeName" && (
                  <>
                    <dt className="text-[12px] text-sz-n-600">
                      대표자 생년월일
                    </dt>
                    <dd className="text-[13px] text-sz-n-900">
                      {data.representativeBirthdate ||
                        (data.representativeBirthdateRegistered
                          ? "-"
                          : "미등록 · 아래 직접 수정에서 입력해 주세요")}
                    </dd>
                  </>
                )}
              </Fragment>
            ))}
            <dt className="text-[12px] text-sz-n-600">심사 첨부 파일</dt>
            <dd className="flex min-w-0 flex-wrap gap-1">
              {data.reviewDocuments.length === 0
                ? "-"
                : data.reviewDocuments.map(doc => (
                    <StatusBadge
                      key={doc.documentType}
                      variant="neutral"
                      hideDot
                    >
                      {doc.label}
                      {doc.extension && `.${doc.extension}`}
                    </StatusBadge>
                  ))}
            </dd>
          </dl>
          <StoreHint className="mt-3.5">
            세금계산서 · 원천징수영수증에 이 정보가 그대로 들어가요
          </StoreHint>
        </StoreSection>

        <StoreSection title="직접 수정">
          <StoreField
            label="세금계산서 이메일"
            required
            error={taxEmailError}
            hint="SHOWROOMZ · 사업자 인플루언서의 세금계산서를 받는 주소"
          >
            <input
              type="email"
              value={taxEmail}
              onChange={e => setTaxEmail(e.target.value)}
              onBlur={() => setTouched(t => ({ ...t, taxEmail: true }))}
              placeholder="brand@example.com"
              className={cn(
                "w-full rounded-[6px] border bg-white text-[13px] text-sz-n-900 focus:border-sz-accent-500 focus:outline-none",
                STORE_INPUT_CLASS,
                taxEmailError ? "border-sz-danger-text" : "border-sz-n-300"
              )}
            />
          </StoreField>

          {/* 미등록 브랜드의 첫 입력만(V-1은 「따로 수정하는 칸 없음」 — 등록된 값은 [변경 요청]으로 바꾼다) */}
          {isBirthdateInputShown && (
            <StoreField
              label="대표자 생년월일"
              required={isBirthdateRequired}
              error={birthdateError}
              hint="8자리 숫자 · 정산 대금 지급을 위한 결제대행사 등록에 필요해요 · 개인사업자 · 법인사업자 모두 필수"
            >
              <input
                type="text"
                inputMode="numeric"
                autoComplete="off"
                maxLength={8}
                value={birthdate}
                onChange={e =>
                  setBirthdate(sanitizeBirthdateInput(e.target.value))
                }
                onBlur={() => setTouched(t => ({ ...t, birthdate: true }))}
                placeholder={BIRTHDATE_PLACEHOLDER}
                className={cn(
                  "w-full max-w-[240px] rounded-[6px] border bg-white text-[13px] tabular-nums text-sz-n-900 focus:border-sz-accent-500 focus:outline-none",
                  STORE_INPUT_CLASS,
                  birthdateError ? "border-sz-danger-text" : "border-sz-n-300"
                )}
              />
            </StoreField>
          )}
        </StoreSection>

        <StoreButtonRow>
          <Button
            type="button"
            variant="outline"
            size="sm"
            className={STORE_BUTTON_CLASS}
            disabled={isRequestPending}
            onClick={() => setIsRequestModalOpen(true)}
          >
            변경 요청
          </Button>
          <Button
            type="button"
            size="sm"
            className={STORE_BUTTON_CLASS}
            // 바꾼 것이 없어도 켜져 있다(1-A) — 눌러도 보내지 않는다. 오류가 있을 때만 꺼진다(1-B)
            disabled={!isValid}
            isLoading={isSaving}
            onClick={handleSave}
          >
            저장
          </Button>
        </StoreButtonRow>
      </StoreFormCard>

      <BusinessInfoRequestModal
        isOpen={isRequestModalOpen}
        businessType={data.businessType}
        onClose={() => setIsRequestModalOpen(false)}
        onSubmitted={response => {
          setIsRequestModalOpen(false)
          // 토스트 없이 접수 완료 창 M3(1220 토스트 시안 17 「띄우지 않는 곳」)
          setSubmitted(response)
          invalidateBusiness()
        }}
      />
      <SubmittedModal response={submitted} onClose={() => setSubmitted(null)} />
    </>
  )
}
