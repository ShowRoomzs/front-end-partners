import CounterpartAvatar from "@/features/connections/components/CounterpartAvatar/CounterpartAvatar"
import { DownloadIcon } from "@/features/connections/components/icons"
import type { AttachmentSummary } from "@/features/connections/services/threadService"
import { downloadAttachment } from "@/features/connections/utils/download"
import { cn } from "@/lib/utils"
import { ChevronLeft, ChevronRight, X } from "lucide-react"
import { useEffect } from "react"

const ROUND =
  "flex cursor-pointer items-center justify-center rounded-full bg-white/12 text-white hover:bg-white/22"

/**
 * 사진 크게 보기(05 A10) — 위 왼쪽 보낸 사람 · 때, 오른쪽 내려받기 · 닫기, 양옆 화살표, 아래 「2 / 5」.
 * ← → 로 넘기고 Esc · 바깥을 누르면 닫힌다.
 */
export default function ImageLightbox(props: {
  images: Array<AttachmentSummary>
  index: number
  senderName: string
  senderImageUrl: string | null
  /** 「오늘 14:05」 */
  when: string
  onIndexChange: (index: number) => void
  onClose: () => void
}) {
  const { images, index, onIndexChange, onClose } = props
  const image = images[index]

  useEffect(() => {
    const handle = (event: KeyboardEvent) => {
      if (event.key === "Escape") onClose()
      if (event.key === "ArrowLeft" && index > 0) onIndexChange(index - 1)
      if (event.key === "ArrowRight" && index < images.length - 1)
        onIndexChange(index + 1)
    }
    document.addEventListener("keydown", handle)
    return () => document.removeEventListener("keydown", handle)
  }, [images.length, index, onClose, onIndexChange])

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="사진 크게 보기"
      className="fixed inset-0 z-50 flex items-center justify-center bg-[rgba(10,11,13,.92)]"
      onClick={event => event.target === event.currentTarget && onClose()}
    >
      <div className="absolute inset-x-0 top-0 flex h-16 items-center justify-between px-5 text-white">
        <span className="flex items-center gap-2.5 text-[12px]">
          <CounterpartAvatar
            name={props.senderName}
            imageUrl={props.senderImageUrl}
            className="h-[30px] w-[30px]"
          />
          {props.senderName} · {props.when}
        </span>
        <span className="flex gap-2">
          <button
            type="button"
            aria-label="내려받기"
            onClick={() => void downloadAttachment(image.attachmentId)}
            className={cn(ROUND, "size-9")}
          >
            <DownloadIcon />
          </button>
          <button
            type="button"
            aria-label="닫기"
            onClick={onClose}
            className={cn(ROUND, "size-9")}
          >
            <X className="size-[17px]" aria-hidden />
          </button>
        </span>
      </div>
      <img
        src={image.fileUrl ?? ""}
        alt={image.originalName}
        className="max-h-[calc(100vh-160px)] max-w-[calc(100vw-184px)] rounded-[6px] object-contain"
      />
      {index > 0 && (
        <button
          type="button"
          aria-label="이전 사진"
          onClick={() => onIndexChange(index - 1)}
          className={cn(ROUND, "absolute left-6 size-11")}
        >
          <ChevronLeft className="size-5" aria-hidden />
        </button>
      )}
      {index < images.length - 1 && (
        <button
          type="button"
          aria-label="다음 사진"
          onClick={() => onIndexChange(index + 1)}
          className={cn(ROUND, "absolute right-6 size-11")}
        >
          <ChevronRight className="size-5" aria-hidden />
        </button>
      )}
      {images.length > 1 && (
        <span className="absolute bottom-6 left-1/2 -translate-x-1/2 rounded-full bg-white/12 px-3 py-1 text-[11px] text-white">
          {index + 1} / {images.length}
        </span>
      )}
    </div>
  )
}
