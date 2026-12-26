/*
  상품 정보 제공 고시 — 양식 22종과 칸은 서버가 준다(`GET /seller/products/notice-forms` · 설계서 64).
  소분류의 기본 양식 · 바뀔 수 있는 양식 · 안내 · 추가 칸 규칙은 `GET /seller/category`의 소분류 `notice`.
  여기에는 반품 제한 표시(Y-2)처럼 양식 정의 밖의 화면 값만 둔다.
*/
import type { ProductNoticeType } from "@/features/productManagement/services/productService"

/** 반품 제한 기본값 · 문구가 다른 유일한 양식(서버 WithdrawalRestrictionPolicy) */
export const COSMETICS_NOTICE_TYPE: ProductNoticeType = "COSMETICS"

/** 고시 카드 맨 아래 반품 제한 체크(Y-2 · Y-3) */
export const RETURN_RESTRICTION_LABEL =
  "개봉하거나 사용하면 단순 변심 반품이 안 돼요"

/**
 * 켜면 아래 회색 한 줄 — 상품 상세에 붙는 문구. 서버 WithdrawalRestrictionPolicy와 같은 글(6-2):
 * 화장품 양식은 「화장품은 …」, 그 밖의 양식은 첫 마디 「화장품은」 없이.
 */
export function returnRestrictionNotice(type: ProductNoticeType | null) {
  const body =
    "포장을 개봉하거나 사용하면 상품 가치가 현저히 줄어 단순 변심 반품(청약철회)이 제한돼요. 상품 하자 · 오배송은 개봉했어도 반품할 수 있어요."
  return type === COSMETICS_NOTICE_TYPE ? `화장품은 ${body}` : body
}

/** 화장품 양식이면 처음부터 켜짐 · 다른 양식은 꺼짐(Y-2 · 서버 등록 기본값과 같음) */
export const returnRestrictedByDefault = (type: ProductNoticeType | null) =>
  type === COSMETICS_NOTICE_TYPE
