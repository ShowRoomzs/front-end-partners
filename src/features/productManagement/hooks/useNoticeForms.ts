import { PRODUCT_QUERY_KEYS } from "@/features/productManagement/constants/queryKeys"
import { productService } from "@/features/productManagement/services/productService"
import { useQuery } from "@tanstack/react-query"

/** 고시 양식 22종과 칸(서버 고정 정의) — 화면을 떠나도 다시 받지 않는다 */
export function useNoticeForms() {
  return useQuery({
    queryKey: [PRODUCT_QUERY_KEYS.NOTICE_FORMS],
    queryFn: productService.getNoticeForms,
    staleTime: Infinity,
  })
}
