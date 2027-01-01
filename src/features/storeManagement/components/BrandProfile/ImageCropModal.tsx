import { ModalShell } from "@/common/components/ModalShell/ModalShell"
import { Button } from "@/components/ui/button"
import { PROFILE_IMAGE_MIN_PX } from "@/features/storeManagement/utils/brandProfileRules"
import { loadImage } from "@/features/storeManagement/utils/loadImage"
import { useRef, useState } from "react"
import type { PointerEvent as ReactPointerEvent } from "react"

/** 시안 4-P4 `.pc-mask` — 고정 원 지름 */
const CIRCLE = 200
/** 시안 `.pc-stage` 높이 */
const STAGE_HEIGHT = 300
const ZOOM_MIN = 1
const ZOOM_MAX = 3
/** 저장 이미지 한 변 상한 — 원본 해상도를 넘겨 키우지 않고, 너무 큰 원본은 줄인다 */
const OUTPUT_MAX = 1024

export interface CropSource {
  file: File
  /** objectURL */
  src: string
  width: number
  height: number
}

interface ImageCropModalProps {
  source: CropSource | null
  onCancel: () => void
  /** 원에 맞춘 정사각 이미지 */
  onApply: (file: File) => void
}

/** 시안 `.pc-sl` — 4px 회색 줄에 지난 만큼 파랑, 손잡이는 흰 원 + 파란 테두리(14px) */
const ZOOM_SLIDER_CLASS =
  "h-1 flex-1 cursor-pointer appearance-none rounded-[2px] bg-sz-n-200 bg-[linear-gradient(var(--color-sz-accent-500),var(--color-sz-accent-500))] bg-no-repeat [&::-webkit-slider-thumb]:size-3.5 [&::-webkit-slider-thumb]:appearance-none [&::-webkit-slider-thumb]:rounded-full [&::-webkit-slider-thumb]:border-[1.5px] [&::-webkit-slider-thumb]:border-sz-accent-500 [&::-webkit-slider-thumb]:bg-white [&::-moz-range-thumb]:size-3.5 [&::-moz-range-thumb]:rounded-full [&::-moz-range-thumb]:border-[1.5px] [&::-moz-range-thumb]:border-sz-accent-500 [&::-moz-range-thumb]:bg-white"

/**
 * 프로필 이미지 위치 조정 창(18 기본정보 4-P4 · 01 온보딩 · 쇼룸 스튜디오 11 S8과 같은 모달).
 *
 * 비율 제한 없이 아무 사진이나 고르고, 고정된 원 안에 보일 부분을 드래그 · 확대로 맞춘다.
 * [적용]하면 원에 맞춘 **정사각 이미지**를 새 파일로 만든다 — 서버(MARKET)가 정사각만 받기 때문이다.
 * 파일 고르기 · 형식 · 용량 검사는 BrandProfileImagePicker가 하고, 여기는 잘라 내기만 한다.
 */
export function ImageCropModal({
  source,
  onCancel,
  onApply,
}: ImageCropModalProps) {
  // 고른 파일이 바뀔 때마다 위치 · 확대를 처음 값으로 되돌린다
  if (!source) return null
  return (
    <CropBody
      key={source.src}
      source={source}
      onCancel={onCancel}
      onApply={onApply}
    />
  )
}

