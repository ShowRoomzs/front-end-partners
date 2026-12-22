import type { CategoryMap } from "@/common/hooks/useGetCategory"
import { CATEGORY_NOTICE_FORMS } from "@/features/productManagement/constants/categoryNoticeForms"
import {
  DEFAULT_NOTICE_FORM,
  NOTICE_FORM_NAMES,
  NOTICE_FORMS,
  NOTICE_FORMS_ENABLED,
  type NoticeFormName,
} from "@/features/productManagement/constants/noticeForms"

export type NoticeValues = Record<string, string>

export interface CategoryNoticeInfo {
  /** 대 · 중 · 소 이름(고른 만큼) */
  path: Array<string>
  /** 소분류 이름 — 소분류를 골랐을 때만 */
  detailName: string | null
  defaultForm: NoticeFormName
  /** 이 소분류에서 바꿀 수 있는 양식(C2 위쪽) */
  alternatives: Array<NoticeFormName>
}

/** 지금 쓸 수 있는 양식의 칸 — 배포본은 서버가 저장하는 화장품 양식 하나 */
export function noticeFieldsOf(form: NoticeFormName) {
  return NOTICE_FORMS[NOTICE_FORMS_ENABLED ? form : DEFAULT_NOTICE_FORM]
}

/** 고른 카테고리(소분류 id)로 경로 이름과 기본 고시 양식을 찾는다 — 표에 없는 소분류는 화장품 */
export function categoryNoticeInfo(
  detailId: number | null | undefined,
  categoryMap: CategoryMap | null
): CategoryNoticeInfo | null {
  if (detailId == null || !categoryMap) return null
  const names: Array<string> = []
  let cursor = categoryMap.byId.get(detailId)
  while (cursor) {
    names.unshift(cursor.name)
    cursor = cursor.parentId ? categoryMap.byId.get(cursor.parentId) : undefined
  }
  const [big, mid, small] = names
  const entry =
    big && mid && small ? CATEGORY_NOTICE_FORMS[big]?.[mid]?.[small] : undefined
  const forms = entry ? (Array.isArray(entry) ? entry : [entry]) : []
  return {
    path: names,
    detailName: small ?? null,
    defaultForm: forms[0] ?? DEFAULT_NOTICE_FORM,
    alternatives: forms.slice(1),
  }
}

/** 두 양식에 같이 있는 칸 / 새 양식으로 가면 지워지는 칸(C3) */
export function compareNoticeForms(from: NoticeFormName, to: NoticeFormName) {
  const toKeys = new Set(NOTICE_FORMS[to].map(field => field.key))
  const kept = NOTICE_FORMS[from].filter(field => toKeys.has(field.key))
  const removed = NOTICE_FORMS[from].filter(field => !toKeys.has(field.key))
  return { kept, removed }
}

/** 양식을 바꾼 뒤의 값 — 같은 칸은 적은 내용을 남기고 나머지는 비운다 */
export function carryNoticeValues(
  values: NoticeValues,
  to: NoticeFormName
): NoticeValues {
  return Object.fromEntries(
    NOTICE_FORMS[to].map(field => [field.key, values[field.key] ?? ""])
  )
}

export function hasAnyNoticeValue(values: NoticeValues | undefined) {
  return Object.values(values ?? {}).some(value => value?.trim())
}

export interface ParsedNotice {
  form: NoticeFormName
  formChanged: boolean
  values: NoticeValues
}

const isFormName = (value: unknown): value is NoticeFormName =>
  typeof value === "string" &&
  (NOTICE_FORM_NAMES as ReadonlyArray<string>).includes(value)

/**
 * 서버 productNotice(JSON 문자열)를 판다.
 * 지금 서버는 화장품 11칸 평면 객체만 돌려준다. 양식별 구조(FE 제안: noticeType · noticeTypeChanged · fields)가
 * 오면 그 값을 쓰고, 아니면 화장품 양식으로 본다. 깨진 JSON은 빈 화장품 양식.
 */
export function parseNotice(raw: string | null | undefined): ParsedNotice {
  const empty: ParsedNotice = {
    form: DEFAULT_NOTICE_FORM,
    formChanged: false,
    values: carryNoticeValues({}, DEFAULT_NOTICE_FORM),
  }
  if (!raw) return empty
  try {
    const parsed: unknown = JSON.parse(raw)
    if (!parsed || typeof parsed !== "object") return empty
    const record = parsed as Record<string, unknown>
    if (isFormName(record.noticeType) && record.fields) {
      const fields = record.fields as Record<string, unknown>
      const values = Object.fromEntries(
        Object.entries(fields).map(([key, value]) => [
          key,
          typeof value === "string" ? value : "",
        ])
      )
      return {
        form: record.noticeType,
        formChanged: record.noticeTypeChanged === true,
        values: carryNoticeValues(values, record.noticeType),
      }
    }
    const values = Object.fromEntries(
      Object.entries(record).map(([key, value]) => [
        key,
        typeof value === "string" ? value : "",
      ])
    )
    return { ...empty, values: carryNoticeValues(values, DEFAULT_NOTICE_FORM) }
  } catch {
    return empty
  }
}

/**
 * 저장 요청의 productNotice.
 * - 화장품 11칸(서버 ProductNoticeRequest 필드명)은 늘 담는다 — 지금 서버가 저장하는 건 이것뿐.
 * - DEV에서만 양식 정보(noticeType · noticeTypeChanged · fields)를 덧붙인다. 지금 서버는 모르는 필드라
 *   버린다(AE 반영 전까지 화장품이 아닌 양식의 칸은 저장되지 않음).
 */
export function buildNoticeRequest(
  form: NoticeFormName,
  formChanged: boolean,
  values: NoticeValues
): Record<string, unknown> {
  const cosmetic = Object.fromEntries(
    NOTICE_FORMS[DEFAULT_NOTICE_FORM].map(field => [
      field.key,
      form === DEFAULT_NOTICE_FORM ? (values[field.key] ?? "") : "",
    ])
  )
  if (!NOTICE_FORMS_ENABLED) return cosmetic
  return {
    ...cosmetic,
    noticeType: form,
    noticeTypeChanged: formChanged,
    fields: carryNoticeValues(values, form),
  }
}
