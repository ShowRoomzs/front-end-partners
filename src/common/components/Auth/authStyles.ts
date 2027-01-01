import { cn } from "@/lib/utils"

/*
  로그인 · 입점 신청 · 온보딩의 입력칸(시안 02 · 03 `.inp` · AK-63) — 44px · 14px · 좌우 14px · 8px 라운드.
  포커스는 디자인시스템 입력칸과 같다(accent-500 테두리 + 3px accent-50 링). 텍스트/셀렉트 등 auth 화면의
  모든 컨트롤이 공유한다.
*/
export const authInputClass = (hasError?: boolean, extra?: string) =>
  cn(
    "h-11 w-full rounded-[8px] border bg-white px-3.5 text-[14px] text-sz-n-900 outline-none data-[size=default]:h-11",
    "placeholder:text-sz-n-400 transition-[color,box-shadow,border-color]",
    "disabled:cursor-not-allowed disabled:border-sz-n-200 disabled:bg-sz-n-100 disabled:text-sz-n-400",
    hasError
      ? "border-sz-danger-text focus:border-sz-danger-text focus:ring-[3px] focus:ring-sz-danger-bg"
      : "border-sz-n-300 hover:enabled:border-sz-n-400 focus:border-sz-accent-500 focus:ring-[3px] focus:ring-sz-accent-50",
    extra
  )

/** 가입 셀렉트의 채운 삼각형(시안 02 `select.inp`) */
export const AUTH_SELECT_ARROW_STYLE = {
  backgroundImage:
    "url(\"data:image/svg+xml;charset=UTF-8,%3Csvg xmlns='http://www.w3.org/2000/svg' width='10' height='6'%3E%3Cpath d='M0 0L5 6L10 0Z' fill='%237B7F89'/%3E%3C/svg%3E\")",
  backgroundRepeat: "no-repeat",
  backgroundPosition: "right 12px center",
}

/** 주 버튼(시안 `.btn-primary`) — 46px · 인디고. 비활성은 회색, 보내는 중은 인디고 그대로 */
export const authPrimaryButtonClass = (state?: {
  disabled?: boolean
  loading?: boolean
}) =>
  cn(
    "flex h-[46px] items-center justify-center gap-2 rounded-[8px] border px-5 text-[14px] font-semibold transition-colors",
    "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-sz-accent-500",
    state?.loading
      ? "cursor-progress border-sz-auth-action bg-sz-auth-action text-white"
      : state?.disabled
        ? "cursor-not-allowed border-sz-n-200 bg-sz-n-100 text-sz-n-400"
        : "border-sz-auth-action bg-sz-auth-action text-white hover:border-sz-auth-action-hover hover:bg-sz-auth-action-hover"
  )
