import FormCategorySelector, {
  type CategoryValue,
} from "@/common/components/Form/FormCategorySelector"
import FormController from "@/common/components/Form/FormController"
import { CategoryChangeModal } from "@/features/productManagement/components/NoticeFormModals/NoticeFormModals"
import { ProductField } from "@/features/productManagement/components/ProductFormLayout/ProductFormLayout"
import { returnRestrictedByDefault } from "@/features/productManagement/constants/noticeForms"
import { PRODUCT_VALIDATION_RULES } from "@/features/productManagement/constants/validationRules"
import { useNoticeForms } from "@/features/productManagement/hooks/useNoticeForms"
import { useSellerCategory } from "@/features/productManagement/hooks/useSellerCategory"
import type { ProductFormData } from "@/features/productManagement/pages/RegisterProductPage"
import type { ProductNoticeFormField } from "@/features/productManagement/services/productService"
import {
  carryNoticeValues,
  categoryNoticeInfo,
  currentNoticeFields,
  hasAnyNoticeValue,
  noticeFieldsOf,
  noticeFormLabel,
  type CategoryNoticeInfo,
} from "@/features/productManagement/utils/noticeForm"
import { useEffect, useRef, useState, type RefObject } from "react"
import {
  useWatch,
  type Control,
  type UseFormGetValues,
  type UseFormSetValue,
} from "react-hook-form"

interface CategoryFormProps {
  control: Control<ProductFormData>
  setValue: UseFormSetValue<ProductFormData>
  getValues: UseFormGetValues<ProductFormData>
  /** 진열 + 공구 진행중 잠금 */
  disabled?: boolean
  /** 공구에 연결된 동안 카테고리 · 고시 양식 잠금(진열 여부와 관계없음 · 12.15 P5) */
  groupBuyLocked?: boolean
  /** 옛 카테고리 상품(서버 categoryLegacy)의 원래 경로 — 새 소분류를 다시 고르게 안내한다 */
  legacyPath?: Array<string> | null
}

interface PendingChange {
  next: CategoryValue
  nextInfo: CategoryNoticeInfo
  fromName: string
  fromForm: string
  fromFields: Array<ProductNoticeFormField>
  toFields: Array<ProductNoticeFormField>
}

/**
 * 대 → 중 → 소 3단 셀렉트(04 rev.33 ①) — 상위를 골라야 하위가 열리고, 소분류 categoryId로 저장된다.
 * 목록은 서버 `GET /seller/category`(새 목록만 · 소분류에 고시 양식). 셀렉트 아래 경로 한 줄 + 「○○ 고시 양식」.
 * 소분류를 바꿔 고시 양식이 달라지면 C3 확인(같은 양식이면 바로 바뀜).
 * 공구에 연결된 동안은 잠기고 안내 상자(`.pn-lock`)가 붙는다. 옛 카테고리 상품은 다시 고르라는 안내가 붙는다.
 */
