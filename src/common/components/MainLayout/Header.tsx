import BrandAvatar from "@/common/components/ProfileAvatar/BrandAvatar"
import { useMarketStore } from "@/common/stores/useMarketStore"
import { getMenuTypeByRole, type Role } from "@/common/types/role"
import NotificationBell from "@/features/home/components/NotificationBell/NotificationBell"
import { BASIC_INFO_QUERY_KEYS } from "@/features/storeManagement/constants/queryKeys"
import { basicInfoService } from "@/features/storeManagement/services/basicInfoService"
import { SuspensionChip } from "@/features/suspension"
import { cn } from "@/lib/utils"
import { useQuery } from "@tanstack/react-query"
import { useEffect, useRef, useState } from "react"
import { HEADER_HEIGHT } from "./config"

interface HeaderProps {
  /** 상위 메뉴명 (예: 상품 관리) */
  title?: string
  /** 하위 화면명 (예: 상품 등록) */
  subtitle?: string
  isSidebarOpen: boolean
  onToggleSidebar: () => void
  onLogout: () => void
}

/**
 * 파트너센터 탑바 — 시안 `.top`. 사이드바 **우측에만** 걸친다(높이 56px).
 *
 * 오른쪽 = 알림 · 세로선 · [브랜드 프로필 이미지 28px 원 + 브랜드명 ▾] 한 묶음(Y-16 · DS v1.4
 * 「파트너센터 적용 규칙」 1). 「활성」 칩은 없고 이용 정지 중에만 이름 뒤 「정지」 칩.
 * 브랜드명 ▾를 누르면 브랜드 메뉴 = 머리(브랜드명 · 로그인 이메일) + [로그아웃] 두 줄만(12.13 대표 ·
 * 사용 가이드 줄은 두지 않는다).
 *
 * 로고는 여기가 아니라 사이드바 상단(`.side-brand`)에 있다.
 */
export default function Header(props: HeaderProps) {
  const { title, subtitle, isSidebarOpen, onToggleSidebar, onLogout } = props
  const { role } = useMarketStore()

  return (
    <header
      className="flex shrink-0 items-center justify-between gap-3 border-b border-sz-n-200 bg-white px-6"
      style={{ height: `${HEADER_HEIGHT}px` }}
    >
      <div className="flex min-w-0 items-center gap-2.5">
        {/* 시안엔 없는 버튼이지만 사이드바 접기는 기존 기능이라 유지한다 */}
        <button
          type="button"
          onClick={onToggleSidebar}
          className="-ml-2 shrink-0 cursor-pointer rounded-[6px] p-1.5 text-sz-n-500 transition-colors hover:bg-sz-n-100 hover:text-sz-n-700"
          aria-label={isSidebarOpen ? "사이드바 접기" : "사이드바 펼치기"}
        >
          <svg
            className="h-4 w-4"
            fill="none"
            stroke="currentColor"
            viewBox="0 0 24 24"
          >
            <path
              strokeLinecap="round"
              strokeLinejoin="round"
              strokeWidth={2}
              d="M4 6h16M4 12h16M4 18h16"
            />
          </svg>
        </button>

        {/* 시안 `.crumb` — 16px/600 + 하위 화면은 12px 회색 */}
        <div className="min-w-0 truncate text-[16px] font-semibold text-sz-n-900">
          {title}
          {subtitle && (
            <span className="ml-1.5 text-[12px] font-normal text-sz-n-500">
              › {subtitle}
            </span>
          )}
        </div>
      </div>

      {/* 시안 `.top-r.tr2` — gap 12 */}
      <div className="flex shrink-0 items-center gap-3">
        {/* 알림함은 브랜드 전용 API다 */}
        <NotificationBell
          enabled={getMenuTypeByRole(role as Role) === "SELLER"}
        />
        {/* 시안 `.tdiv` */}
        <span className="h-[18px] w-px bg-sz-n-200" aria-hidden />
        <BrandMenu
          isSeller={getMenuTypeByRole(role as Role) === "SELLER"}
          onLogout={onLogout}
        />
      </div>
    </header>
  )
}

