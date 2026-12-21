import type { MenuConfig } from "@/common/types/menu"

/**
 * 파트너센터 GNB — 번호 매겨진 flat 12항목(DS v1.4 「사이드바 GNB」 · 확정값 · 추가 · 삭제 · 재배열 불가).
 * 홈 · 상품 관리 · 제안 · 연결·소통 · 계약 관리 · 공구 관리 · 판매 관리 · 반품·교환 관리 · 정산 관리 ·
 * 성과 관리 · 문의 관리 · 기본정보 관리. 아코디언(그룹 + 펼침 하위메뉴)을 쓰지 않는다.
 *
 * 하위 화면이 여러 개인 메뉴(정산 · 문의)도 여기서는 항목 하나로 두고, 누르면 대표 화면으로 바로
 * 이동한다(`path`). 판매 관리와 반품·교환 관리는 12.11부터 별도 메뉴다(화면 위 1차 탭 없앰).
 *
 * `matchPaths`는 "누르면 갈 곳"과 "활성으로 칠할 범위"를 분리한다 — 예를 들어 상품 관리는
 * 목록으로 이동하지만 등록 · 수정 화면에서도 활성이어야 한다.
 *
 * 번호는 Sidebar가 배열 순서로 매기므로(`index + 1`) 이 배열의 순서가 곧 화면의 #1~#12다.
 */
export const SELLER_MENU: MenuConfig = {
  menuType: "SELLER",
  groups: [
    { id: "home", label: "홈", path: "/" },
    {
      id: "product",
      label: "상품 관리",
      path: "/product/list",
      // 등록·수정 화면에서도 이 메뉴가 활성으로 남아야 한다
      matchPaths: ["/product"],
    },
    {
      // 03a 제안(ui-partner-05c) — 화면이 생기기 전까지 라우트는 「준비 중」 자리다
      id: "proposals",
      label: "제안",
      path: "/proposals",
    },
    { id: "connections", label: "연결·소통", path: "/connections" },
    {
      id: "contract",
      label: "계약 관리",
      path: "/contract",
      // 작성·계약서 화면(/contract/:id)에서도 이 메뉴가 활성으로 남아야 한다
      matchPaths: ["/contract"],
    },
    {
      id: "groupbuy",
      label: "공구 관리",
      path: "/group-buy",
      // 상세(/group-buy/:id)에서도 이 메뉴가 활성으로 남아야 한다
      matchPaths: ["/group-buy"],
    },
    { id: "sales", label: "판매 관리", path: "/sales/orders" },
    { id: "claims", label: "반품·교환 관리", path: "/sales/claims" },
    {
      id: "settlement",
      label: "정산 관리",
      path: "/settlement/history",
      matchPaths: ["/settlement"],
    },
    { id: "performance", label: "성과 관리", path: "/performance" },
    {
      id: "inquiry",
      label: "문의 관리",
      // 하위 화면 중 유일하게 구현된 상품 문의 목록이 대표 화면이다
      path: "/inquiry/product",
      // 답변 템플릿(/inquiry/template)까지 이 메뉴가 대표한다
      matchPaths: ["/inquiry"],
    },
    { id: "store", label: "기본정보 관리", path: "/store/basic" },
  ],
}

export const CREATOR_MENU: MenuConfig = {
  menuType: "CREATOR",
  groups: [
    {
      id: "showroom",
      label: "쇼룸관리",
      children: [
        {
          id: "showroom-basic",
          label: "기본정보 관리",
          path: "/showroom/basic",
        },
      ],
    },
    {
      id: "analytics",
      label: "통계/분석",
      children: [
        {
          id: "analytics-visitors",
          label: "방문자 현황",
          path: "/analytics/visitors",
        },
        {
          id: "analytics-conversion",
          label: "상품별 클릭 전환율",
          path: "/analytics/conversion",
        },
        {
          id: "analytics-followers",
          label: "팔로워 추이",
          path: "/analytics/followers",
        },
      ],
    },
    {
      id: "product",
      label: "상품 관리",
      children: [
        {
          id: "creator-product-list",
          label: "상품 목록",
          path: "/product/list",
        },
        {
          id: "creator-product-register",
          label: "상품 등록",
          path: "/product/register",
        },
        {
          id: "product-request",
          label: "상품 등록 요청",
          path: "/product/request",
        },
      ],
    },
    {
      id: "post",
      label: "게시물 관리",
      children: [
        {
          id: "post-list",
          label: "게시물 목록",
          path: "/post/list",
        },
      ],
    },
    {
      id: "lottery",
      label: "쿠폰 관리",
      children: [
        {
          id: "lottery-list",
          label: "추첨 목록",
          path: "/lottery/list",
        },
        {
          id: "lottery-register",
          label: "추첨 등록",
          path: "/lottery/register",
        },
        {
          id: "lottery-winners",
          label: "당첨자 관리",
          path: "/lottery/winners",
        },
      ],
    },
    {
      id: "settlement",
      label: "정산 관리",
      children: [
        {
          id: "creator-settlement-history",
          label: "정산 내역",
          path: "/settlement/history",
        },
        {
          id: "settlement-commission",
          label: "상품별 커미션 내역",
          path: "/settlement/commission",
        },
        {
          id: "creator-settlement-vat",
          label: "부가세 신고 내역",
          path: "/settlement/vat",
        },
      ],
    },
  ],
}

export const COMMON_MENU: MenuConfig = {
  menuType: "COMMON",
  groups: [
    {
      id: "support-bug",
      path: "/support/bug",
      label: "오류 제보",
    },
    {
      id: "support-feature",
      path: "/support/feature",
      label: "기능 제안",
    },
  ],
}
