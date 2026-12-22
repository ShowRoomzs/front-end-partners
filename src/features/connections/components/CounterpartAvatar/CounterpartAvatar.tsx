import { cn } from "@/lib/utils"

interface CounterpartAvatarProps {
  name: string
  imageUrl?: string | null
  /** 운영자 채널은 프로필 이미지가 없고 "SZ" 이니셜을 액센트색으로 채운다 */
  isOperator?: boolean
  className?: string
}

/** 시안 `.cs-avatar` — 기본 38px, 쓰이는 자리마다 className으로 크기만 덮어쓴다 */
export default function CounterpartAvatar(props: CounterpartAvatarProps) {
  const { name, imageUrl, isOperator = false, className } = props

  if (isOperator) {
    return (
      <div
        className={cn(
          "flex h-[38px] w-[38px] shrink-0 items-center justify-center rounded-full bg-sz-accent-500 text-[11px] font-bold text-white",
          className
        )}
      >
        SZ
      </div>
    )
  }

  if (imageUrl) {
    return (
      <img
        src={imageUrl}
        alt={name}
        className={cn(
          "h-[38px] w-[38px] shrink-0 rounded-full object-cover",
          className
        )}
      />
    )
  }

  // 이미지가 없으면 회색 원 + 사람 모양(Z-1 · 소비자 앱 profile-default와 같은 모양)
  return (
    <div
      role="img"
      aria-label={name}
      className={cn(
        "flex h-[38px] w-[38px] shrink-0 items-end justify-center overflow-hidden rounded-full border border-sz-n-200 bg-sz-n-100",
        className
      )}
    >
      <svg viewBox="0 0 28 28" className="h-[78%] w-[78%]" aria-hidden>
        <circle cx="14" cy="10" r="5" fill="var(--color-sz-n-300)" />
        <path
          d="M4 28c0-6 4.5-9.5 10-9.5S24 22 24 28z"
          fill="var(--color-sz-n-300)"
        />
      </svg>
    </div>
  )
}
