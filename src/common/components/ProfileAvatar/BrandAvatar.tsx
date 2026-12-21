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

/**
 * 브랜드 프로필 원 — 시안 `.pf .av` · DS v1.4 `.p4-av`(Y-16 · 12.20 최종 검토 6-01).
 *
 * 사진이 있으면 원 안에 꽉 채우고(테두리 n-300), 없으면 **회색 원 + 가게 모양 선 그림**
 * (바탕 n-100 · 테두리 n-200 · 그림은 원 지름의 22/28). 인플루언서 기본 그림(회색 원 + 사람
 * 모양)과 짝이다. 그림 좌표는 시안 data URI를 그대로 옮겼다 — 바꾸지 말 것.
 */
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
        "inline-flex shrink-0 items-center justify-center overflow-hidden rounded-full border",
        showImage
          ? "border-sz-n-300 bg-sz-n-200"
          : "border-sz-n-200 bg-sz-n-100",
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
        <BrandDefaultMark size={Math.round((size * 22) / 28)} />
      )}
    </span>
  )
}

/** 가게 모양 선 그림(차양 + 벽 + 문) — 시안 `.av.none` 배경 그림 */
function BrandDefaultMark(props: { size: number }) {
  return (
    <svg
      viewBox="0 0 28 28"
      width={props.size}
      height={props.size}
      aria-hidden
      className="shrink-0"
    >
      <path
        d="M7.5 12.5V20h13v-7.5"
        fill="none"
        stroke="var(--sz-n-400)"
        strokeWidth="1.5"
      />
      <path
        d="M6.5 8.5h15l1 3a2.2 2.2 0 0 1-4.3.6 2.2 2.2 0 0 1-4.2 0 2.2 2.2 0 0 1-4.2 0 2.2 2.2 0 0 1-4.3-.6z"
        fill="var(--sz-n-300)"
      />
      <path
        d="M12.5 20v-4.2h3V20"
        fill="none"
        stroke="var(--sz-n-400)"
        strokeWidth="1.5"
      />
    </svg>
  )
}
