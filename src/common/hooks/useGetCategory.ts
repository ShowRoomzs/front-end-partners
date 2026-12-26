import {
  categoryService,
  type Category,
} from "@/common/services/categoryService"
import { QUERY_KEYS } from "@/common/constants/queryKeys"
import { useQuery } from "@tanstack/react-query"
import { useMemo } from "react"

export interface CategoryMap<T extends Category = Category> {
  byId: Map<number, T>
  byParentId: Map<number, Array<T>>
  mainCategories: Array<T>
}

/** 평면 카테고리 목록 → id · 부모별 맵(순서 정렬) */
export function buildCategoryMap<T extends Category>(
  categories: Array<T>
): CategoryMap<T> {
  const byId = new Map<number, T>()
  const byParentId = new Map<number, Array<T>>()
  const mainCategories: Array<T> = []

  categories.forEach(category => {
    byId.set(category.categoryId, category)

    if (!category.parentId) {
      mainCategories.push(category)
    } else {
      const parentCategories = byParentId.get(category.parentId) || []
      parentCategories.push(category)
      byParentId.set(category.parentId, parentCategories)
    }
  })

  mainCategories.sort((a, b) => a.order - b.order)

  byParentId.forEach(children => {
    children.sort((a, b) => a.order - b.order)
  })

  return { byId, byParentId, mainCategories }
}

export function useGetCategory(enabled: boolean = true) {
  const query = useQuery({
    queryKey: [QUERY_KEYS.CATEGORIES],
    queryFn: categoryService.getCategories,
    enabled,
  })
  const categoryMap = useMemo<CategoryMap | null>(
    () => (query.data ? buildCategoryMap(query.data) : null),
    [query.data]
  )

  return {
    ...query,
    categoryMap,
  }
}
