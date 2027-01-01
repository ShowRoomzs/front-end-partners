import Btn from "@/features/contracts/components/shared/Btn"
import {
  SuspensionBlockedTip,
  useAccountSuspension,
} from "@/features/suspension"
import { cn } from "@/lib/utils"

/** 시안 `.sx-off` — 테두리 한 줄 + [새 링크 만들기](P3k 보내기 · P3l 미리보기). 버튼이 없으면 글만(P3g) */
export default function ClosedLinkNotice(props: {
  text: string
  onOpenNew?: () => void
  isPending?: boolean
  className?: string
}) {
  const { text, onOpenNew, isPending = false, className } = props
  const { isSuspended } = useAccountSuspension()
  return (
    <div
      role="status"
      className={cn(
        "flex items-center gap-2.5 rounded-[6px] border border-sz-n-200 px-2.5 py-2 text-[12px] leading-[1.5] text-sz-n-900",
        className
      )}
    >
      <span className="min-w-0 flex-1">{text}</span>
      {onOpenNew && (
        <SuspensionBlockedTip blocked={isSuspended}>
          <Btn
            className="h-7 shrink-0 px-2.5 text-[11px]"
            disabled={isSuspended}
            isLoading={isPending}
            onClick={onOpenNew}
          >
            새 링크 만들기
          </Btn>
        </SuspensionBlockedTip>
      )}
    </div>
  )
}