export default function CategoryForm(props: CategoryFormProps) {
  const {
    control,
    setValue,
    getValues,
    disabled = false,
    groupBuyLocked = false,
    legacyPath = null,
  } = props
  const { categoryMap } = useSellerCategory()
  const { data: forms } = useNoticeForms()
  const noticeForm = useWatch({ control, name: "noticeForm" })
  const [pending, setPending] = useState<PendingChange | null>(null)
  /** 마지막으로 확정된 소분류까지의 값 — C3 [닫기]면 여기로 되돌린다 */
  const committedRef = useRef<CategoryValue | null>(null)

  /** 양식 · 칸을 새 소분류의 기본 양식으로 — 같은 키의 칸은 적은 내용을 남긴다 */
  const applyCategory = (info: CategoryNoticeInfo) => {
    const previous = getValues("noticeForm")
    const toType = info.notice.type
    const toFields = noticeFieldsOf(forms, toType, info.notice.extraRule)
    setValue("noticeForm", toType, { shouldDirty: true })
    setValue("noticeFormChanged", false, { shouldDirty: true })
    setValue(
      "productNotice",
      carryNoticeValues(getValues("productNotice"), toFields),
      { shouldDirty: true }
    )
    if (previous !== toType) {
      setValue("returnRestricted", returnRestrictedByDefault(toType), {
        shouldDirty: true,
      })
    }
  }

  return (
    <FormController
      name="category"
      control={control}
      rules={PRODUCT_VALIDATION_RULES.category}
      render={({ field, fieldState }) => {
        const info = categoryNoticeInfo(field.value?.detail, categoryMap)

        const handleChange = (next: CategoryValue) => {
          const nextInfo = categoryNoticeInfo(next.detail, categoryMap)
          if (!nextInfo) {
            field.onChange(next)
            return
          }
          const values = getValues()
          const fromFields = currentNoticeFields(forms, categoryMap, values)
          const toFields = noticeFieldsOf(
            forms,
            nextInfo.notice.type,
            nextInfo.notice.extraRule
          )
          const committedInfo = categoryNoticeInfo(
            committedRef.current?.detail,
            categoryMap
          )
          // 처음 고르는 소분류 · 같은 양식 · 아직 적은 게 없으면 창 없이 바로 바뀐다
          if (
            nextInfo.notice.type === values.noticeForm ||
            !committedInfo ||
            !hasAnyNoticeValue(values.productNotice)
          ) {
            field.onChange(next)
            committedRef.current = next
            applyCategory(nextInfo)
            return
          }
          setPending({
            next,
            nextInfo,
            fromName: committedInfo.detailName,
            fromForm: noticeFormLabel(forms, values.noticeForm),
            fromFields,
            toFields,
          })
        }

        return (
          <ProductField
            label="카테고리"
            required
            error={fieldState.error?.message}
          >
            {/*
              disabled를 셀렉트까지 내려보낸다. 감싼 div에 pointer-events-none만 걸면
              Tab·키보드로는 그대로 바뀐다(잠금 상태에서 값이 수정될 수 있는 구멍).
              양식 목록을 받기 전엔 고를 수 없게 「로딩 중」으로 둔다(고르는 순간 칸을 바꿔야 한다).
            */}
            <FormCategorySelector
              categoryMap={forms ? categoryMap : null}
              disabled={disabled || groupBuyLocked}
              value={{
                main: field.value?.main ?? null,
                sub: field.value?.sub ?? null,
                detail: info ? (field.value?.detail ?? null) : null,
              }}
              onChange={handleChange}
            />
            <CommitTracker
              value={info ? field.value : undefined}
              committedRef={committedRef}
            />
            {groupBuyLocked ? (
              <div className="mt-2 flex items-center justify-between gap-3 rounded-[6px] border border-sz-n-200 bg-sz-n-50 px-3 py-[9px] text-[12px] text-sz-n-700">
                <span>
                  <b className="font-semibold text-sz-n-900">
                    공구에 연결된 상품이라 카테고리를 바꿀 수 없어요
                  </b>{" "}
                  {legacyPath?.length ? (
                    <>
                      · 예전 카테고리 「{legacyPath.join(" › ")}」와 고시 양식이
                      그대로예요
                    </>
                  ) : (
                    "· 고시 양식도 그대로예요"
                  )}
                </span>
                <span className="shrink-0">
                  {legacyPath
                    ? "공구가 종료되면 새 소분류로 바꿔 주세요"
                    : "공구가 종료되면 바꿀 수 있어요"}
                </span>
              </div>
            ) : info ? (
              <div className="mt-2 flex items-center gap-2 text-[12px] text-sz-n-600">
                <b className="font-semibold text-sz-n-900">
                  {info.path.join(" › ")}
                </b>
                <span>· {noticeFormLabel(forms, noticeForm)} 고시 양식</span>
              </div>
            ) : legacyPath ? (
              <div className="mt-2 rounded-[6px] bg-sz-warning-bg px-3 py-[9px] text-[12px] leading-[1.6] text-sz-warning-text">
                <b className="font-semibold">
                  카테고리 목록이 바뀌었어요 · 새 소분류를 다시 골라 주세요
                </b>
                <span className="block text-[11px]">
                  {legacyPath.length > 0 &&
                    `지금은 예전 카테고리 「${legacyPath.join(" › ")}」예요 · `}
                  소분류를 고르면 맞는 고시 양식으로 바뀌고, 같은 칸에 적은
                  내용은 남아요
                </span>
              </div>
            ) : (
              <p className="mt-1.5 text-[11px] leading-[1.55] text-sz-n-500">
                소분류까지 골라야 아래 「상품 정보 제공 고시」 칸이 나와요
              </p>
            )}

            {pending && (
              <CategoryChangeModal
                fromName={pending.fromName}
                toName={pending.nextInfo.detailName}
                fromForm={pending.fromForm}
                toForm={pending.nextInfo.notice.label}
                fromFields={pending.fromFields}
                toFields={pending.toFields}
                onCancel={() => {
                  // 셀렉트를 원래 값으로
                  if (committedRef.current) field.onChange(committedRef.current)
                  setPending(null)
                }}
                onConfirm={() => {
                  field.onChange(pending.next)
                  committedRef.current = pending.next
                  applyCategory(pending.nextInfo)
                  setPending(null)
                }}
              />
            )}
          </ProductField>
        )
      }}
    />
  )
}

/** 수정 화면처럼 값이 밖에서(reset) 들어오면 그 값을 확정된 값으로 삼는다 */
function CommitTracker(props: {
  value: CategoryValue | undefined
  committedRef: RefObject<CategoryValue | null>
}) {
  const { value, committedRef } = props
  useEffect(() => {
    if (value?.detail != null && committedRef.current?.detail == null) {
      committedRef.current = value
    }
  }, [value, committedRef])
  return null
}
