import {
  buildCategoryMap,
  type CategoryMap,
} from "@/common/hooks/useGetCategory"
import { PRODUCT_QUERY_KEYS } from "@/features/productManagement/constants/queryKeys"
import {
  productService,
  type SellerCategory,
} from "@/features/productManagement/services/productService"
import { useQuery } from "@tanstack/react-query"
import { useMemo } from "react"

export type SellerCategoryMap = CategoryMap<SellerCategory>

/**
 * 상품 등록 · 수정의 카테고리(`GET /v1/seller/category`) — 옛 카테고리는 빠지고 소분류에 고시 양식이 붙는다.
 * 공용 목록(`/common/categories`)은 옛 카테고리가 섞이고 고시 양식이 없어 고르는 데 쓰지 않는다.
 */
export function useSellerCategory() {
  const query = useQuery({
    queryKey: [PRODUCT_QUERY_KEYS.SELLER_CATEGORIES],
    queryFn: productService.getSellerCategories,
    staleTime: 5 * 60 * 1000,
  })
  const categoryMap = useMemo<SellerCategoryMap | null>(
    () => (query.data ? buildCategoryMap(query.data) : null),
    [query.data]
  )
  return { ...query, categoryMap }
}
