import { apiInstance } from "@/common/lib/apiInstance"
import type { Category } from "@/common/services/categoryService"
import type { BaseParams, PageInfo } from "@/common/types/page"
import { notifyProductDeleteError } from "@/features/productManagement/utils/productErrors"

/**
 * 진열 상태 — 백엔드 ProductDisplayStatus와 1:1.
 * **브랜드는 이 값을 바꿀 수 없다**(운영자 전용, 기능요구사항 §11-2). 조회 전용이다.
 */
export type ProductDisplayStatus =
  | "DISPLAY"
  | "HIDDEN"
  | "PENDING_REVIEW"
  | "HIDE_REQUEST"

/** 공구 상태 — 백엔드 ProductGroupBuyStatus와 1:1 */
export type ProductGroupBuyStatus =
  | "PREPARING"
  | "READY"
  | "IN_PROGRESS"
  | "NOT_CONNECTED"

/** 미진열 사유 — 백엔드 ProductHideReasonType과 1:1 */
export type ProductHideReasonType =
  | "PRODUCT_NOTICE_ERROR"
  | "AD_DISPLAY_VIOLATION"
  | "BRAND_REQUEST"
  | "OTHER"

export type ProductListSortType = "CREATED_AT" | "MODIFIED_AT" | "STOCK_ASC"

/**
 * 고시 양식 코드 — 서버 ProductNoticeType(22종). 칸 목록 · 이름은 `GET /seller/products/notice-forms`가 준다.
 * 코드를 FE에 박지 않는다(화장품만 반품 제한 기본값 · 문구 때문에 따로 안다).
 */
export type ProductNoticeType = string

/** 소분류에 걸린 추가 칸 규칙 — 서버 ProductNoticeExtraRule */
export type ProductNoticeExtraRule = "KC_REQUIRED" | "PERMIT_REQUIRED" | "FEED"

/** 고시 칸 하나 — 서버 ProductNoticeDto.Field(모두 글 입력) */
export interface ProductNoticeFormField {
  /** productNotice에 이 키로 보낸다 */
  key: string
  label: string
  required: boolean
  /** 긴 칸 = 여러 줄 입력 */
  multiline: boolean
  /** 입력칸 안 회색 예시 */
  placeholder: string | null
}

/** 고시 양식 한 종 — 서버 ProductNoticeDto.Form */
export interface ProductNoticeForm {
  type: ProductNoticeType
  label: string
  fields: Array<ProductNoticeFormField>
  /** 소분류에 추가 칸 규칙이 있으면 이 칸 전체를 fields 대신 쓴다 */
  ruleFields: Array<{
    rule: ProductNoticeExtraRule
    fields: Array<ProductNoticeFormField>
  }>
}

/** 고시 한 줄(적은 칸만 · 양식 순서) — 서버 ProductNoticeDto.Item */
export interface ProductNoticeItem {
  key: string
  label: string
  value: string
}

/** 소분류의 고시 양식 — 서버 CategoryDto.NoticeInfo(파트너센터 목록의 소분류에만) */
export interface CategoryNotice {
  type: ProductNoticeType
  label: string
  /** 품목에 따라 바뀔 수 있는 양식 */
  alternativeType: ProductNoticeType | null
  /** 바뀌는 경우 안내 문구 */
  guide: string | null
  extraRule: ProductNoticeExtraRule | null
}

/**
 * 파트너센터 카테고리 — 서버 `GET /v1/seller/category`(CategoryDto.CategoryResponse).
 * 옛 카테고리는 빠지고, 하위가 없는 소분류에만 `notice`가 붙는다.
 */
export interface SellerCategory extends Category {
  legacy?: boolean
  notice: CategoryNotice | null
}

/**
 * 상품정보제공고시 요청 — 양식의 칸 키 → 적은 내용. 필수 칸은 모두, 양식에 없는 칸은 보내지 않는다(400).
 * 만드는 곳은 utils/noticeForm.ts buildNoticeRequest().
 */
export type ProductNoticeRequest = Record<string, string>

export interface OptionGroupItem {
  name: string
  options: Array<{ name: string; price: number }>
}

/** 옵션 조합(SKU) 등록·수정 요청 — regularPrice는 **옵션가가 포함된** 판매가다 */
export interface VariantItem {
  optionNames: Array<string>
  regularPrice: number
  stock: number
  isRepresentative: boolean
}

