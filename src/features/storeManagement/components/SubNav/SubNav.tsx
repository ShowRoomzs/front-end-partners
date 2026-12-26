import { cn } from "@/lib/utils"

export type BasicInfoTabKey =
  | "business"
  | "shipping"
  | "settlement"
  | "manager"
  | "account"

interface SubNavItem {
  key: BasicInfoTabKey
  label: string
}

const ITEMS: Array<SubNavItem> = [
  { key: "business", label: "사업자 정보" },
  { key: "shipping", label: "배송·반품 정책" },
  { key: "settlement", label: "정산 계좌" },
  { key: "manager", label: "담당자·CS" },
  { key: "account", label: "계정" },
]

/**
 * 시안 `.subnav` — GNB가 아니라 화면 안에서만 도는 세로 탭.
 * 5항목(시안 06 rev.22 — 「택배 연동」은 메뉴에서 뺐다 · V-7).
 */
export default function SubNav(props: {
  active: BasicInfoTabKey
  onChange: (key: BasicInfoTabKey) => void
}) {
  const { active, onChange } = props

  return (
    <nav className="w-[180px] shrink-0">
      {ITEMS.map(item => (
        <NavItem
          key={item.key}
          item={item}
          active={active === item.key}
          onChange={onChange}
        />
      ))}
    </nav>
  )
}

function NavItem(props: {
  item: SubNavItem
  active: boolean
  onChange: (key: BasicInfoTabKey) => void
}) {
  const { item, active, onChange } = props

  return (
    <button
      type="button"
      onClick={() => onChange(item.key)}
      className={cn(
        "mb-0.5 flex w-full items-center justify-between rounded-[6px] px-3.5 py-2.5 text-left text-[12px]",
        active
          ? "border border-sz-n-300 bg-white font-semibold text-sz-n-900"
          : "text-sz-n-600 hover:bg-sz-n-100"
      )}
    >
      {item.label}
    </button>
  )
}
