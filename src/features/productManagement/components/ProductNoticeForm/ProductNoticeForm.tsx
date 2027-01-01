import FormController from "@/common/components/Form/FormController"
import { Input } from "@/components/ui/input"
import { withObjectParticle } from "@/common/utils/korean"
import { ProductField } from "@/features/productManagement/components/ProductFormLayout/ProductFormLayout"
import { PRODUCT_INPUT_CLASS } from "@/features/productManagement/constants/params"
import {
  RETURN_RESTRICTION_LABEL,
  returnRestrictionNotice,
} from "@/features/productManagement/constants/noticeForms"
import { useNoticeForms } from "@/features/productManagement/hooks/useNoticeForms"
import { useSellerCategory } from "@/features/productManagement/hooks/useSellerCategory"
import type { ProductFormData } from "@/features/productManagement/pages/RegisterProductPage"
import type { ProductNoticeType } from "@/features/productManagement/services/productService"
import {
  currentNoticeFields,
  noticeFormLabel,
  type CategoryNoticeInfo,
} from "@/features/productManagement/utils/noticeForm"
import { cn } from "@/lib/utils"
import { Check } from "lucide-react"
import { useWatch, type Control } from "react-hook-form"

const TEXTAREA_CLASS =
  "min-h-[100px] w-full resize-y rounded-[6px] border border-sz-n-300 bg-white px-3 py-2 text-[13px] leading-relaxed text-sz-n-900 outline-none placeholder:text-sz-n-400 focus:border-sz-accent-500 focus:ring-[3px] focus:ring-sz-accent-50 disabled:bg-sz-n-100 disabled:text-sz-n-500"

const DEFAULT_PLACEHOLDER = "직접 적어 주세요"

interface ProductNoticeFormProps {
  control: Control<ProductFormData>
  /** 진열 + 공구 진행중 잠금 — 칸 · 반품 제한 체크 모두 잠김 */
  disabled?: boolean
  /** 공구에 연결된 동안 고시 양식 잠금([고시 양식 안내] 꺼짐) */
  formLocked?: boolean
  /** 고른 소분류의 경로 · 기본 양식 — 소분류 전이면 null */
  category: CategoryNoticeInfo | null
  /**
   * 소분류 없이도 칸을 그린다 — 옛 카테고리인데 공구에 연결돼 카테고리를 못 바꾸는 상품.
   * 저장된 양식의 칸을 그대로 쓴다(서버도 카테고리 · 양식을 그대로 두고 칸만 검사한다).
   */
  keepCurrentForm?: boolean
  onOpenGuide: () => void
}

/**
 * 「상품 정보 제공 고시」 카드 본문(시안 04 rev.33 ~ 36 B1 ~ B1e).
 *
 * - 소분류에 따라 칸 이름 · 개수가 바뀐다(양식 22종) · 칸은 전부 글 입력 · 「상품상세 참조」는 직접 적는다.
 * - 고시 머리 = 「○○ 양식 · 소분류 「…」에 맞춰 골랐어요 · [고시 양식 안내]」(직접 바꿨으면 인디고 바탕).
 * - 맨 아래 반품 제한 체크(Y-2 · Y-3) — 화장품 양식은 처음부터 켜짐 · 켜면 상품 상세에 붙는 문구가 보인다.
 *
 * 양식 · 칸은 서버(`notice-forms` · 소분류 `notice`)에서 받는다 — FE에 칸을 박지 않는다.
 */
export default function ProductNoticeForm(props: ProductNoticeFormProps) {
  const {
    control,
    disabled = false,
    formLocked = false,
    category,
    keepCurrentForm = false,
    onOpenGuide,
  } = props
  const form = useWatch({ control, name: "noticeForm" })
  const formChanged = useWatch({ control, name: "noticeFormChanged" })
  const detail = useWatch({ control, name: "category.detail" })
  const { data: forms, isError } = useNoticeForms()
  const { categoryMap } = useSellerCategory()

  // 소분류를 고르기 전엔 칸 대신 빈 안내(B1)
  if (!category && !keepCurrentForm) {
    return (
      <div className="py-6 text-center text-[12px] leading-[1.7] text-sz-n-500">
        <b className="mb-0.5 block text-[13px] font-semibold text-sz-n-700">
          소분류를 고르면 맞는 고시 칸이 나와요
        </b>
        화장품 · 의류 · 가공식품처럼 품목마다 적어야 하는 칸이 달라요
      </div>
    )
  }

  if (!forms) {
    return (
      <div className="py-6 text-center text-[12px] text-sz-n-500">
        {isError
          ? "고시 양식을 불러오지 못했어요 · 새로고침해 주세요"
          : "고시 양식을 불러오는 중이에요"}
      </div>
    )
  }

  const fields = currentNoticeFields(forms, categoryMap, {
    noticeForm: form,
    category: { detail },
  })
  const formLabel = noticeFormLabel(forms, form)
  const fieldsKey = `${form}-${category?.notice.extraRule ?? ""}`

  return (
    <>
      <div className="pb-2">
        {category && (
          <NoticeFormHeader
            formLabel={formLabel}
            defaultLabel={category.notice.label}
            formChanged={formChanged}
            category={category}
            locked={formLocked}
            onOpenGuide={onOpenGuide}
          />
        )}
        <p className="text-[12px] text-sz-n-600">
          모든 칸은 직접 적어요. 상품 상세에 이미 적어 둔 내용은 「상품상세
          참조」라고 적어도 돼요.
        </p>
      </div>

      {fields.map(field => (
        <FormController
          key={`${fieldsKey}-${field.key}`}
          name={`productNotice.${field.key}`}
          control={control}
          rules={{
            // 양식이 바뀌면 칸 목록도 바뀌므로 필수 여부는 검사하는 순간의 양식으로 본다
            // (칸이 사라져도 등록된 검사는 남는다 — 지금 칸 목록에 없으면 통과)
            validate: (value, formValues) => {
              const current = currentNoticeFields(
                forms,
                categoryMap,
                formValues
              )
              const target = current.find(item => item.key === field.key)
              if (!target?.required) return true
              return (
                (typeof value === "string" && value.trim() !== "") ||
                `${withObjectParticle(target.label)} 입력해 주세요.`
              )
            },
          }}
          render={({ field: controllerField, fieldState }) => {
            const value = (controllerField.value as string | undefined) ?? ""
            const placeholder = field.placeholder ?? DEFAULT_PLACEHOLDER
            return (
              <ProductField
                notice
                required={field.required}
                label={field.label}
                error={fieldState.error?.message}
              >
                {field.multiline ? (
                  <textarea
                    value={value}
                    placeholder={placeholder}
                    disabled={disabled}
                    rows={3}
                    onChange={event =>
                      controllerField.onChange(event.target.value)
                    }
                    onBlur={controllerField.onBlur}
                    className={TEXTAREA_CLASS}
                  />
                ) : (
                  <Input
                    className={PRODUCT_INPUT_CLASS}
                    value={value}
                    placeholder={placeholder}
                    disabled={disabled}
                    onChange={controllerField.onChange}
                    onBlur={controllerField.onBlur}
                  />
                )}
              </ProductField>
            )
          }}
        />
      ))}

      <FormController
        name="returnRestricted"
        control={control}
        render={({ field: controllerField }) => (
          <ReturnRestrictionCheck
            form={form}
            checked={!!controllerField.value}
            disabled={disabled}
            onChange={controllerField.onChange}
          />
        )}
      />
    </>
  )
}