/** 백엔드 ProductDto.CreateProductRequest와 1:1 */
export interface AddProductRequest {
  categoryId: number
  name: string
  sellerProductCode?: string
  regularPrice: number
  representativeImageUrl: string
  coverImageUrls: Array<string>
  description: string
  /** 고시 양식 — 생략하면 소분류 기본 양식(수정은 그대로) */
  noticeType?: ProductNoticeType
  productNotice: ProductNoticeRequest
  /** 「개봉하거나 사용하면 단순 변심 반품이 안 돼요」(Y-2) — 생략하면 등록은 화장품 양식만 켬 · 수정은 그대로 */
  openedWithdrawalRestricted?: boolean
  /** 옵션을 안 쓸 때만 — variants를 안 보내면 이 값으로 단일 재고 상품이 만들어진다 */
  stock?: number
  optionGroups?: Array<OptionGroupItem>
  variants?: Array<VariantItem>
}

/**
 * 수정은 **부분 갱신**이다 — 보낸 필드만 반영되고 안 보낸 필드는 그대로 남는다.
 *
 * 그래서 잠금 상태에서는 재고(variants)만 담아 보낼 수 있다. 전체를 담아 보내면
 * 서버가 "정보 수정 시도"로 보고 거절한다(ProductService.validateSellerProductEdit).
 *
 * `stock`은 옵션 없는 상품의 단일 재고다. 수정에서는 optionGroups · variants를 보내지 않았을 때만
 * 반영되고(서버 5d6789ec · 통합 요청 C3), 옵션 그룹이 있는 상품이면 무시된다 — 옵션별 재고는 variants.
 * 결제 대기 예약 수량을 빼고 저장되며, 정보 수정으로 세지 않아 잠금 상태에서도 보낼 수 있다.
 */
export type UpdateProductRequest = Partial<AddProductRequest>

export interface OptionGroupResponse {
  optionGroupId: number
  name: string
  options: Array<{ optionId: number; name: string; price: number }>
}

export interface VariantResponse {
  variantId: number
  /**
   * 조합명 — 서버가 옵션명을 `" / "`로 이어 붙인 문자열.
   *
   * ⚠️ 옵션 미사용 상품의 단일 조합은 **null**이다(서버가 name 자리에 null을 넣는다).
   * 표시용으로만 쓰고, 조합 구성을 알아내야 하면 이 문자열을 쪼개지 말고
   * `optionIds`로 되짚을 것 — 옵션명에 "/"가 들어가면 어떤 구분자로도 못 가른다.
   */
  name: string | null
  regularPrice: number
  stock: number
  isRepresentative: boolean
  optionIds: Array<number>
}

export type ProductProcessingHistoryType =
  | "PRODUCT_CREATED"
  | "PRODUCT_INFO_UPDATED"
  | "STOCK_UPDATED"
  | "HIDDEN"
  | "REDISPLAYED"
  | "HIDE_REQUESTED"
  | "PENDING_REVIEW"
  /** 재검토 결과 미진열 유지 */
  | "HIDE_KEPT"

export interface HideReason {
  reasonType: ProductHideReasonType
  reasonDescription: string
  detail: string | null
}

/** 처리 이력 — `title`은 서버가 채워 내려주므로 프론트에서 라벨을 만들지 않는다 */
export interface ProductHistoryItem {
  historyId: number
  historyType: ProductProcessingHistoryType
  title: string
  previousDisplayStatus: ProductDisplayStatus | null
  newDisplayStatus: ProductDisplayStatus | null
  hideReason: HideReason | null
  stockQuantity: number | null
  processorName: string | null
  createdAt: string
}

/** 최근 미진열 정보 — 미진열 사유 패널의 데이터 출처 */
export interface LatestHideInfo {
  hideReasonType: ProductHideReasonType
  hideReasonDescription: string
  hideDetail: string | null
  hiddenAt: string
  processorName: string | null
}

/** 백엔드 ProductDto.ProductDetailResponse와 1:1 */
export interface ProductDetailResponse {
  productId: number
  productNumber: string
  marketId: number
  marketName: string
  categoryId: number
  categoryName: string
  /** 대 › 중 › 소 이름 */
  categoryPath: Array<string> | null
  /** 옛 카테고리 — true면 새 소분류를 다시 고르게 안내한다 */
  categoryLegacy: boolean
  name: string
  sellerProductCode: string | null
  representativeImageUrl: string | null
  coverImageUrls: Array<string> | null
  regularPrice: number
  displayStatus: ProductDisplayStatus
  groupBuyStatus: ProductGroupBuyStatus
  /** 지금 삭제할 수 있는가 — 옛 서버는 없다 */
  deletable?: boolean | null
  latestHideInfo: LatestHideInfo | null
  isRecommended: boolean
  /** JSON 문자열(칸 키 → 글) — utils/noticeForm.ts parseNotice()로 판다 */
  productNotice: string | null
  noticeType: ProductNoticeType
  noticeTypeLabel: string
  /** 소분류 기본과 다른 양식을 직접 골랐는지 */
  noticeTypeOverridden: boolean
  productNoticeItems: Array<ProductNoticeItem> | null
  openedWithdrawalRestricted: boolean
  /** 켜져 있을 때 상품 상세에 붙는 문구 */
  withdrawalRestrictionNotice: string | null
  description: string | null
  createdAt: string
  optionGroups: Array<OptionGroupResponse> | null
  variants: Array<VariantResponse> | null
  processingHistory: Array<ProductHistoryItem> | null
}

