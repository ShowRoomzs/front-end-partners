import { Button } from "@/components/ui/button"
import { AddressField } from "@/features/auth/components/AddressField"
import { loadDaumPostcode } from "@/features/auth/utils/loadDaumPostcode"
import {
  validateCsNumber,
  validateMobilePhone,
  validateRecipientContact,
  validateRecipientName,
} from "@/features/auth/utils/validationHelpers"
import {
  StoreButtonRow,
  StoreField,
  StoreFormCard,
  StoreSection,
  STORE_BUTTON_CLASS,
  STORE_INPUT_CLASS,
} from "@/features/storeManagement/components/StoreFormLayout/StoreFormLayout"
import { BASIC_INFO_QUERY_KEYS } from "@/features/storeManagement/constants/queryKeys"
import { useGetManagerInfo } from "@/features/storeManagement/hooks/useGetManagerInfo"
import {
  basicInfoService,
  type ManagerInfoResponse,
} from "@/features/storeManagement/services/basicInfoService"
import { cn } from "@/lib/utils"
import { useQueryClient } from "@tanstack/react-query"
import { useEffect, useState } from "react"
import toast from "@/common/lib/toast"

interface FormState {
  managerName: string
  managerContact: string
  csNumber: string
  recipientName: string
  recipientContact: string
  address: string
  detailAddress: string
}

const EMPTY_FORM: FormState = {
  managerName: "",
  managerContact: "",
  csNumber: "",
  recipientName: "",
  recipientContact: "",
  address: "",
  detailAddress: "",
}

const toForm = (data: ManagerInfoResponse): FormState => ({
  managerName: data.managerName ?? "",
  managerContact: data.managerContact ?? "",
  csNumber: data.csNumber ?? "",
  recipientName: data.returnAddress.recipientName ?? "",
  recipientContact: data.returnAddress.recipientContact ?? "",
  address: data.returnAddress.address ?? "",
  detailAddress: data.returnAddress.detailAddress ?? "",
})

/**
 * 담당자·CS 탭 — 이 탭은 변경요청 대상이 아니다(§15-1 분류 ①: 직접 수정).
 * 반품 수취 주소 4필드는 온보딩(ui-partner-03)과 같은 컴포넌트를 재사용하되,
 * 상세주소는 **주소 검색 여부와 무관하게 항상 입력 가능**하다 — 온보딩의
 * "검색 완료 전 비활성" 규칙은 rev.2~3에서 폐기됐다(§15-4). 그 disabled 로직만은
 * 그대로 옮기지 않는다.
 */
