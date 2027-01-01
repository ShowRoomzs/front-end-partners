import { SUSPENSION_COPY } from "@/features/suspension/constants/copy"
import { cn } from "@/lib/utils"
import type { ReactNode } from "react"

const PLACEMENT_CLASS = {
  bottom:
    "top-[calc(100%+8px)] right-0 after:right-[18px] after:bottom-full after:border-b-sz-n-900",
  top: "bottom-[calc(100%+8px)] left-0 after:top-full after:left-[18px] after:border-t-sz-n-900",
  left: "top-1/2 right-[calc(100%+8px)] -translate-y-1/2 after:top-1/2 after:left-full after:-translate-y-1/2 after:border-l-sz-n-900",
} as const

/**
 * 정지로 막힌 버튼의 말풍선 — 시안 ui-partner-15 `.sztw` + `.sztip` · DS v1.4 6 · Y-24.
 *
 * 버튼은 숨기지 않고 `disabled`로 끄고, 이 래퍼로 감싸면 마우스를 올리거나 포커스가 들어올 때
 * 「이용 정지 중에는 이용할 수 없어요」를 띄운다. 자리는 시안을 따른다 — 기본은 버튼 아래 오른쪽 끝(`.sztip`),
 * 화면 맨 아래 버튼은 위(`.up` · S8), 좁은 오른쪽 패널은 왼쪽(`.lf` · S3a).
 * 꺼진 버튼은 마우스 이벤트를 받지 않으므로 바깥 span의 :hover로 연다.
 * `blocked`가 false면 아무것도 감싸지 않는다.
 *
 * 예) <SuspensionBlockedTip blocked={isSuspended}><Btn disabled={isSuspended}>+ 상품 등록</Btn></SuspensionBlockedTip>
 */
export default function SuspensionBlockedTip(props: {
  blocked: boolean
  children: ReactNode
  /** 말풍선 자리 — 시안 `.sztip` · `.sztip.up` · `.sztip.lf` */
  placement?: "bottom" | "top" | "left"
  className?: string
}) {
  const { blocked, children, placement = "bottom", className } = props
  if (!blocked) return <>{children}</>

  return (
    <span
      tabIndex={0}
      aria-label={SUSPENSION_COPY.blockedTooltip}
      className={cn("group relative inline-flex outline-none", className)}
    >
      {children}
      <span
        role="tooltip"
        className={cn(
          "pointer-events-none invisible absolute z-[5] rounded-[6px] bg-sz-n-900 px-2.5 py-1.5 text-[11px] leading-[1.4] font-normal whitespace-nowrap text-white opacity-0 transition-opacity group-hover:visible group-hover:opacity-100 group-focus-visible:visible group-focus-visible:opacity-100",
          "after:absolute after:border-[5px] after:border-transparent after:content-['']",
          PLACEMENT_CLASS[placement]
        )}
      >
        {SUSPENSION_COPY.blockedTooltip}
      </span>
    </span>
  )
}
