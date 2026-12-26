import type { SellerCategoryMap } from "@/features/productManagement/hooks/useSellerCategory"
import type {
  CategoryNotice,
  ProductNoticeExtraRule,
  ProductNoticeForm,
  ProductNoticeFormField,
  ProductNoticeRequest,
  ProductNoticeType,
} from "@/features/productManagement/services/productService"

export type NoticeValues = Record<string, string>

export interface CategoryNoticeInfo {
  /** 대 · 중 · 소 이름 */
  path: Array<string>
  /** 소분류 이름 */
  detailName: string
  /** 소분류의 기본 양식 · 바뀔 수 있는 양식 · 안내 · 추가 칸 규칙 */
  notice: CategoryNotice
}

/** 대 · 중 · 소 이름 경로 — 목록에 없는 id면 빈 배열 */
export function categoryPathOf(
  categoryId: number | null | undefined,
  categoryMap: { byId: Map<number, { name: string; parentId?: number }> } | null
) {
  if (categoryId == null || !categoryMap) return []
  const names: Array<string> = []
  let cursor = categoryMap.byId.get(categoryId)
  while (cursor) {
    names.unshift(cursor.name)
    cursor = cursor.parentId ? categoryMap.byId.get(cursor.parentId) : undefined
  }
  return names
}

/** 고른 소분류의 경로 · 고시 양식 — 소분류(서버가 notice를 붙인 카테고리)가 아니면 null */
export function categoryNoticeInfo(
  detailId: number | null | undefined,
  categoryMap: SellerCategoryMap | null
): CategoryNoticeInfo | null {
  if (detailId == null || !categoryMap) return null
  const category = categoryMap.byId.get(detailId)
  if (!category?.notice) return null
  return {
    path: categoryPathOf(detailId, categoryMap),
    detailName: category.name,
    notice: category.notice,
  }
}

export function findNoticeForm(
  forms: Array<ProductNoticeForm> | undefined,
  type: ProductNoticeType | null | undefined
) {
  if (!forms || !type) return undefined
  return forms.find(form => form.type === type)
}

/** 양식 이름(「화장품」) — 양식 목록을 받기 전이면 코드 그대로 */
export function noticeFormLabel(
  forms: Array<ProductNoticeForm> | undefined,
  type: ProductNoticeType | null | undefined
) {
  return findNoticeForm(forms, type)?.label ?? type ?? ""
}

/**
 * 이 양식 · 소분류에서 받는 칸 — 서버 ProductNoticeType.fieldsFor(rule)와 같다.
 * 소분류에 추가 칸 규칙이 있고 양식에 그 규칙의 칸이 있으면 그걸 쓰고, 아니면 양식 칸 그대로.
 */
export function noticeFieldsOf(
  forms: Array<ProductNoticeForm> | undefined,
  type: ProductNoticeType | null | undefined,
  extraRule: ProductNoticeExtraRule | null | undefined
): Array<ProductNoticeFormField> {
  const form = findNoticeForm(forms, type)
  if (!form) return []
  const ruled = extraRule
    ? form.ruleFields.find(item => item.rule === extraRule)
    : undefined
  return ruled?.fields ?? form.fields
}

/** 폼 값(양식 · 고른 소분류)으로 지금 그릴 칸 — 소분류가 목록에 없으면(옛 카테고리) 추가 규칙 없이 */
export function currentNoticeFields(
  forms: Array<ProductNoticeForm> | undefined,
  categoryMap: SellerCategoryMap | null,
  values: {
    noticeForm?: ProductNoticeType | null
    category?: { detail?: number | null } | null
  }
) {
  const extraRule = values.category?.detail
    ? categoryMap?.byId.get(values.category.detail)?.notice?.extraRule
    : null
  return noticeFieldsOf(forms, values.noticeForm, extraRule)
}

/** 두 칸 목록에 같이 있는 칸 / 새 칸 목록으로 가면 지워지는 칸(C3) — 키가 같으면 같은 칸 */
export function compareNoticeFields(
  from: Array<ProductNoticeFormField>,
  to: Array<ProductNoticeFormField>
) {
  const toKeys = new Set(to.map(field => field.key))
  const kept = from.filter(field => toKeys.has(field.key))
  const removed = from.filter(field => !toKeys.has(field.key))
  return { kept, removed }
}

/** 칸이 바뀐 뒤의 값 — 같은 키는 적은 내용을 남기고 나머지는 비운다 */
export function carryNoticeValues(
  values: NoticeValues | undefined,
  fields: Array<ProductNoticeFormField>
): NoticeValues {
  return Object.fromEntries(
    fields.map(field => [field.key, values?.[field.key] ?? ""])
  )
}

export function hasAnyNoticeValue(values: NoticeValues | undefined) {
  return Object.values(values ?? {}).some(value => value?.trim())
}

/**
 * 서버 productNotice(JSON 문자열 · 칸 키 → 글)를 판다. 문자열로 한 번 더 감싸 온 값도 받는다
 * (서버 ProductNoticeViews와 같다). 깨진 값은 빈 값.
 */
export function parseNotice(raw: string | null | undefined): NoticeValues {
  if (!raw) return {}
  try {
    let parsed: unknown = JSON.parse(raw)
    if (typeof parsed === "string") parsed = JSON.parse(parsed)
    if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
      return {}
    }
    return Object.fromEntries(
      Object.entries(parsed as Record<string, unknown>)
        .filter(([, value]) => value != null)
        .map(([key, value]) => [key, String(value)])
    )
  } catch {
    return {}
  }
}

/**
 * 저장 요청의 productNotice — **지금 양식의 칸만**, 적은 칸만(앞뒤 공백 제거) 담는다.
 * 양식에 없는 칸을 글자와 함께 보내면 서버가 400(INVALID_INPUT)으로 막는다.
 */
export function buildNoticeRequest(
  values: NoticeValues,
  fields: Array<ProductNoticeFormField>
): ProductNoticeRequest {
  const request: ProductNoticeRequest = {}
  fields.forEach(field => {
    const value = values[field.key]?.trim()
    if (value) request[field.key] = value
  })
  return request
}