/** 시안 `.pn-nf` — 지금 양식 · 이유 + [고시 양식 안내] */
function NoticeFormHeader(props: {
  formLabel: string
  defaultLabel: string
  formChanged: boolean
  category: CategoryNoticeInfo
  locked: boolean
  onOpenGuide: () => void
}) {
  const {
    formLabel,
    defaultLabel,
    formChanged,
    category,
    locked,
    onOpenGuide,
  } = props
  // 서버가 「품목에 따라 바뀔 수 있는 양식」을 준 소분류
  const mayChange = !!category.notice.alternativeType

  return (
    <div
      className={cn(
        "mb-3 flex items-center justify-between gap-3 rounded-[6px] border px-3 py-2.5 text-[12px] text-sz-n-700",
        formChanged
          ? "border-sz-accent-100 bg-sz-accent-50"
          : "border-sz-n-200 bg-sz-n-50"
      )}
    >
      <span>
        {formChanged ? (
          <>
            <b className="font-semibold text-sz-n-900">
              {formLabel} 양식을 직접 골랐어요
            </b>{" "}
            · 기본은 {defaultLabel}
          </>
        ) : (
          <>
            <b className="font-semibold text-sz-n-900">{formLabel} 양식</b> ·
            소분류 「{category.detailName}」에 맞춰 골랐어요
          </>
        )}
      </span>
      <span className="flex shrink-0 items-center gap-2.5">
        {mayChange && !formChanged && (
          <span className="text-[11px] font-medium text-sz-warning-text">
            이 품목은 양식이 바뀔 수 있어요
          </span>
        )}
        <button
          type="button"
          disabled={locked}
          title={
            locked
              ? "공구에 연결된 상품이라 고시 양식을 바꿀 수 없어요"
              : undefined
          }
          onClick={onOpenGuide}
          className="text-[12px] font-medium text-sz-accent-600 disabled:cursor-not-allowed disabled:text-sz-n-400"
        >
          고시 양식 안내
        </button>
      </span>
    </div>
  )
}

/** 시안 `.nt-rf` — 고시 칸이 아니라 반품 제한 표시(Y-2). 진열 + 공구 진행중엔 다른 칸처럼 잠긴다 */
function ReturnRestrictionCheck(props: {
  form: ProductNoticeType | null
  checked: boolean
  disabled: boolean
  onChange: (checked: boolean) => void
}) {
  const { form, checked, disabled, onChange } = props
  return (
    <div className="!mt-4 border-t border-sz-n-200 pt-3.5">
      <button
        type="button"
        role="checkbox"
        aria-checked={checked}
        disabled={disabled}
        onClick={() => onChange(!checked)}
        className="flex items-center gap-2 text-[13px] font-medium text-sz-n-900 disabled:cursor-not-allowed disabled:text-sz-n-500"
      >
        <span
          className={cn(
            "flex size-3.5 shrink-0 items-center justify-center rounded-[3px] border-[1.5px]",
            checked
              ? disabled
                ? "border-sz-n-300 bg-sz-n-300"
                : "border-sz-accent-500 bg-sz-accent-500"
              : "border-sz-n-400 bg-white"
          )}
        >
          {checked && (
            <Check className="size-[9px] text-white" strokeWidth={4} />
          )}
        </span>
        {RETURN_RESTRICTION_LABEL}
      </button>
      {checked && (
        <p className="ml-[22px] mt-1.5 text-[11px] leading-[1.55] text-sz-n-500">
          상품 상세에 붙는 문구: 「{returnRestrictionNotice(form)}」
        </p>
      )}
    </div>
  )
}
