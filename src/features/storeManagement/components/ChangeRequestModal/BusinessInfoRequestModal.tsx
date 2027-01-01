import { Button } from "@/components/ui/button"
import {
  STORE_BUTTON_CLASS,
  STORE_INPUT_CLASS,
} from "@/features/storeManagement/components/StoreFormLayout/StoreFormLayout"
import {
  EvidenceUpload,
  type EvidenceFile,
} from "@/features/storeManagement/components/ChangeRequestModal/EvidenceUpload"
import {
  ModalFieldError,
  ModalLabel,
  ModalNotice,
  ModalShell,
} from "@/features/storeManagement/components/ChangeRequestModal/ModalShell"
import { withObjectParticle } from "@/common/utils/korean"
import {
  BIRTHDATE_PLACEHOLDER,
  sanitizeBirthdateInput,
  validateBirthdate,
} from "@/features/auth/utils/representativeBirthdate"
import { useChangeRequestFields } from "@/features/storeManagement/hooks/useChangeRequestFields"
import {
  changeRequestService,
  type ChangeRequestCreateResponse,
  type ChangeRequestField,
} from "@/features/storeManagement/services/changeRequestService"
import { cn } from "@/lib/utils"
import { useState } from "react"

const REASON_MAX = 500

/** 대표자명을 바꾸면 생년월일도 함께 보내야 한다(1220 V-4 · 없으면 서버 400) */
const NAME_FIELD: ChangeRequestField = "REPRESENTATIVE_NAME"
const BIRTHDATE_FIELD: ChangeRequestField = "REPRESENTATIVE_BIRTHDATE"
const MAIL_ORDER_FIELD: ChangeRequestField = "MAIL_ORDER_REG_NUMBER"

/** 사업자 유형(일반과세자 ↔ 간이과세자) — 시안 06 rev.22 1-C2. 바꿀 값이 정해져 있어 따로 그린다 */
const BUSINESS_TYPE_FIELD: ChangeRequestField = "BUSINESS_TYPE"
/** 바꿀 값은 하나뿐이라 자동으로 채운다. 법인사업자는 바꿀 수 없다(사업자등록번호가 새로 나온다) */
const NEXT_BUSINESS_TYPE: Record<string, string> = {
  일반과세자: "간이과세자",
  간이과세자: "일반과세자",
}

interface BusinessInfoRequestModalProps {
  isOpen: boolean
  /** 지금 사업자 유형 — 「법인사업자」 · 「일반과세자」 · 「간이과세자」 */
  businessType: string | null
  onClose: () => void
  onSubmitted: (response: ChangeRequestCreateResponse) => void
}

/**
 * M1 — 사업자 정보 변경 요청.
 *
 * 체크한 항목마다 "바꿀 값" 입력칸이 동적으로 생기고, 체크를 해제하면 입력값도
 * 함께 폐기한다(잔류 값이 요청 레코드에 실리지 않도록, §15 상태 관리 메모).
 *
 * 대표자명을 체크하면 대표자 생년월일도 함께 체크되고 풀 수 없다(V-4). 생년월일 칸은 지금 값으로
 * 미리 채운다 — 개명이면 생년월일은 그대로이고, 서버는 대표자명과 함께 온 같은 값을 받는다.
 * 생년월일만 따로 요청할 수도 있다.
 *
 * 간이 → 일반인데 통신판매업 신고번호를 낸 적이 없으면 신고번호도 함께 체크되고 풀 수 없으며 증빙이 2개다(1-C2).
 */