export default function ManagerCsTab() {
  const { data, isLoading } = useGetManagerInfo()
  const queryClient = useQueryClient()

  const [form, setForm] = useState<FormState>(EMPTY_FORM)
  const [touched, setTouched] = useState<
    Partial<Record<keyof FormState, boolean>>
  >({})
  const [isSaving, setIsSaving] = useState(false)

  // 담당자 연락처와 반품 수취 주소 4필드는 승인 후 온보딩에서 채워지는 값이라
  // 그 전 계정은 null이 내려온다. 폼 상태에 담기 전 여기서 한 번만 ""로 정규화하면
  // 아래 검증·렌더는 전부 문자열만 다루면 된다(사용처마다 감싸지 않는다).
  useEffect(() => {
    if (data) setForm(toForm(data))
  }, [data])

  const set = (key: keyof FormState, value: string) =>
    setForm(prev => ({ ...prev, [key]: value }))
  const touch = (key: keyof FormState) =>
    setTouched(prev => ({ ...prev, [key]: true }))

  const errors: Partial<Record<keyof FormState, string>> = {
    managerName: form.managerName.trim()
      ? undefined
      : "판매 담당자 이름을 입력해 주세요.",
    managerContact:
      (validateMobilePhone(form.managerContact) !== true &&
        (validateMobilePhone(form.managerContact) as string)) ||
      (!form.managerContact.trim()
        ? "판매 담당자 연락처를 입력해 주세요."
        : undefined),
    csNumber:
      (validateCsNumber(form.csNumber) !== true &&
        (validateCsNumber(form.csNumber) as string)) ||
      (!form.csNumber.trim()
        ? "고객센터 전화번호를 입력해 주세요."
        : undefined),
    recipientName:
      (validateRecipientName(form.recipientName) !== true &&
        (validateRecipientName(form.recipientName) as string)) ||
      (!form.recipientName.trim()
        ? "받는 사람 이름을 입력해 주세요."
        : undefined),
    recipientContact:
      (validateRecipientContact(form.recipientContact) !== true &&
        (validateRecipientContact(form.recipientContact) as string)) ||
      (!form.recipientContact.trim()
        ? "받는 사람 연락처를 입력해 주세요."
        : undefined),
    address: form.address.trim() ? undefined : "주소를 검색해 입력해 주세요.",
    detailAddress: form.detailAddress.trim()
      ? undefined
      : "상세 주소를 입력해 주세요.",
  }
  const isValid = Object.values(errors).every(e => !e)

  const handleAddressSearch = async () => {
    try {
      await loadDaumPostcode()
    } catch {
      return
    }
    if (!window.daum?.Postcode) return
    new window.daum.Postcode({
      oncomplete: d => {
        const addr = d.userSelectedType === "J" ? d.jibunAddress : d.roadAddress
        set("address", addr)
        touch("address")
      },
    }).open()
  }

  const handleSave = async () => {
    setTouched({
      managerName: true,
      managerContact: true,
      csNumber: true,
      recipientName: true,
      recipientContact: true,
      address: true,
      detailAddress: true,
    })
    if (!isValid || isSaving) {
      return
    }
    setIsSaving(true)
    try {
      await basicInfoService.updateManagerInfo(form)
      toast.success("저장했어요")
      queryClient.invalidateQueries({
        queryKey: [BASIC_INFO_QUERY_KEYS.MANAGER],
      })
    } catch {
      // 인터셉터가 토스트 처리
    } finally {
      setIsSaving(false)
    }
  }

  if (isLoading || !data) {
    return (
      <StoreFormCard title="담당자·CS 정보">
        <div className="p-5 text-[12px] text-sz-n-500">불러오는 중…</div>
      </StoreFormCard>
    )
  }

  const inputClass = (key: keyof FormState) =>
    cn(
      "w-full rounded-[6px] border bg-white text-[13px] text-sz-n-900 focus:border-sz-accent-500 focus:outline-none",
      STORE_INPUT_CLASS,
      touched[key] && errors[key] ? "border-sz-danger-text" : "border-sz-n-300"
    )

  return (
    <StoreFormCard title="담당자·CS 정보">
      <StoreSection>
        <StoreField
          label="판매 담당자 이름"
          required
          error={touched.managerName ? errors.managerName : undefined}
        >
          <input
            type="text"
            value={form.managerName}
            onChange={e => set("managerName", e.target.value)}
            onBlur={() => touch("managerName")}
            placeholder="담당자 이름"
            className={inputClass("managerName")}
          />
        </StoreField>
        <StoreField
          label="판매 담당자 연락처"
          required
          error={touched.managerContact ? errors.managerContact : undefined}
        >
          <input
            type="tel"
            value={form.managerContact}
            onChange={e =>
              set("managerContact", e.target.value.replace(/[^0-9-]/g, ""))
            }
            onBlur={() => touch("managerContact")}
            placeholder="010-0000-0000"
            className={cn("max-w-[240px]", inputClass("managerContact"))}
          />
        </StoreField>
        <StoreField
          label="고객센터 전화번호"
          required
          error={touched.csNumber ? errors.csNumber : undefined}
          hint={
            touched.csNumber && errors.csNumber
              ? undefined
              : "소비자 앱 상품 상세에 보여요."
          }
        >
          <input
            type="tel"
            value={form.csNumber}
            onChange={e =>
              set("csNumber", e.target.value.replace(/[^0-9-]/g, ""))
            }
            onBlur={() => touch("csNumber")}
            placeholder="'-' 포함 8~12자리 숫자"
            className={cn("max-w-[240px]", inputClass("csNumber"))}
          />
        </StoreField>
      </StoreSection>

      <StoreSection title="반품 수취 주소">
        <StoreField
          label="받는 사람 이름"
          required
          error={touched.recipientName ? errors.recipientName : undefined}
        >
          <input
            type="text"
            value={form.recipientName}
            onChange={e => set("recipientName", e.target.value)}
            onBlur={() => touch("recipientName")}
            placeholder="담당자 이름"
            className={inputClass("recipientName")}
          />
        </StoreField>
        <StoreField
          label="받는 사람 연락처"
          required
          error={touched.recipientContact ? errors.recipientContact : undefined}
        >
          <input
            type="tel"
            value={form.recipientContact}
            onChange={e =>
              set("recipientContact", e.target.value.replace(/[^0-9-]/g, ""))
            }
            onBlur={() => touch("recipientContact")}
            placeholder="'-' 포함 10~11자리 숫자"
            className={cn("max-w-[240px]", inputClass("recipientContact"))}
          />
        </StoreField>
        <StoreField
          label="주소"
          required
          error={touched.address ? errors.address : undefined}
          hint={
            touched.address && errors.address
              ? undefined
              : "입력창을 누르면 주소 검색이 열려요"
          }
        >
          <AddressField
            value={form.address}
            onChange={v => set("address", v)}
            onBlur={() => touch("address")}
            hasError={!!(touched.address && errors.address)}
            placeholder="주소를 검색해 주세요"
            onSearchClick={handleAddressSearch}
            readOnly
            compact
          />
        </StoreField>
        <StoreField
          label="상세 주소"
          required
          error={touched.detailAddress ? errors.detailAddress : undefined}
        >
          <input
            type="text"
            value={form.detailAddress}
            onChange={e => set("detailAddress", e.target.value)}
            onBlur={() => touch("detailAddress")}
            placeholder="상세 주소 입력"
            className={inputClass("detailAddress")}
          />
        </StoreField>
      </StoreSection>

      <StoreButtonRow>
        {/* 시안 3-A — 고치던 값을 버리고 저장된 값으로 되돌린다 */}
        <Button
          type="button"
          variant="outline"
          size="sm"
          className={STORE_BUTTON_CLASS}
          disabled={isSaving}
          onClick={() => {
            setForm(toForm(data))
            setTouched({})
          }}
        >
          취소
        </Button>
        {/* 시안 3-B — 오류가 남아 있으면 [저장]은 비활성. 다른 탭(1-B·4-A)과 같은 규칙 */}
        <Button
          type="button"
          size="sm"
          className={STORE_BUTTON_CLASS}
          disabled={!isValid}
          isLoading={isSaving}
          onClick={handleSave}
        >
          저장
        </Button>
      </StoreButtonRow>
    </StoreFormCard>
  )
}
