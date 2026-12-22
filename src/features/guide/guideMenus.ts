import type { GuideMenuKey } from "./types"

/**
 * 메뉴 키 ↔ 대표 화면 경로(시안 21 U1 「사이드바 메뉴의 대표 화면마다」).
 *
 * 경로는 **정확히 같을 때만** 맞춘다 — 상품 등록 · 계약서 · 공구 상세 · 정산 상세 · 문의 상세처럼
 * 하위 경로는 제목이 바뀌는 화면이라 [사용 가이드]를 두지 않는다(1220 1-1 「여는 곳」).
 * 메뉴 경로(`common/constants/menu.ts`의 SELLER_MENU)가 바뀌면 여기도 같이 고친다.
 *
 * 문구 · 사진(guideContent · assets)은 모달을 열 때 불러오므로 이 파일은 작게 둔다.
 */
export const GUIDE_MENU_PATHS: Record<GuideMenuKey, ReadonlyArray<string>> = {
  home: ["/"],
  product: ["/product/list"],
  proposal: ["/proposals"],
  conn: ["/connections"],
  contract: ["/contract"],
  groupbuy: ["/group-buy"],
  order: ["/sales/orders"],
  claim: ["/sales/claims"],
  settle: ["/settlement/history"],
  perf: ["/performance"],
  inq: ["/inquiry/product"],
  info: ["/store/basic"],
}

const normalize = (pathname: string) =>
  pathname.length > 1 ? pathname.replace(/\/+$/, "") : pathname

/** 지금 경로의 가이드 메뉴 — 대표 화면이 아니면 null */
export function getGuideMenuKey(pathname: string): GuideMenuKey | null {
  const path = normalize(pathname)
  for (const [key, paths] of Object.entries(GUIDE_MENU_PATHS)) {
    if (paths.includes(path)) return key as GuideMenuKey
  }
  return null
}
