import { Button } from "@/components/ui/button"
import type { ProductFormData } from "@/features/productManagement/pages/RegisterProductPage"
import { useNoticeForms } from "@/features/productManagement/hooks/useNoticeForms"
import { useSellerCategory } from "@/features/productManagement/hooks/useSellerCategory"
import { missingRequired } from "@/features/productManagement/utils/requiredFields"
import { useWatch, type Control } from "react-hook-form"

interface SaveButtonProps {
  control: Control<ProductFormData>
  isLoading?: boolean
  /** 등록 화면은 [등록], 수정 화면은 [저장](04 rev.32 ⑥) */
  label?: string
}

/**
 * 저장 버튼 — 시안 B1의 `<button class="btn btn-primary" disabled>저장</button>`.
 *
 * 폼 값 구독을 이 컴포넌트 안에 가둔다. 페이지에서 useWatch를 하면 글자를 칠 때마다
 * 폼 전체(고시 칸 포함)가 다시 그려져 입력이 버벅인다.
 */
export default function SaveButton(props: SaveButtonProps) {
  const { control, isLoading = false, label = "저장" } = props
  const values = useWatch({ control }) as Partial<ProductFormData>
  const { data: forms } = useNoticeForms()
  const { categoryMap } = useSellerCategory()
  const isComplete = Object.values(
    missingRequired(values, forms, categoryMap)
  ).every(count => count === 0)

  return (
    <Button
      type="submit"
      size="sm"
      // 시안 `.btn` — 32px 높이 · 12px 글씨 · 좌우 14px
      className="px-3.5 text-[12px]"
      isLoading={isLoading}
      disabled={!isComplete}
    >
      {label}
    </Button>
  )
}
