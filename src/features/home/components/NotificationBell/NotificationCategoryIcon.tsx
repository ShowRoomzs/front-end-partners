import type { NotificationItem } from "@/features/home/types"
import type { ReactNode } from "react"

/**
 * 알림 분류 아이콘 — 시안 ui-partner-22 N5 「분류 = 메뉴 9개 · 분류마다 아이콘 하나」.
 * 서버 `category`(NotificationType의 분류 — 「상품」 · 「연결·소통」 …)로 고르고,
 * 모르는 분류(서버에 새로 생긴 유형)는 유형 이름 앞부분으로 고른다.
 */
type CategoryKey =
  | "product"
  | "connection"
  | "contract"
  | "groupBuy"
  | "sales"
  | "settlement"
  | "inquiry"
  | "basicInfo"
  | "account"

const BY_CATEGORY: Record<string, CategoryKey> = {
  상품: "product",
  연결: "connection",
  "연결·소통": "connection",
  계약: "contract",
  공구: "groupBuy",
  판매: "sales",
  주문: "sales",
  "반품·교환": "sales",
  정산: "settlement",
  문의: "inquiry",
  기본정보: "basicInfo",
  계정: "account",
  // 약관 변경 · 변경 취소(22 N5는 계정에 둔다)
  서비스: "account",
}

const BY_TYPE_PREFIX: Array<[string, CategoryKey]> = [
  ["PRODUCT_", "product"],
  ["CONNECTION_", "connection"],
  ["PROPOSAL_", "connection"],
  ["OPERATOR_", "connection"],
  ["CONTRACT_", "contract"],
  ["COUNTERPARTY_", "contract"],
  ["GROUP_BUY_", "groupBuy"],
  ["ORDER_", "sales"],
  ["CANCEL_", "sales"],
  ["CLAIM_", "sales"],
  ["RETURN_", "sales"],
  ["TRACKING_", "sales"],
  ["SETTLEMENT_", "settlement"],
  ["ADJUSTMENT_", "settlement"],
  ["CLAWBACK_", "settlement"],
  ["TAX_INVOICE_", "settlement"],
  ["CASH_RECEIPT_", "settlement"],
  ["INQUIRY_", "inquiry"],
  ["CHANGE_REQUEST_", "basicInfo"],
  ["WITHDRAWAL_", "basicInfo"],
  ["ACCOUNT_", "account"],
  ["TERMS_", "account"],
]

function categoryKey(item: Pick<NotificationItem, "category" | "type">) {
  const byCategory = BY_CATEGORY[item.category?.trim() ?? ""]
  if (byCategory) return byCategory
  const type = item.type ?? ""
  return BY_TYPE_PREFIX.find(([prefix]) => type.startsWith(prefix))?.[1]
}

/** 시안 `.nd-ic svg` 경로 그대로(viewBox 24 · 선 1.8) */
const PATHS: Record<CategoryKey, ReactNode> = {
  product: (
    <>
      <path d="M4 8l8-4 8 4v8l-8 4-8-4z" />
      <path d="M4 8l8 4 8-4M12 12v8" />
    </>
  ),
  connection: (
    <>
      <path d="M10 14a4 4 0 0 0 5.7 0l3-3a4 4 0 0 0-5.7-5.7l-1 1" />
      <path d="M14 10a4 4 0 0 0-5.7 0l-3 3a4 4 0 0 0 5.7 5.7l1-1" />
    </>
  ),
  contract: (
    <>
      <path d="M7 3h7l4 4v14H7z" />
      <path d="M14 3v4h4M10 12h5M10 16h5" />
    </>
  ),
  groupBuy: (
    <>
      <path d="M5 8h14l-1 12H6z" />
      <path d="M9 8a3 3 0 0 1 6 0" />
    </>
  ),
  sales: (
    <>
      <path d="M3 7h11v9H3z" />
      <path d="M14 10h4l3 3v3h-7z" />
      <circle cx="7" cy="18" r="1.6" />
      <circle cx="17" cy="18" r="1.6" />
    </>
  ),
  settlement: (
    <>
      <circle cx="12" cy="12" r="8" />
      <path d="M8.5 9l1.8 6 1.7-4.5 1.7 4.5 1.8-6M8 12h8" />
    </>
  ),
  inquiry: <path d="M21 12a8 8 0 0 1-11.6 7.1L4 20l1-4.6A8 8 0 1 1 21 12z" />,
  basicInfo: (
    <>
      <path d="M4 20V6l8-3 8 3v14" />
      <path d="M9 20v-5h6v5M9 9h.01M15 9h.01M9 12h.01M15 12h.01" />
    </>
  ),
  account: (
    <>
      <path d="M12 3l8 3v6c0 4.5-3.2 8-8 9-4.8-1-8-4.5-8-9V6z" />
      <path d="M12 9v4M12 16h.01" />
    </>
  ),
}

/** 모르는 분류 — 종 모양 */
const FALLBACK = (
  <>
    <path d="M18 8a6 6 0 0 0-12 0c0 7-3 9-3 9h18s-3-2-3-9" />
    <path d="M13.73 21a2 2 0 0 1-3.46 0" />
  </>
)

export default function NotificationCategoryIcon(props: {
  item: Pick<NotificationItem, "category" | "type">
}) {
  const key = categoryKey(props.item)
  return (
    <svg
      viewBox="0 0 24 24"
      width="16"
      height="16"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden
    >
      {key ? PATHS[key] : FALLBACK}
    </svg>
  )
}
