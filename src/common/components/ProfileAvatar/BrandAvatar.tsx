import DefaultAvatar from "@/common/components/ProfileAvatar/DefaultAvatar"
import { cn } from "@/lib/utils"
import { useState } from "react"

interface BrandAvatarProps {
  /** 브랜드 프로필 이미지(서버 `marketImageUrl`) — 없거나 못 불러오면 기본 그림 */
  src?: string | null
  /** 지름(px) — 탑바 28 · DS v1.4 「파트너센터 적용 규칙」 1 */
  size?: number
  alt?: string
  className?: string
}

/** 브랜드 프로필 원 — 사진이 있으면 원 안에 꽉 채우고(테두리 n-300), 없으면 기본 가게 그림(AK-62) */
export default function BrandAvatar(props: BrandAvatarProps) {
  const { src, size = 28, alt = "브랜드 프로필 이미지", className } = props
  // 깨진 주소(지운 파일 등)는 기본 그림으로 — 주소가 바뀌면 다시 시도한다
  const [failedSrc, setFailedSrc] = useState<string | null>(null)
  const showImage = Boolean(src) && failedSrc !== src

  return (
    <span
      role="img"
      aria-label={alt}
      className={cn(
        "inline-flex shrink-0 overflow-hidden rounded-full",
        showImage && "border border-sz-n-300 bg-sz-n-200",
        className
      )}
      style={{ width: size, height: size }}
    >
      {showImage ? (
        <img
          src={src!}
          alt=""
          className="h-full w-full object-cover"
          onError={() => setFailedSrc(src ?? null)}
        />
      ) : (
        <DefaultAvatar kind="brand" />
      )}
    </span>
  )
}