/**
 * 목록 검색 조건 — 백엔드 SellerProductSearchCondition + PagingRequest.
 *
 * 진열·공구 상태는 각각 **단일값**이다. 화면은 체크박스지만 한 축에 하나만 켜진다 —
 * 서버·화면 모두 단일선택으로 합의된 상태다(ProductStatusFilter 주석 참고).
 */
export interface ProductListParams extends BaseParams {
  displayStatus: ProductDisplayStatus | null
  groupBuyStatus: ProductGroupBuyStatus | null
  /** 상품명·브랜드상품코드 부분 일치 */
  keyword: string
  sortType: ProductListSortType
}

export interface DisplayStatusCounts {
  all: number
  display: number
  hidden: number
  pendingReview: number
  hideRequest: number
}

export interface GroupBuyStatusCounts {
  all: number
  preparing: number
  ready: number
  inProgress: number
  notConnected: number
}

/** 목록 행 — 백엔드 ProductDto.ProductListItem과 1:1 */
export interface ProductItem {
  productId: number
  productNumber: string
  sellerProductCode: string | null
  thumbnailUrl: string | null
  name: string
  regularPrice: number
  createdAt: string
  modifiedAt: string | null
  displayStatus: ProductDisplayStatus
  groupBuyStatus: ProductGroupBuyStatus
  /** 지금 삭제할 수 있는가 — 옛 서버는 없다 */
  deletable?: boolean
  /** 옵션 재고 합계. 0이면 품절 배지 */
  stock: number | null
  /**
   * 소분류 id — 목록 A1 「상품명 아래 카테고리 한 줄」(04 rev.33 ⑤)용. 지금 서버 ProductListItem에는 없다.
   * 내려오면 상품명 아래에 대 › 중 › 소를 그린다(없으면 상품명만).
   */
  categoryId?: number | null
}

export interface ProductListResponse {
  content: Array<ProductItem>
  pageInfo: PageInfo
  displayStatusCounts: DisplayStatusCounts
  groupBuyStatusCounts: GroupBuyStatusCounts
}

export const productService = {
  addProduct: async (data: AddProductRequest) => {
    const { data: response } = await apiInstance.post("/seller/products", data)

    return response
  },
  updateProduct: async (productId: number, data: UpdateProductRequest) => {
    const { data: response } = await apiInstance.put(
      `/seller/products/${productId}`,
      data
    )

    return response
  },
  getProductList: async (params: ProductListParams) => {
    const { data: response } = await apiInstance.get<ProductListResponse>(
      "/seller/products",
      { params }
    )

    return response
  },
  getProductDetail: async (productId: number) => {
    const { data: response } = await apiInstance.get<ProductDetailResponse>(
      `/seller/products/${productId}`
    )

    return response
  },
  /** 양식 22종과 칸 — 서버 고정 정의라 한 번만 받는다 */
  getNoticeForms: async () => {
    const { data: response } = await apiInstance.get<Array<ProductNoticeForm>>(
      "/seller/products/notice-forms"
    )

    return response
  },
  /** 상품 등록용 카테고리(새 목록 · 소분류 고시 양식 포함) */
  getSellerCategories: async () => {
    const { data: response } =
      await apiInstance.get<Array<SellerCategory>>("/seller/category")

    return response
  },
  /** 막힌 상품(409 PRODUCT_DELETE_NOT_ALLOWED)은 전역 토스트 대신 안내 토스트를 띄우고 다시 던진다 */
  deleteProduct: async (productId: number) => {
    try {
      const { data: response } = await apiInstance.delete(
        `/seller/products/${productId}`,
        { suppressErrorToast: true }
      )
      return response
    } catch (error) {
      notifyProductDeleteError(error)
      throw error
    }
  },
  /**
   * 일괄 삭제 — 막힌 상품이 하나라도 섞이면 서버가 전체를 거부한다(아무것도 지워지지 않음).
   * `names`를 주면 막힌 상품을 이름으로 알린다.
   */
  deleteProducts: async (
    productIds: Array<number>,
    names?: Map<number, string>
  ) => {
    try {
      const { data: response } = await apiInstance.delete("/seller/products", {
        data: { productIds },
        suppressErrorToast: true,
      })
      return response
    } catch (error) {
      notifyProductDeleteError(error, names)
      throw error
    }
  },
}
