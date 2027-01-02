import type { OptionGroup } from "@/features/productManagement/types"

/** 새 옵션 그룹 — 이름과 항목 한 줄이 비어 있다 */
export function createEmptyOptionGroup(): OptionGroup {
  return {
    id: crypto.randomUUID(),
    name: "",
    items: [{ id: crypto.randomUUID(), name: "" }],
  }
}
