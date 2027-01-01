import type { ReactNode } from "react"
import { cn } from "@/lib/utils"
import logoUrl from "@/common/assets/logo.svg"

type AuthShellProps = {
  /** login = 흰 바탕 · 화면 가운데 · 400px · 카드 없음 / panel = 연회색 바탕 + 흰 카드 520px(입점 신청 · 온보딩) */
  variant: "login" | "panel"
  /** 워드마크 아래 서피스 캡션 (예: "브랜드 파트너센터") */
  subtitle?: string
  /** 보내는 중 — 화면 전체를 흐리게(시안 02 D `.is-disabled`) */
  disabled?: boolean
  children: ReactNode
}

// 로그인 · 입점 신청 · 온보딩 공통 셸(시안 02 rev.8 · 03 rev.13 · AK-63).
export function AuthShell({
  variant,
  subtitle,
  disabled = false,
  children,
}: AuthShellProps) {
  const isPanel = variant === "panel"
  return (
    <div
      className={cn(
        "flex min-h-screen w-full justify-center px-4",
        isPanel ? "items-start bg-sz-n-50" : "items-center bg-white"
      )}
    >
      <div
        className={cn(
          "w-full",
          isPanel ? "max-w-[520px] py-16" : "max-w-[400px] pb-5 pt-6",
          disabled && "pointer-events-none opacity-55"
        )}
      >
        <div className="mb-7 text-center">
          <img
            src={logoUrl}
            alt="SHOWROOMZ"
            className={cn("mx-auto w-auto", isPanel ? "h-[18px]" : "h-5")}
          />
          {subtitle && (
            <p className="mt-2 text-[12px] text-sz-n-500">{subtitle}</p>
          )}
        </div>
        {isPanel ? (
          <div className="rounded-[12px] border border-sz-n-200 bg-white p-8 max-sm:p-5">
            {children}
          </div>
        ) : (
          children
        )}
      </div>
    </div>
  )
}

/** 카드 맨 위 제목(시안 `.h`) */
export function AuthTitle(props: { children: ReactNode; className?: string }) {
  return (
    <h1
      className={cn(
        "m-0 mb-6 break-keep text-[22px] font-bold leading-[1.35] tracking-[-0.3px] text-sz-n-900",
        props.className
      )}
    >
      {props.children}
    </h1>
  )
}

/** 카드 안 묶음 제목(시안 `.sec-t`) */
export function AuthSectionTitle({ children }: { children: ReactNode }) {
  return (
    <h2 className="m-0 mb-4 text-[15px] font-semibold text-sz-n-900">
      {children}
    </h2>
  )
}

/** 묶음 사이 구분선(시안 `.divider`) */
export function AuthDivider() {
  return <div className="my-7 h-px bg-sz-n-200" />
}
