import { holdShortLabel } from "@/features/suspension/utils/format"
import type { SanctionHoldView } from "@/features/suspension/types"
import { cn } from "@/lib/utils"

/**
 * 정지 보류 작은 배지(시안 15 `.szb`) — 공구명 옆에 붙는다.
 * 내 정지는 경고, 상대 사정은 중립(내 조치 없음). 판정은 서버 `hold`를 그대로 따른다.
 */
export default function SanctionHoldBadge(props: {
  hold: SanctionHoldView | null | undefined
}) {
  const { hold } = props
  if (!hold) return null
  return (
    <span
      title={
        hold.kind === "MINE"
          ? "이용 정지 중에는 오픈 승인이 멈춰요 · 풀리면 이어서 진행돼요"
          : undefined
      }
      className={cn(
        "inline-flex h-5 flex-none items-center rounded-[6px] px-[7px] text-[11px] font-medium whitespace-nowrap",
        hold.tone === "WARNING"
          ? "bg-sz-warning-bg text-sz-warning-text"
          : "bg-sz-n-100 text-sz-n-700"
      )}
    >
      {holdShortLabel(hold)}
    </span>
  )
}
