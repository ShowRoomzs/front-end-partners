import { useMemo, useState, useEffect, useCallback } from "react"
import { Outlet, useLocation, useNavigate } from "react-router-dom"
import Header from "./Header"

import { SIDEBAR_WIDTH } from "../Sidebar/config"
import { SIDEBAR_STORAGE_KEY } from "./config"
import Sidebar from "@/common/components/Sidebar/Sidebar"
import { COMMON_MENU, CREATOR_MENU, SELLER_MENU } from "@/common/constants/menu"
import { getMenuTypeByRole, type Role } from "@/common/types/role"
import type { MenuItem } from "@/common/types/menu"
import { removeAuthCookie } from "@/common/lib/cookie"
import { COOKIE_NAME } from "@/common/constants/cookie"
import { useMarketStore } from "@/common/stores/useMarketStore"
import { useGetThreadSummary } from "@/features/connections/hooks/useGetThreadSummary"
import { useGetContractSummary } from "@/features/contracts/hooks/useContractQueries"
import { useGetGroupBuySummary } from "@/features/groupBuy/hooks/useGroupBuyQueries"
import { useGetOrderSummary } from "@/features/orders/hooks/useOrderQueries"
import { useGetClaimSummary } from "@/features/claims/hooks/useClaimQueries"
import { useGetSettlementSummary } from "@/features/settlement/hooks/useSettlementQueries"
import { useGetSellerBadges } from "@/features/home/hooks/useHomeQueries"
import { SuspensionBanner } from "@/features/suspension"
import { GuideButton } from "@/features/guide"

/**
 * 메뉴에는 없지만 브레드크럼 하위 이름이 필요한 화면들.
 *
 * 목록에서만 들어갈 수 있는 화면(상품 등록·수정 등)은 GNB 항목이 아니라서
 * 메뉴 탐색으로는 이름을 못 찾는다. 접두사가 긴 것부터 검사한다.
 */
const SUB_PAGE_LABELS: Array<{ prefix: string; label: string }> = [
  { prefix: "/product/register", label: "상품 등록" },
  { prefix: "/product/edit", label: "상품 수정" },
  // 목록(/inquiry/product)은 걸리지 않게 끝에 슬래시를 둔다
  { prefix: "/inquiry/product/", label: "상품 문의 상세" },
  // 기본값 — 작성 모드면 화면이 usePageSubtitle로 「계약 작성」으로 바꾼다
  { prefix: "/contract/", label: "계약서" },
  { prefix: "/settlement/history/", label: "정산 상세" },
]

/**
 * 셸이 H1을 그리지 않는 경로 — 화면이 제목을 직접 그린다.
 *
 * 메뉴 라벨과 화면 제목이 다르거나(문의 관리 → `상품 문의`), 제목 아래 설명 줄이
 * 필요한 화면들이다. 셸에는 설명 슬롯이 없어서 화면이 `page-h`를 통째로 가져간다.
 */
const SELF_TITLED_PREFIXES = [
  "/inquiry/product",
  "/product/list",
  "/contract",
  "/group-buy",
  "/",
  "/performance",
  "/sales/orders",
  "/sales/claims",
  "/settlement/history",
  // 기본정보 관리는 제목 + 설명 줄을 직접 그린다
  "/store/basic",
  // 자리표시 화면(ComingSoonPage)은 제목을 직접 그린다 — 셸 H1과 겹치지 않게 뺀다
  "/product/request",
  "/showroom",
  "/analytics",
  "/post",
  "/lottery",
  "/settlement/vat",
  "/settlement/commission",
  "/support",
  // 03a 제안 — 화면이 생기기 전 자리표시(ComingSoonPage)가 제목을 그린다
  "/proposals",
]

/**
 * 셸의 여백·제목·스크롤을 화면이 직접 가져가는 경로들.
 *
 * 연결·소통처럼 좌우 2패널이 화면 끝까지 꽉 차고 **내부 영역만 각자 스크롤**되는
 * 화면은 셸이 `p-6`·`overflow-auto`를 걸면 구조가 깨진다.
 */
const FULL_BLEED_PREFIXES = ["/connections"]

