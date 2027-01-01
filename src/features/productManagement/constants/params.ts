import type {
  ProductDisplayStatus,
  ProductGroupBuyStatus,
  ProductListSortType,
} from "@/features/productManagement/services/productService"

export const PRODUCT_DISPLAY_STATUS: Record<ProductDisplayStatus, string> = {
  DISPLAY: "진열",
  HIDDEN: "미진열",
  PENDING_REVIEW: "재검토 대기",
  HIDE_REQUEST: "미진열(요청)",
}

export const PRODUCT_GROUP_BUY_STATUS: Record<ProductGroupBuyStatus, string> = {
  PREPARING: "준비 중",
  READY: "준비 완료",
  IN_PROGRESS: "판매 중",
  NOT_CONNECTED: "연결 없음",
}

export const PRODUCT_HIDE_REASON_LABELS: Record<string, string> = {
  PRODUCT_NOTICE_ERROR: "상품 정보 제공 고시 오류",
  AD_DISPLAY_VIOLATION: "표시·광고 위반 의심",
  BRAND_REQUEST: "브랜드 요청",
  OTHER: "기타",
}

export const PRODUCT_SORT_OPTIONS: Array<{
  value: ProductListSortType
  label: string
}> = [
  { value: "CREATED_AT", label: "등록일순" },
  { value: "MODIFIED_AT", label: "수정일순" },
  { value: "STOCK_ASC", label: "재고 적은순" },
]

/** 상품 폼 입력칸 — 시안 04 `.inp` · `.sel`(높이 36px · 좌우 12px) */
export const PRODUCT_INPUT_CLASS = "h-9 px-3"

/** 정가·옵션가 상한 — 초과 입력은 스냅이 아니라 **거부**한다(§11-5) */
export const PRICE_MAX = 9_999_999

/**
 * 재고 상한. 서버 stock이 `Integer`라 2,147,483,647을 넘기면 저장 단계에서 터진다.
 * 화면에서 미리 막아 그 지경까지 안 가게 한다.
 */
export const STOCK_MAX = 9_999_999

/** 상품명 최대 길이 — 카운터·maxLength 양쪽에서 쓴다 */
export const PRODUCT_NAME_MAX_LENGTH = 100

/** 옵션 그룹 최대 3개, 그룹당 항목 1~30개 (§11-7) */
export const OPTION_GROUP_MAX = 3
export const OPTION_ITEM_MAX = 30

/** 커버 이미지 최대 4개 — 대표 이미지 1개와 별개(§11-6) */
export const COVER_IMAGE_MAX = 4

/**
 * 공구 상태가 이 값들이면 상품을 삭제할 수 없다(§11-10).
 * **진열 상태와 무관하다** — 판단 축이 잠금(진열 기준)과 다르다.
 * 백엔드 enum에는 종료·정산완료·취소가 없고 전부 NOT_CONNECTED로 합산돼 오므로,
 * 실제로 막히는 값은 준비중·준비완료·진행중 3종이다.
 */
export const DELETE_BLOCKED_GROUP_BUY_STATUSES: Array<ProductGroupBuyStatus> = [
  "PREPARING",
  "READY",
  "IN_PROGRESS",
]

/** 삭제가 막힌 버튼 안내(04 rev.34 ⑦) — 상품의 공구 상태에는 「종료」가 없고 공구가 종료되면 「연결 없음」 */
export const DELETE_BLOCKED_TOOLTIP = "공구에 연결된 상품은 삭제할 수 없어요"