function CropBody({
  source,
  onCancel,
  onApply,
}: {
  source: CropSource
  onCancel: () => void
  onApply: (file: File) => void
}) {
  const [zoom, setZoom] = useState(1.2)
  const [offset, setOffset] = useState({ x: 0, y: 0 })
  const [isApplying, setIsApplying] = useState(false)
  const dragRef = useRef<{
    startX: number
    startY: number
    baseX: number
    baseY: number
  } | null>(null)

  // 확대 1 = 짧은 변이 원 지름과 같음(원이 항상 사진으로 가득 차게)
  const baseScale = CIRCLE / Math.min(source.width, source.height)
  const scale = baseScale * zoom
  const shownW = source.width * scale
  const shownH = source.height * scale

  /** 원 밖으로 사진 가장자리가 들어오지 않게 이동 범위를 묶는다 */
  const clamp = (x: number, y: number, w = shownW, h = shownH) => {
    const maxX = Math.max(0, (w - CIRCLE) / 2)
    const maxY = Math.max(0, (h - CIRCLE) / 2)
    return {
      x: Math.min(maxX, Math.max(-maxX, x)),
      y: Math.min(maxY, Math.max(-maxY, y)),
    }
  }

  const changeZoom = (next: number) => {
    const z = Math.min(ZOOM_MAX, Math.max(ZOOM_MIN, next))
    setZoom(z)
    const s = baseScale * z
    setOffset(prev =>
      clamp(prev.x, prev.y, source.width * s, source.height * s)
    )
  }

  const handlePointerDown = (event: ReactPointerEvent<HTMLDivElement>) => {
    event.currentTarget.setPointerCapture(event.pointerId)
    dragRef.current = {
      startX: event.clientX,
      startY: event.clientY,
      baseX: offset.x,
      baseY: offset.y,
    }
  }
  const handlePointerMove = (event: ReactPointerEvent<HTMLDivElement>) => {
    const drag = dragRef.current
    if (!drag) return
    setOffset(
      clamp(
        drag.baseX + event.clientX - drag.startX,
        drag.baseY + event.clientY - drag.startY
      )
    )
  }
  const handlePointerUp = () => {
    dragRef.current = null
  }

  const handleApply = async () => {
    setIsApplying(true)
    try {
      onApply(await cropToSquare(source, scale, offset))
    } finally {
      setIsApplying(false)
    }
  }

  /** 미리보기 원(지름 size)에 같은 위치 · 확대를 줄여서 그린다 */
  const preview = (size: number) => {
    const f = size / CIRCLE
    return (
      <span
        className="relative shrink-0 overflow-hidden rounded-full bg-sz-n-500"
        style={{ width: size, height: size }}
      >
        <img
          src={source.src}
          alt=""
          draggable={false}
          className="absolute max-w-none"
          style={{
            width: shownW * f,
            height: shownH * f,
            left: size / 2 + offset.x * f - (shownW * f) / 2,
            top: size / 2 + offset.y * f - (shownH * f) / 2,
          }}
        />
      </span>
    )
  }

  return (
    <ModalShell
      isOpen
      title="프로필 이미지 위치 조정"
      width={480}
      onClose={onCancel}
      footer={
        <>
          <Button
            type="button"
            variant="outline"
            size="sm"
            className="px-3.5 text-[12px]"
            onClick={onCancel}
          >
            닫기
          </Button>
          <Button
            type="button"
            size="sm"
            className="px-3.5 text-[12px]"
            isLoading={isApplying}
            onClick={handleApply}
          >
            적용
          </Button>
        </>
      }
    >
      <div className="mb-2.5 flex justify-between gap-3 text-[11px] text-sz-n-500">
        <span>원 안에 보일 부분을 드래그해서 맞춰 주세요</span>
        <span className="truncate">
          {source.file.name} · {source.width} × {source.height}
        </span>
      </div>

      <div
        className="relative cursor-move touch-none overflow-hidden rounded-[6px] bg-sz-n-900 select-none"
        style={{ height: STAGE_HEIGHT }}
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
        onPointerCancel={handlePointerUp}
        onWheel={event => changeZoom(zoom - event.deltaY * 0.001)}
      >
        <img
          src={source.src}
          alt=""
          draggable={false}
          className="pointer-events-none absolute top-1/2 left-1/2 max-w-none"
          style={{
            width: shownW,
            height: shownH,
            transform: `translate(calc(-50% + ${offset.x}px), calc(-50% + ${offset.y}px))`,
          }}
        />
        {/* 시안 `.pc-mask` — 흰 테두리 원 + 바깥 어둡게 */}
        <div
          className="pointer-events-none absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 rounded-full border-[1.5px] border-white shadow-[0_0_0_9999px_rgba(26,27,31,0.6)]"
          style={{ width: CIRCLE, height: CIRCLE }}
        />
      </div>

      <div className="mt-3.5 flex items-center gap-2.5 text-[12px] text-sz-n-600">
        <label htmlFor="profile-crop-zoom">확대</label>
        <input
          id="profile-crop-zoom"
          type="range"
          min={ZOOM_MIN}
          max={ZOOM_MAX}
          step={0.01}
          value={zoom}
          onChange={event => changeZoom(Number(event.target.value))}
          style={{
            backgroundSize: `${((zoom - ZOOM_MIN) / (ZOOM_MAX - ZOOM_MIN)) * 100}% 100%`,
          }}
          className={ZOOM_SLIDER_CLASS}
        />
        <span className="w-10 text-right tabular-nums">
          {Math.round(zoom * 100)}%
        </span>
      </div>

      <div className="mt-4 flex items-center gap-3.5 border-t border-sz-n-100 pt-3.5 text-[12px] text-sz-n-600">
        {preview(56)}
        {preview(32)}
        <span>브랜드 프로필과 인플루언서 목록에서 이렇게 보여요</span>
      </div>
    </ModalShell>
  )
}

/** 원에 들어온 부분을 정사각으로 잘라 새 파일로 — GIF는 첫 장면만 PNG로 남는다 */
async function cropToSquare(
  source: CropSource,
  scale: number,
  offset: { x: number; y: number }
): Promise<File> {
  const img = await loadImage(source.src)
  const side = CIRCLE / scale
  const sx = source.width / 2 - offset.x / scale - side / 2
  const sy = source.height / 2 - offset.y / scale - side / 2
  const out = Math.round(
    Math.min(OUTPUT_MAX, Math.max(PROFILE_IMAGE_MIN_PX, side))
  )

  const canvas = document.createElement("canvas")
  canvas.width = out
  canvas.height = out
  const ctx = canvas.getContext("2d")
  if (!ctx) throw new Error("canvas")
  ctx.imageSmoothingQuality = "high"
  ctx.drawImage(img, sx, sy, side, side, 0, 0, out, out)

  const isJpeg = /\.(jpe?g)$/i.test(source.file.name)
  const type = isJpeg ? "image/jpeg" : "image/png"
  const blob = await new Promise<Blob>((resolve, reject) =>
    canvas.toBlob(
      b => (b ? resolve(b) : reject(new Error("toBlob"))),
      type,
      0.92
    )
  )
  const base = source.file.name.replace(/\.[^.]+$/, "") || "profile"
  return new File([blob], `${base}.${isJpeg ? "jpg" : "png"}`, { type })
}