export default function MainLayout() {
  const navigate = useNavigate()
  const { role, clear } = useMarketStore()

  const getInitialSidebarState = () => {
    const stored = localStorage.getItem(SIDEBAR_STORAGE_KEY)
    return stored === null ? true : stored === "true"
  }
  const [isSidebarOpen, setIsSidebarOpen] = useState(getInitialSidebarState)
  // 화면이 상태를 보고 올리는 crumb(usePageSubtitle) — 경로표보다 우선한다
  const [subtitleOverride, setSubtitle] = useState<string | null>(null)
  const outletContext = useMemo(() => ({ setSubtitle }), [])
  const menuType = getMenuTypeByRole(role as Role)
  const location = useLocation()

  useEffect(() => {
    localStorage.setItem(SIDEBAR_STORAGE_KEY, String(isSidebarOpen))
  }, [isSidebarOpen])

  const menus = useMemo(() => {
    const roleMenu = menuType === "SELLER" ? SELLER_MENU : CREATOR_MENU
    return [roleMenu, COMMON_MENU]
  }, [menuType])

  const flattenMenus = useMemo(() => menus.flatMap(m => m.groups), [menus])

  const handleLogout = useCallback(() => {
    removeAuthCookie(COOKIE_NAME.ACCESS_TOKEN)
    removeAuthCookie(COOKIE_NAME.REFRESH_TOKEN)
    clear()
    navigate("/")
  }, [clear, navigate])

  /** 시안 `.crumb` — "상위 메뉴 › 하위 화면" */
  const breadcrumb = useMemo(() => {
    const matches = (item: MenuItem) =>
      (item.matchPaths ?? [item.path]).some(
        path =>
          Boolean(path) &&
          (location.pathname === path ||
            location.pathname.startsWith(`${path}/`))
      )

    const findLabel = (items: Array<MenuItem>): string | undefined => {
      for (const item of items) {
        if (item.children?.length) {
          const childLabel = findLabel(item.children)
          if (childLabel) {
            return childLabel
          }
          continue
        }
        if (matches(item)) {
          return item.label
        }
      }
    }

    return {
      title: findLabel(flattenMenus),
      subtitle:
        subtitleOverride ??
        SUB_PAGE_LABELS.find(entry =>
          location.pathname.startsWith(entry.prefix)
        )?.label,
    }
  }, [flattenMenus, location.pathname, subtitleOverride])

  /**
   * 본문 제목(H1)은 메뉴에 있는 화면에서만 셸이 그린다.
   * 등록·수정처럼 자기 제목을 직접 그리는 화면은 여기서 비운다 —
   * 빈 h1을 남기면 태그만 비어 있고 여백은 그대로 먹는다.
   */
  const isFullBleed = FULL_BLEED_PREFIXES.some(
    prefix =>
      location.pathname === prefix || location.pathname.startsWith(`${prefix}/`)
  )

  const isSelfTitled = SELF_TITLED_PREFIXES.some(
    prefix =>
      location.pathname === prefix || location.pathname.startsWith(`${prefix}/`)
  )

  const pageTitle =
    breadcrumb.subtitle || isFullBleed || isSelfTitled
      ? undefined
      : breadcrumb.title

  const { data: threadSummary } = useGetThreadSummary(menuType === "SELLER")
  // 계약 GNB 배지 — 브랜드가 지금 조치해야 하는 건수(검토 반려 + 상대만 서명 완료)
  const { data: contractSummary } = useGetContractSummary(menuType === "SELLER")
  // 공구 GNB 배지 — 서버 summary.actionRequiredCount(물량 확보 · 소명 등 내 차례). 이행 확인은 rev.5에서 폐기
  const { data: groupBuySummary } = useGetGroupBuySummary(menuType === "SELLER")
  /*
    판매 · 반품·교환 GNB 배지의 예비 계산(아래 서버 배지 · 반품·교환 요약을 못 받았을 때만) —
    판매 = 준비 시작 + 송장 등록 + 취소 요청.
    배송 이상(추적 정지·반송)은 브랜드 액션이 없는 건이 섞여 있어 넣지 않는다.
    반품·교환 = 입고 확인 + 재발송(같은 판매 요약 응답의 값).
  */
  const { data: orderSummary } = useGetOrderSummary(menuType === "SELLER")
  const salesActionCount = orderSummary
    ? orderSummary.actionBar.prepareStart +
      orderSummary.actionBar.invoiceRegister +
      orderSummary.tabCounts.CANCEL_REQUESTED
    : 0
  const claimActionCount = orderSummary
    ? orderSummary.actionBar.incomingCheck +
      orderSummary.actionBar.reshipExchange
    : 0
  // 정산 GNB 배지 — 확인할 현금영수증 수를 여기서 읽는다(서버 배지 settlements에는 없다)
  const { data: settlementSummary } = useGetSettlementSummary(
    menuType === "SELLER"
  )
  /*
    GNB 배지 집계(1017 · `GET /v1/seller/badges`) — 실패하면 위 화면별 요약으로 계산한다.
    서버 `sales`에는 반품·교환(회수 대기 + 입고·검수 + 재발송)이 섞여 있다(SellerPendingTaskReader.salesBadge).
    반품·교환 메뉴는 12.11부터 따로라, 반품·교환 요약(`/seller/claims/summary` kpi)으로 그 셋을 빼고
    반품·교환 배지는 브랜드 할 일(입고·검수 + 재발송)만 센다 — 회수 대기는 소비자가 보내는 단계라 홈 처리 대기와 같이 뺀다(Y-18).
    정산은 조정 협의 「내 응답 필요」 + 확인할 현금영수증(홈 처리 대기 정산 칸과 같은 수).
    서버 5fe54620에서도 그대로다(SellerPendingTaskReader.badges — sales에 반품·교환 포함 · settlements = 조정 내 응답만)
    — 서버가 나눠 주면 이 보정을 지운다(두 번 세지 않게).
  */
  const { data: badges } = useGetSellerBadges(menuType === "SELLER")
  const { data: claimSummary } = useGetClaimSummary(menuType === "SELLER")
  const claimKpi = claimSummary?.kpi
  const salesBadge =
    badges && claimKpi
      ? Math.max(
          0,
          badges.sales -
            (claimKpi.collectWait + claimKpi.inspection + claimKpi.reship)
        )
      : salesActionCount
  const claimsBadge = claimKpi
    ? claimKpi.inspection + claimKpi.reship
    : claimActionCount
  const settlementBadge =
    (badges?.settlements ?? settlementSummary?.adjustmentMyTurnCount ?? 0) +
    (settlementSummary?.cashReceiptToConfirmCount ?? 0)

  return (
    <div className="flex h-screen bg-sz-n-50">
      <Sidebar
        menus={menus}
        isOpen={isSidebarOpen}
        badgeCounts={{
          connections: badges?.connections ?? threadSummary?.unreadCount ?? 0,
          contract:
            badges?.contracts ?? contractSummary?.actionRequiredCount ?? 0,
          groupbuy:
            badges?.groupBuys ?? groupBuySummary?.actionRequiredCount ?? 0,
          sales: salesBadge,
          claims: claimsBadge,
          settlement: settlementBadge,
          inquiry: badges?.inquiries ?? 0,
        }}
      />

      <div
        className="flex min-w-0 flex-1 flex-col transition-[margin] duration-300"
        style={{ marginLeft: isSidebarOpen ? 0 : `-${SIDEBAR_WIDTH}px` }}
      >
        <Header
          title={breadcrumb.title}
          subtitle={breadcrumb.subtitle}
          onLogout={handleLogout}
          isSidebarOpen={isSidebarOpen}
          onToggleSidebar={() => setIsSidebarOpen(!isSidebarOpen)}
        />

        <main
          className={`flex min-h-0 flex-1 flex-col ${
            isFullBleed ? "overflow-hidden" : "overflow-auto p-6"
          }`}
        >
          {/* 계정 이용 정지 배너(ui-partner-15 S1) — 정지가 아니거나 조회에 실패하면 그리지 않는다 */}
          {menuType === "SELLER" && !isFullBleed && <SuspensionBanner />}
          {/* 디자인시스템 H1 — 20px/600(bold 아님) */}
          {pageTitle && (
            // 제목 줄 오른쪽 끝 [사용 가이드](시안 21 U1) — 대표 화면이 아니면 버튼이 알아서 빠진다
            <div className="mb-4 flex shrink-0 items-end justify-between gap-3">
              <h1 className="text-[20px] font-semibold text-sz-n-900">
                {pageTitle}
              </h1>
              <GuideButton />
            </div>
          )}
          <Outlet context={outletContext} />
        </main>
      </div>
    </div>
  )
}
