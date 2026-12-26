import { formatMonthDay } from "@/features/contracts/utils/datetime"
import { cn } from "@/lib/utils"

interface SignatureBoxesProps {
  brandName: string
  creatorName: string
  brandSignedAt: string | null
  creatorSignedAt: string | null
  /** 아직 서명하지 않은 내 칸 · 상대 칸의 글 */
  brandPending: string
  creatorPending: string
}

/**
 * 패널 서명 칸 2개(시안 `.ck-sign`) — 내 칸(브랜드)이 왼쪽이고 남아 있으면 액센트, 끝난 칸은 초록.
 * 서명 버튼은 없다 — 전자서명 링크를 우리가 갖지 못한다.
 */
export default function SignatureBoxes(props: SignatureBoxesProps) {
  return (
    <div className="mt-3 grid grid-cols-2 gap-2">
      <SignBox
        mine
        who="브랜드(나)"
        name={props.brandName}
        signedAt={props.brandSignedAt}
        pending={props.brandPending}
      />
      <SignBox
        who="인플루언서"
        name={props.creatorName}
        signedAt={props.creatorSignedAt}
        pending={props.creatorPending}
      />
    </div>
  )
}

function SignBox(props: {
  mine?: boolean
  who: string
  name: string
  signedAt: string | null
  pending: string
}) {
  const { mine = false, who, name, signedAt, pending } = props
  return (
    <div
      className={cn(
        "flex min-w-0 flex-col rounded-[6px] border px-3 py-2.5 leading-[1.45]",
        signedAt
          ? "border-transparent bg-sz-success-bg"
          : mine
            ? "border-sz-accent-100 bg-sz-accent-50"
            : "border-sz-n-200"
      )}
    >
      <span className="text-[11px] text-sz-n-500">{who}</span>
      <b className="truncate text-[12px] font-semibold text-sz-n-900">{name}</b>
      <span
        className={cn(
          "break-keep text-[11px] tabular-nums",
          signedAt
            ? "font-semibold text-sz-success-text"
            : mine
              ? "font-semibold text-sz-accent-600"
              : "text-sz-n-900"
        )}
      >
        {signedAt ? `✓ 서명 완료 · ${formatMonthDay(signedAt)}` : pending}
      </span>
    </div>
  )
}
