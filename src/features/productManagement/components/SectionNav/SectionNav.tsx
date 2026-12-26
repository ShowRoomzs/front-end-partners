import { RailCard } from "@/features/productManagement/components/ProductStatusRail/RailCard"
import { useNoticeForms } from "@/features/productManagement/hooks/useNoticeForms"
import { useSellerCategory } from "@/features/productManagement/hooks/useSellerCategory"
import type { ProductFormData } from "@/features/productManagement/pages/RegisterProductPage"
import {
  missingRequired,
  PRODUCT_SECTIONS,
  productSectionDomId,
  type ProductSectionId,
} from "@/features/productManagement/utils/requiredFields"
import { cn } from "@/lib/utils"
import { useWatch, type Control } from "react-hook-form"

interface SectionNavProps {
  control: Control<ProductFormData>
  isEdit: boolean
  /** 진열 + 진행중 공구 — 재고 수량만 수정 가능 */
  isLocked: boolean
  /** 공구에 연결된 동안 카테고리 · 고시 양식 잠금 */
  categoryLocked: boolean
  /** 미진열 사유가 고시 오류 */
  noticeNeedsCheck: boolean
}

interface Mark {
  text: string
  tone?: "need" | "ok"
}

function isBlankHtml(html: string | undefined) {
  return !(html ?? "")
    .replace(/<(?!img)[^>]*>/gi, "")
    .replace(/&nbsp;/g, "")
    .trim()
}

/**
 * 시안 04 `.toc` — 섹션 바로가기. 등록은 섹션마다 채운 정도, 수정은 잠금 · 확인할 곳만 보인다.
 * 폼 값 구독은 이 컴포넌트 안에 가둔다(SaveButton과 같은 이유).
 */
export default function SectionNav(props: SectionNavProps) {
  const { control, isEdit, isLocked, categoryLocked, noticeNeedsCheck } = props
  const values = useWatch({ control }) as Partial<ProductFormData>
  const { data: forms } = useNoticeForms()
  const { categoryMap } = useSellerCategory()
  const missing = {
    ...missingRequired(values, forms, categoryMap),
    // 에디터는 비어 있어도 "<p></p>"를 준다 — 「완료」로 보이지 않게 글 · 이미지가 있는지 본다
    description: Number(isBlankHtml(values.description)),
  }
  const noCategory = values.category?.detail == null

  const markOf = (id: ProductSectionId): Mark | null => {
    if (isLocked) {
      return id === "options"
        ? { text: "재고만 수정", tone: "ok" }
        : { text: "잠금" }
    }
    if (id === "notice" && noCategory) {
      // 고시 칸은 소분류를 고르면 나온다
      return { text: "소분류 다음" }
    }
    if (missing[id] > 0) {
      return id === "basic" && noCategory && missing.basic === 1
        ? { text: "소분류 선택", tone: "need" }
        : { text: `필수 ${missing[id]}`, tone: "need" }
    }
    if (!isEdit) {
      return { text: "완료", tone: "ok" }
    }
    if (id === "basic" && categoryLocked) {
      return { text: "카테고리 잠금" }
    }
    if (id === "notice" && noticeNeedsCheck) {
      return { text: "확인 필요", tone: "need" }
    }
    return null
  }

  return (
    <RailCard
      title="바로가기"
      note={isLocked ? "· 재고 수량만 수정 가능" : undefined}
    >
      <nav aria-label="바로가기" className="px-2 pt-1.5 pb-2">
        {PRODUCT_SECTIONS.map(section => {
          const mark = markOf(section.id)
          return (
            <button
              key={section.id}
              type="button"
              onClick={() =>
                document
                  .getElementById(productSectionDomId(section.id))
                  ?.scrollIntoView({ behavior: "smooth", block: "start" })
              }
              className="flex w-full items-center justify-between gap-2 rounded-[6px] px-2 py-[7px] text-left text-[12px] text-sz-n-700 hover:bg-sz-n-100"
            >
              {section.title}
              {mark && (
                <span
                  className={cn(
                    "shrink-0 text-[11px] text-sz-n-500",
                    mark.tone === "need" && "text-sz-danger-text",
                    mark.tone === "ok" && "text-sz-accent-600"
                  )}
                >
                  {mark.text}
                </span>
              )}
            </button>
          )
        })}
      </nav>
    </RailCard>
  )
}