export function BusinessInfoRequestModal(props: BusinessInfoRequestModalProps) {
  const { isOpen, businessType, onClose, onSubmitted } = props

  const { data: allFields } = useChangeRequestFields("BUSINESS_INFO", isOpen)
  const fields = allFields?.filter(f => f.fieldKey !== BUSINESS_TYPE_FIELD)
  const [checked, setChecked] = useState<Set<ChangeRequestField>>(new Set())
  const [values, setValues] = useState<Record<string, string>>({})
  const [reason, setReason] = useState("")
  const [evidence, setEvidence] = useState<EvidenceFile | null>(null)
  const [isTypeChecked, setIsTypeChecked] = useState(false)
  const [mailOrderEvidence, setMailOrderEvidence] =
    useState<EvidenceFile | null>(null)
  const [interacted, setInteracted] = useState(false)
  const [isSubmitting, setIsSubmitting] = useState(false)

  const reset = () => {
    setChecked(new Set())
    setValues({})
    setReason("")
    setEvidence(null)
    setIsTypeChecked(false)
    setMailOrderEvidence(null)
    setInteracted(false)
  }

  const handleClose = () => {
    reset()
    onClose()
  }

  const nextBusinessType = businessType
    ? NEXT_BUSINESS_TYPE[businessType]
    : undefined
  const canChangeType =
    !!nextBusinessType &&
    !!allFields?.some(f => f.fieldKey === BUSINESS_TYPE_FIELD)
  const hasMailOrderNumber = !!fields?.find(
    f => f.fieldKey === MAIL_ORDER_FIELD
  )?.currentValue
  /** 간이 → 일반 · 신고번호를 낸 적 없음 — 신고번호와 신고증을 함께 받는다 */
  const needsMailOrder =
    isTypeChecked && nextBusinessType === "일반과세자" && !hasMailOrderNumber

  const toggleType = () => {
    const next = !isTypeChecked
    setIsTypeChecked(next)
    setMailOrderEvidence(null)
    if (
      next &&
      nextBusinessType === "일반과세자" &&
      !hasMailOrderNumber &&
      !checked.has(MAIL_ORDER_FIELD)
    ) {
      setChecked(new Set(checked).add(MAIL_ORDER_FIELD))
    }
  }

  const isLocked = (fieldKey: ChangeRequestField) =>
    (fieldKey === BIRTHDATE_FIELD && checked.has(NAME_FIELD)) ||
    (fieldKey === MAIL_ORDER_FIELD && needsMailOrder)

  const toggle = (fieldKey: ChangeRequestField) => {
    const removing = checked.has(fieldKey)
    // 함께 내야 하는 항목(대표자명 + 생년월일 · 일반과세자 + 신고번호)은 따로 풀 수 없다
    if (removing && isLocked(fieldKey)) {
      return
    }
    // 대표자명을 고르고 풀 때 생년월일도 같이(서버가 항목을 내릴 때만)
    const linked: Array<ChangeRequestField> =
      fieldKey === NAME_FIELD &&
      fields?.some(f => f.fieldKey === BIRTHDATE_FIELD)
        ? [fieldKey, BIRTHDATE_FIELD]
        : [fieldKey]
    const next = new Set(checked)
    if (removing) {
      linked.forEach(key => next.delete(key))
      // 체크를 풀면 입력해 둔 "바꿀 값"도 함께 버린다 —
      // 남겨두면 다시 체크했을 때 옛 값이 되살아나 요청 레코드에 실린다(§15-6)
      setValues(v => {
        const rest = { ...v }
        linked.forEach(key => delete rest[key])
        return rest
      })
    } else {
      linked.forEach(key => next.add(key))
      if (
        fieldKey === NAME_FIELD &&
        linked.includes(BIRTHDATE_FIELD) &&
        !checked.has(BIRTHDATE_FIELD)
      ) {
        const current = fields?.find(f => f.fieldKey === BIRTHDATE_FIELD)
        const prefill = sanitizeBirthdateInput(current?.currentValue ?? "")
        if (prefill) {
          setValues(v => ({ ...v, [BIRTHDATE_FIELD]: prefill }))
        }
      }
    }
    setChecked(next)
  }

  /** 생년월일 칸만 형식 검사(V-3 — 온보딩과 같은 문구). 다른 칸은 빈 값만 본다 */
  const fieldFormatError = (fieldKey: ChangeRequestField) =>
    fieldKey === BIRTHDATE_FIELD
      ? validateBirthdate(values[fieldKey] ?? "")
      : true

  const checkedList = fields?.filter(f => checked.has(f.fieldKey)) ?? []
  // 체크는 했지만 아직 입력하지 않은 항목 — values에 키 자체가 없을 수 있다
  const hasEmptyValue = checkedList.some(
    f => !(values[f.fieldKey] ?? "").trim()
  )
  const hasFormatError = checkedList.some(
    f => fieldFormatError(f.fieldKey) !== true
  )
  const hasSelection = checkedList.length > 0 || isTypeChecked
  const canSubmit =
    hasSelection &&
    !hasEmptyValue &&
    !hasFormatError &&
    reason.trim().length > 0 &&
    !!evidence &&
    (!needsMailOrder || !!mailOrderEvidence)

  const handleSubmit = async () => {
    setInteracted(true)
    if (!canSubmit || !evidence || isSubmitting) {
      return
    }
    setIsSubmitting(true)
    try {
      const response = await changeRequestService.create({
        type: "BUSINESS_INFO",
        items: [
          ...(isTypeChecked && nextBusinessType
            ? [
                {
                  fieldKey: BUSINESS_TYPE_FIELD,
                  requestedValue: nextBusinessType,
                },
              ]
            : []),
          ...checkedList.map(f => ({
            fieldKey: f.fieldKey,
            requestedValue: values[f.fieldKey],
          })),
        ],
        reason,
        evidenceFileUrl: evidence.url,
        evidenceFileName: evidence.name,
        evidenceFileSize: evidence.size,
        ...(needsMailOrder &&
          mailOrderEvidence && {
            mailOrderFileUrl: mailOrderEvidence.url,
            mailOrderFileName: mailOrderEvidence.name,
            mailOrderFileSize: mailOrderEvidence.size,
          }),
      })
      reset()
      onSubmitted(response)
    } catch {
      // 실패 사유는 apiInstance 인터셉터가 토스트로 띄운다
    } finally {
      setIsSubmitting(false)
    }
  }

  return (
    <ModalShell
      isOpen={isOpen}
      title="사업자 정보 변경 요청"
      width={560}
      onClose={handleClose}
      footer={
        <>
          <Button
            type="button"
            variant="outline"
            size="sm"
            className={STORE_BUTTON_CLASS}
            onClick={handleClose}
          >
            닫기
          </Button>
          <Button
            type="button"
            size="sm"
            className={STORE_BUTTON_CLASS}
            disabled={interacted && !canSubmit}
            onClick={handleSubmit}
            isLoading={isSubmitting}
          >
            변경 요청
          </Button>
        </>
      }
    >
      <ModalNotice>
        <b className="text-sz-n-900">바꿀 값</b>과{" "}
        <b className="text-sz-n-900">증빙 서류</b>를 남기면 운영팀이 확인 후
        반영해요.
      </ModalNotice>

      <div className="mb-4">
        <ModalLabel required>변경 항목</ModalLabel>
        <div
          className={cn(
            "grid grid-cols-2 gap-x-3 gap-y-2 rounded-[6px] border p-3.5",
            interacted && !hasSelection
              ? "border-sz-danger-text"
              : "border-sz-n-300"
          )}
        >
          {fields?.map(f => (
            <CheckItem
              key={f.fieldKey}
              label={f.label}
              checked={checked.has(f.fieldKey)}
              disabled={isLocked(f.fieldKey)}
              onChange={() => toggle(f.fieldKey)}
            />
          ))}
          <CheckItem
            label="사업자 유형"
            checked={isTypeChecked}
            disabled={!canChangeType}
            onChange={toggleType}
          />
        </div>
        {interacted && !hasSelection && (
          <ModalFieldError>변경할 항목을 선택해 주세요.</ModalFieldError>
        )}
        <p className="mt-1.5 text-[11px] leading-[1.55] text-sz-n-500">
          {needsMailOrder
            ? "일반과세자로 바꾸면 통신판매업 신고번호도 함께 내야 해요. "
            : businessType === "법인사업자"
              ? "법인사업자는 사업자 유형을 바꿀 수 없어요. "
              : ""}
          사업자등록번호가 바뀌었다면 새로 입점을 신청해 주세요.
        </p>
      </div>

      {hasSelection && (
        <div className="mb-4">
          <ModalLabel required>변경할 값</ModalLabel>
          <div className="rounded-[6px] border border-sz-n-300 bg-sz-n-50 p-3.5">
            {isTypeChecked && (
              <div>
                <div className="mb-0.5 text-[12px] font-semibold text-sz-n-900">
                  사업자 유형
                </div>
                <div className="mb-1.5 text-[11px] text-sz-n-500">
                  현재 · {businessType}
                </div>
                <input
                  disabled
                  aria-label="바꿀 사업자 유형"
                  value={nextBusinessType ?? ""}
                  className={cn(
                    "w-full rounded-[6px] border border-sz-n-300 bg-sz-n-100 text-[13px] text-sz-n-700",
                    STORE_INPUT_CLASS
                  )}
                />
              </div>
            )}
            {checkedList.map((f, index) => {
              const isEmpty = !(values[f.fieldKey] ?? "").trim()
              const isBirthdate = f.fieldKey === BIRTHDATE_FIELD
              const formatError = fieldFormatError(f.fieldKey)
              const hasError = interacted && (isEmpty || formatError !== true)

              return (
                <div
                  key={f.fieldKey}
                  className={cn((index > 0 || isTypeChecked) && "mt-3.5")}
                >
                  <div className="mb-0.5 text-[12px] font-semibold text-sz-n-900">
                    {f.label}
                  </div>
                  <div className="mb-1.5 text-[11px] text-sz-n-500">
                    {/* 아직 값이 없는 항목은 서버가 null을 내려준다 */}
                    현재 · {f.currentValue || "없음"}
                  </div>
                  <input
                    type="text"
                    inputMode={isBirthdate ? "numeric" : undefined}
                    autoComplete={isBirthdate ? "off" : undefined}
                    maxLength={isBirthdate ? 8 : undefined}
                    value={values[f.fieldKey] ?? ""}
                    onChange={e => {
                      const value = isBirthdate
                        ? sanitizeBirthdateInput(e.target.value)
                        : e.target.value
                      setValues(v => ({ ...v, [f.fieldKey]: value }))
                    }}
                    placeholder={
                      isBirthdate
                        ? BIRTHDATE_PLACEHOLDER
                        : "바꿀 값을 입력해 주세요"
                    }
                    className={cn(
                      "w-full rounded-[6px] border bg-white text-[13px] text-sz-n-900 focus:border-sz-accent-500 focus:outline-none",
                      isBirthdate && "tabular-nums",
                      STORE_INPUT_CLASS,
                      hasError ? "border-sz-danger-text" : "border-sz-n-300"
                    )}
                  />
                  {interacted && isEmpty && (
                    // 항목 라벨은 서버가 내려주므로 문구를 통째로 하드코딩할 수 없다
                    <ModalFieldError>
                      {withObjectParticle(f.label)} 입력해 주세요.
                    </ModalFieldError>
                  )}
                  {interacted && !isEmpty && formatError !== true && (
                    <ModalFieldError>{formatError}</ModalFieldError>
                  )}
                  {isBirthdate && checked.has(NAME_FIELD) && (
                    <p className="mt-1 text-[11px] text-sz-n-500">
                      대표자명을 바꿀 때는 생년월일도 함께 보내요 · 그대로면
                      지금 값을 두면 돼요
                    </p>
                  )}
                </div>
              )
            })}
          </div>
          <p className="mt-1.5 text-[11px] leading-[1.55] text-sz-n-500">
            증빙 서류에 적힌 것과 <b className="text-sz-n-900">똑같이</b> 입력해
            주세요.
          </p>
        </div>
      )}

      <div className="mb-4">
        <ModalLabel required>변경 사유</ModalLabel>
        <textarea
          value={reason}
          maxLength={REASON_MAX}
          onChange={e => setReason(e.target.value)}
          placeholder="변경이 필요한 사유를 입력해 주세요. (최대 500자)"
          rows={3}
          className={cn(
            "w-full resize-y rounded-[6px] border px-2.5 py-1.5 text-[13px] leading-[1.6] text-sz-n-900 focus:border-sz-accent-500 focus:outline-none",
            interacted && !reason.trim()
              ? "border-sz-danger-text"
              : "border-sz-n-300"
          )}
        />
        {interacted && !reason.trim() && (
          <ModalFieldError>변경 사유를 입력해 주세요.</ModalFieldError>
        )}
      </div>

      <div>
        <ModalLabel required>변경 증빙 파일</ModalLabel>
        <EvidenceUpload
          label={needsMailOrder ? "사업자등록증" : "변경 증빙 파일"}
          value={evidence}
          onChange={setEvidence}
          error={
            interacted && !evidence
              ? `${needsMailOrder ? "사업자등록증을" : "변경 증빙 파일을"} 첨부해 주세요.`
              : undefined
          }
        />
        {needsMailOrder && (
          <div className="mt-2">
            <EvidenceUpload
              label="통신판매업 신고증"
              value={mailOrderEvidence}
              onChange={setMailOrderEvidence}
              error={
                interacted && !mailOrderEvidence
                  ? "통신판매업 신고증을 첨부해 주세요."
                  : undefined
              }
            />
          </div>
        )}
        <p className="mt-1.5 text-[11px] leading-[1.55] text-sz-n-500">
          {needsMailOrder
            ? "바뀐 유형이 적힌 사업자등록증과 통신판매업 신고증을 올려 주세요."
            : isTypeChecked
              ? "바뀐 유형이 적힌 사업자등록증을 올려 주세요."
              : "변경 사실을 확인할 수 있는 서류(사업자등록증 등)."}
        </p>
      </div>
    </ModalShell>
  )
}

/** 시안 `.chk` — 변경 항목 한 칸(잠긴 칸은 `.chk.off`) */
function CheckItem(props: {
  label: string
  checked: boolean
  disabled: boolean
  onChange: () => void
}) {
  const { label, checked, disabled, onChange } = props
  return (
    <label
      className={cn(
        "flex items-center gap-[7px] text-[12px]",
        disabled
          ? "cursor-not-allowed text-sz-n-400"
          : "cursor-pointer text-sz-n-700"
      )}
    >
      <input
        type="checkbox"
        checked={checked}
        disabled={disabled}
        onChange={onChange}
        className="h-[15px] w-[15px] accent-sz-accent-500"
      />
      {label}
    </label>
  )
}
