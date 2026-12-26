import { useGetCategory } from "@/common/hooks/useGetCategory"
import { categoryPathOf } from "@/features/productManagement/utils/noticeForm"

/** 상품명 아래 회색 카테고리 경로(대 › 중 › 소, 넘치면 말줄임) — 서버가 categoryId를 줄 때만 */
export default function CategoryPath({ categoryId }: { categoryId: number }) {
  const { categoryMap } = useGetCategory()
  // 공용 목록(옛 카테고리 포함)으로 그린다 — 옛 카테고리에 남은 상품도 경로가 보인다
  const path = categoryPathOf(categoryId, categoryMap).join(" › ")
  if (!path) return null
  return (
    <span
      className="mt-0.5 block max-w-[150px] truncate text-[11px] text-sz-n-500"
      title={path}
    >
      {path}
    </span>
  )
}
