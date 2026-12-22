import type { ProductInquiryTypeCode } from "@/features/productInquiry/types"

/**
 * 답변 템플릿 분류 = 문의 유형 5종(U-4 · 서버 `ProductInquiryType`). 화면 이름은 「문의 유형」.
 * 예전 7종(상품 · 사이즈 · 재고 …)은 서버 값과 달라 등록이 실패했다 — 지웠다.
 */
export type AnswerTemplateCategory = ProductInquiryTypeCode

/** 브랜드당 최대 50개(U-5 · 12.12 대표 확정) — 서버 제한이 아직 없어 화면이 먼저 막는다 */
export const ANSWER_TEMPLATE_MAX_COUNT = 50

/** 제목 30자 — 서버 `@Size(max = 30)`와 같다 */
export const ANSWER_TEMPLATE_TITLE_MAX = 30

/** 답변 내용 1,000자 — 서버 `@Size(max = 1000)`와 같다 */
export const ANSWER_TEMPLATE_CONTENT_MAX = 1000

export const ANSWER_TEMPLATE_LIMIT_REASON = "템플릿은 50개까지 만들 수 있어요"

export const ANSWER_TEMPLATE_LIST_PATH = "/inquiry/template"
export const ANSWER_TEMPLATE_WRITE_PATH = "/inquiry/template/write"

/** [템플릿으로 저장](U-8)으로 등록 화면에 넘기는 값 — location.state */
export interface AnswerTemplateDraftState {
  fromInquiry: {
    inquiryNumber: string
    category: AnswerTemplateCategory
    /** 앞 1,000자만 */
    content: string
  }
}
