import type { SellerCategoryMap } from "@/features/productManagement/hooks/useSellerCategory"
import type { ProductFormData } from "@/features/productManagement/pages/RegisterProductPage"
import type { ProductNoticeForm } from "@/features/productManagement/services/productService"
import { currentNoticeFields } from "@/features/productManagement/utils/noticeForm"

/** 폼 섹션 — 순서 = 화면 순서(시안 04 바로가기) */
export const PRODUCT_SECTIONS = [
  { id: "basic", title: "기본 정보" },
  { id: "price", title: "가격" },
  { id: "images", title: "상품 이미지" },
  { id: "options", title: "옵션" },
  { id: "description", title: "상품 설명" },
  { id: "notice", title: "상품 정보 제공 고시" },
] as const

export type ProductSectionId = (typeof PRODUCT_SECTIONS)[number]["id"]

/** 바로가기가 스크롤해 갈 섹션의 DOM id */
export function productSectionDomId(id: ProductSectionId) {
  return `product-section-${id}`
}

function isFilled(value: unknown): boolean {
  return typeof value === "string" && value.trim().length > 0
}

/**
 * 섹션마다 비어 있는 필수 항목 수 — 전부 0이면 [등록] · [저장]이 켜진다.
 *
 * ⚠️ 여기서는 **값이 있는지만** 본다. 형식 검증(길이 상한·금액 상한 등)은
 * 제출 시 PRODUCT_VALIDATION_RULES가 맡는다. 조건을 여기에 더 얹지 말 것 —
 * 버튼이 꺼져 있으면 어느 칸이 문제인지 알려줄 수단이 없다(눌러야 해당 칸으로
 * 스크롤되며 이유가 뜬다). 값 유무는 화면만 봐도 비어 있는 게 보이니 예외다.
 */
export function missingRequired(
  values: Partial<ProductFormData>,
  forms: Array<ProductNoticeForm> | undefined,
  categoryMap: SellerCategoryMap | null
): Record<ProductSectionId, number> {
  // 고시는 지금 양식(+ 소분류 추가 칸 규칙)의 필수 칸만 본다 — 양식 목록을 받기 전엔 빈 것으로 친다
  const notice = values.productNotice ?? {}
  const fields = currentNoticeFields(forms, categoryMap, values)

  return {
    // 카테고리는 소분류까지 골라야 categoryId가 정해진다
    basic:
      Number(values.category?.detail == null) +
      Number(!isFilled(values.productName)),
    price: Number(!(Number(values.regularPrice) > 0)),
    // 대표 이미지만 필수 — 커버는 선택(§11-6)
    images: Number(!isFilled(values.titleImage)),
    // 옵션 그룹을 쓰면 조합이 하나는 있어야 한다(미사용이면 기본 조합 1개라 검사 불필요)
    options: Number(
      !!values.useOptionGroup && !values.optionCombinations?.length
    ),
    description: Number(!isFilled(values.description)),
    notice: fields.length
      ? fields.filter(field => field.required && !isFilled(notice[field.key]))
          .length
      : 1,
  }
}