/** 시안 `.pf` + `.pmenu` — 브랜드 프로필 버튼과 브랜드 메뉴 */
function BrandMenu(props: { isSeller: boolean; onLogout: () => void }) {
  const { isSeller, onLogout } = props
  const { market } = useMarketStore()
  const [open, setOpen] = useState(false)
  const rootRef = useRef<HTMLDivElement>(null)

  /*
    머리 둘째 줄 = 로그인 이메일. 마켓 응답(`/seller/markets/me`)에는 이메일이 없어서
    기본정보 관리 계정 탭과 같은 응답(`/seller/basic-info/account`)을 같은 캐시 키로 읽는다.
    메뉴를 처음 열 때 한 번만 부른다 — 실패하면 이메일 줄을 비운다.
  */
  const { data: account } = useQuery({
    queryKey: [BASIC_INFO_QUERY_KEYS.ACCOUNT],
    queryFn: basicInfoService.getAccountInfo,
    enabled: isSeller && open,
    staleTime: 5 * 60_000,
    retry: false,
  })

  useEffect(() => {
    if (!open) return
    const onPointerDown = (event: MouseEvent) => {
      if (!rootRef.current?.contains(event.target as Node)) setOpen(false)
    }
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") setOpen(false)
    }
    document.addEventListener("mousedown", onPointerDown)
    document.addEventListener("keydown", onKeyDown)
    return () => {
      document.removeEventListener("mousedown", onPointerDown)
      document.removeEventListener("keydown", onKeyDown)
    }
  }, [open])

  const marketName = market?.marketName ?? ""

  return (
    <div ref={rootRef} className="relative">
      <button
        type="button"
        aria-haspopup="menu"
        aria-expanded={open}
        onClick={() => setOpen(prev => !prev)}
        className={cn(
          "inline-flex h-[34px] cursor-pointer items-center gap-2 rounded-[6px] pr-2 pl-[3px] text-[13px] font-medium text-sz-n-900 hover:bg-sz-n-100",
          open && "bg-sz-n-100"
        )}
      >
        {/* 18 기본정보에서 올린 브랜드 프로필 이미지 — 없으면 회색 원 + 가게 모양 */}
        <BrandAvatar src={market?.marketImageUrl} size={28} />
        {marketName && (
          <span className="max-w-[200px] truncate">{marketName}</span>
        )}
        {/* 정지 중이면 이름 뒤 「정지」 칩(ui-partner-15) — 정지가 아니면 아무것도 그리지 않는다 */}
        <SuspensionChip />
        <svg
          viewBox="0 0 12 12"
          aria-hidden
          className={cn(
            "h-3 w-3 shrink-0 text-sz-n-400 transition-transform",
            open && "rotate-180"
          )}
        >
          <path
            d="M3 4.5 6 7.5 9 4.5"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.5"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>
      </button>

      {open && (
        <div
          role="menu"
          className="absolute top-[42px] right-0 z-30 w-[232px] rounded-[8px] border border-sz-n-200 bg-white py-1.5 text-left shadow-[0_8px_24px_rgba(26,27,31,0.10)]"
        >
          <div className="border-b border-sz-n-100 px-3.5 pt-2.5 pb-3">
            <b className="block truncate text-[13px] font-semibold text-sz-n-900">
              {marketName}
            </b>
            {account?.loginEmail && (
              <span className="mt-[3px] block truncate text-[11px] text-sz-n-500">
                {account.loginEmail}
              </span>
            )}
          </div>
          <div className="py-1">
            <button
              type="button"
              role="menuitem"
              onClick={() => {
                setOpen(false)
                onLogout()
              }}
              className="flex w-full cursor-pointer items-center px-3.5 py-2 text-[13px] text-sz-n-600 hover:bg-sz-n-50"
            >
              로그아웃
            </button>
          </div>
        </div>
      )}
    </div>
  )
}
