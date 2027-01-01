import DefaultAvatar from "@/common/components/ProfileAvatar/DefaultAvatar"
import { cn } from "@/lib/utils"
import { useState } from "react"

interface CounterpartAvatarProps {
  name: string
  imageUrl?: string | null
  className?: string
}

/** 시안 `.cs-avatar` — 기본 38px, 쓰이는 자리마다 className으로 크기만 덮어쓴다 */
export default function CounterpartAvatar(props: CounterpartAvatarProps) {
  const { name, imageUrl, className } = props
  // 깨진 주소도 기본 그림으로 — 주소가 바뀌면 다시 시도한다
  const [failedUrl, setFailedUrl] = useState<string | null>(null)

  if (imageUrl && failedUrl !== imageUrl) {
    return (
      <img
        src={imageUrl}
        alt={name}
        onError={() => setFailedUrl(imageUrl)}
        className={cn(
          "h-[38px] w-[38px] shrink-0 rounded-full object-cover",
          className
        )}
      />
    )
  }

  // 사진이 없거나 못 불러오면 회색 원 + 사람(AK-62)
  return (
    <div
      role="img"
      aria-label={name}
      className={cn("h-[38px] w-[38px] shrink-0 rounded-full", className)}
    >
      <DefaultAvatar kind="creator" />
    </div>
  )
}
