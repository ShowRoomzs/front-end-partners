import { useLocation } from "react-router-dom"
import { useMarketStore } from "@/common/stores/useMarketStore"
import { getMenuTypeByRole, type Role } from "@/common/types/role"
import { getGuideMenuKey } from "../guideMenus"
import type { GuideMenuKey } from "../types"

/**
 * 지금 화면에 붙일 가이드 메뉴 키. 브랜드(SELLER) 메뉴의 대표 화면에서만 값이 있다 —
 * 크리에이터 메뉴는 같은 경로(/product/list 등)를 써도 가이드가 없다.
 */
export function useGuideMenu(): GuideMenuKey | null {
  const { pathname } = useLocation()
  const role = useMarketStore(state => state.role)
  if (getMenuTypeByRole(role as Role) !== "SELLER") return null
  return getGuideMenuKey(pathname)
}
