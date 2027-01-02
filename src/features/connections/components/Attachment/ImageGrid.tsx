import type { AttachmentSummary } from "@/features/connections/services/threadService"
import { downloadAttachment } from "@/features/connections/utils/download"
import { computeImageGridLayout } from "@/features/connections/utils/imageGrid"
import { cn } from "@/lib/utils"
import { Download } from "lucide-react"

interface ImageGridProps {
  images: Array<AttachmentSummary>
  onClickImage: (index: number) => void
  /** 첨부만 전송한 메시지는 마지막 칸에 전송 시각을 붙인다(§13-11) */
  timestamp?: string
  isMine: boolean
  /** 이슈 스레드(14)에는 사진 위 내려받기가 없다 — 크게 보기 창에서 받는다 */
  hideDownload?: boolean
}

/** 시안 `.mgrid.*` — 칸 수마다 그리드 크기가 통째로 다르다 */
const GRID_CLASSES = {
  n2: "grid-cols-2 w-[220px] h-[120px]",
  n3: "grid-cols-3 w-[270px] h-[90px]",
  n4: "grid-cols-2 grid-rows-2 w-[180px] h-[180px]",
  n5: "grid-cols-3 grid-rows-2 w-[270px] h-[180px]",
  n6plus: "grid-cols-3 grid-rows-2 w-[270px] h-[180px]",
} as const

export default function ImageGrid(props: ImageGridProps) {
  const { images, onClickImage, timestamp, isMine, hideDownload } = props

  if (images.length === 1) {
    return (
      <div className={cn("mt-1.5", isMine ? "ml-auto w-fit" : "mr-auto w-fit")}>
        <div className="relative">
          <button
            type="button"
            onClick={() => onClickImage(0)}
            className="block h-[110px] w-[150px] overflow-hidden rounded-[6px] bg-sz-n-200"
          >
            <img
              src={images[0].fileUrl ?? ""}
              alt={images[0].originalName}
              className="h-full w-full object-cover"
              loading="lazy"
            />
          </button>
          {!hideDownload && (
            <button
              type="button"
              aria-label={`${images[0].originalName} 내려받기`}
              onClick={() => void downloadAttachment(images[0].attachmentId)}
              className="absolute top-1.5 right-1.5 grid size-[26px] place-items-center rounded-full bg-[rgba(26,27,31,.55)] text-white"
            >
              <Download className="size-[13px]" aria-hidden />
            </button>
          )}
        </div>
        {timestamp && (
          <div className="mt-1 text-[11px] text-sz-n-400">{timestamp}</div>
        )}
      </div>
    )
  }

  const { variant, visibleCount, overlayCount } = computeImageGridLayout(
    images.length
  )

  return (
    <div className={cn("mt-1.5", isMine ? "ml-auto w-fit" : "mr-auto w-fit")}>
      <div
        className={cn(
          "grid gap-[3px] overflow-hidden rounded-[6px]",
          GRID_CLASSES[variant]
        )}
      >
        {images.slice(0, visibleCount).map((image, index) => (
          <button
            key={image.attachmentId}
            type="button"
            onClick={() => onClickImage(index)}
            className="relative bg-sz-n-200"
          >
            <img
              src={image.fileUrl ?? ""}
              alt={image.originalName}
              className="h-full w-full object-cover"
              loading="lazy"
            />
            {overlayCount > 0 && index === visibleCount - 1 && (
              <span className="absolute inset-0 flex items-center justify-center bg-sz-n-900/55 text-[13px] font-semibold text-white">
                +{overlayCount}
              </span>
            )}
          </button>
        ))}
      </div>
      {timestamp && (
        <div className="mt-1 text-[11px] text-sz-n-400">{timestamp}</div>
      )}
    </div>
  )
}
