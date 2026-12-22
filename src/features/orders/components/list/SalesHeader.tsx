import { ORDER_LIST_PATH } from "@/features/orders/constants/params"
import type { OrderSummaryResponse, OrderTab } from "@/features/orders/types"
import { cn } from "@/lib/utils"
import { useNavigate } from "react-router-dom"
import { GuideButton } from "@/features/guide"

/**
 * 처리 대기 바 3칸(10a rev.7 · 12.11 대표 확정) — 「지금 내가 처리해야 할 게 몇 건인가」(§34-2).
 * 누르면 그 일을 하는 탭으로 간다. 「입고 확인 · 재발송」은 반품·교환 관리(사이드바 별도 메뉴)로 옮겼다.
 */
const QUICK_ITEMS: Array<{
  key: "prepareStart" | "invoiceRegister" | "deliveryIssue"
  label: string
  tab: OrderTab
}> = [
  { key: "prepareStart", label: "준비 시작", tab: "NEW" },
  { key: "invoiceRegister", label: "송장 등록", tab: "PREPARING" },
  { key: "deliveryIssue", label: "배송 이상", tab: "SHIPPING" },
]

/**
 * 판매 관리 상단 — 제목 · 처리 대기 바. 판매 관리와 반품·교환 관리는 사이드바 별도 메뉴라
 * 화면 위 1차 탭(주문 관리 ｜ 반품·교환 관리)은 두지 않는다(12.11 사이드바 분리).
 * 처리 대기 바는 검색 조건과 무관한 **전체 기준**이라 검색 결과가 없어도 숫자가 남는다(A5).
 */
export default function SalesHeader(props: {
  summary: OrderSummaryResponse | undefined
  /** 같은 화면 안에서 탭만 바꿀 때 — 없으면 주소로 이동한다 */
  onSelectTab?: (tab: OrderTab) => void
}) {
  const { summary, onSelectTab } = props
  const navigate = useNavigate()

  const handleQuick = (tab: OrderTab) => {
    if (onSelectTab) {
      onSelectTab(tab)
      return
    }
    navigate(`${ORDER_LIST_PATH}?tab=${tab}`)
  }

  return (
    <>
      <div className="mb-4 flex shrink-0 items-end justify-between gap-4">
        <div className="min-w-0">
          <h1 className="text-[20px] font-semibold text-sz-n-900">판매 관리</h1>
          <p className="mt-0.5 text-[12px] text-sz-n-600">
            공구 주문의 준비 · 배송 · 취소를 처리해요.
          </p>
        </div>
        <GuideButton />
      </div>

      <div className="mb-4 flex shrink-0 overflow-hidden rounded-[8px] border border-sz-n-200 bg-white">
        {QUICK_ITEMS.map(item => {
          const count = summary?.actionBar[item.key] ?? 0
          const isOn = count > 0
          return (
            <button
              key={item.key}
              type="button"
              onClick={() => handleQuick(item.tab)}
              className={cn(
                "flex-1 cursor-pointer border-r border-sz-n-100 px-4 py-3 text-left last:border-r-0",
                isOn ? "bg-sz-accent-50" : "hover:bg-sz-n-50"
              )}
            >
              <div
                className={cn(
                  "text-[20px] font-semibold leading-[1.2] tabular-nums",
                  isOn ? "text-sz-accent-600" : "text-sz-n-400"
                )}
              >
                {count}
              </div>
              <div
                className={cn(
                  "mt-[3px] text-[11px]",
                  isOn ? "font-medium text-sz-accent-600" : "text-sz-n-600"
                )}
              >
                {item.label}
              </div>
            </button>
          )
        })}
      </div>
    </>
  )
}
