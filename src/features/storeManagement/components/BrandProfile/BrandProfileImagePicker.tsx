import {
  ImageCropModal,
  type CropSource,
} from "@/features/storeManagement/components/BrandProfile/ImageCropModal"
import { loadImage } from "@/features/storeManagement/utils/loadImage"
import {
  BRAND_PROFILE_ERROR,
  checkProfileImageFile,
  PROFILE_IMAGE_ACCEPT,
  PROFILE_IMAGE_HINT,
  PROFILE_IMAGE_MIN_PX,
} from "@/features/storeManagement/utils/brandProfileRules"
import { cn } from "@/lib/utils"
import { Plus } from "lucide-react"
import { useEffect, useRef, useState } from "react"

interface BrandProfileImagePickerProps {
  /** 지금 보이는 이미지 주소 — 없으면 빈 원(점선 + 「+」) */
  value: string | null
  /** 위치 조정을 마친 이미지를 올리고 주소를 돌려준다. 실패하면 throw — 문구는 onUploadError로 고른다 */
  upload: (file: File) => Promise<string>
  onChange: (url: string | null) => void
  /** 업로드 실패 사유 → 화면 문구 */
  uploadErrorMessage?: (error: unknown) => string
  /** 원 지름 — 18 기본정보 72px(`.bp-av`) · 온보딩 64px(`.ob-av`) */
  size?: 64 | 72
  /** 이미지가 없을 때 안내 두 줄 — 기본값은 온보딩(시안 03) 문구 */
  emptyHint?: [string, string]
  disabled?: boolean
}

const BTN_CLASS =
  "rounded-[6px] border border-sz-n-300 bg-white font-medium text-sz-n-900 hover:enabled:bg-sz-n-100 disabled:cursor-not-allowed disabled:opacity-60"

/**
 * 프로필 이미지 칸(18 기본정보 4-A · 4-P2 · 4-P3 · 01 온보딩) — 원을 누르거나 [이미지 변경]으로 파일을 고르면
 * 형식 · 용량 · 해상도를 먼저 보고, 통과하면 위치 조정 창(4-P4)을 연다. [적용]하면 정사각 이미지를 올린다.
 * 실패하면 기존 이미지는 그대로 두고 칸 바로 아래 한 줄로 알린다(4-P3).
 */
export function BrandProfileImagePicker({
  value,
  upload,
  onChange,
  uploadErrorMessage,
  size = 72,
  emptyHint = [
    "원을 눌러 이미지를 골라 주세요. 보일 부분을 맞출 수 있어요.",
    PROFILE_IMAGE_HINT,
  ],
  disabled = false,
}: BrandProfileImagePickerProps) {
  const inputRef = useRef<HTMLInputElement>(null)
  const [cropSource, setCropSource] = useState<CropSource | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [isUploading, setIsUploading] = useState(false)

  // 위치 조정 창을 닫으면 objectURL을 놓아준다
  useEffect(() => {
    if (!cropSource) return
    return () => URL.revokeObjectURL(cropSource.src)
  }, [cropSource])

  const openFilePicker = () => {
    if (disabled || isUploading) return
    inputRef.current?.click()
  }

  const handleSelect = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0]
    event.target.value = "" // 같은 파일 다시 고르기 허용
    if (!file) return
    setError(null)

    const fileError = checkProfileImageFile(file)
    if (fileError) {
      setError(fileError)
      return
    }
    const src = URL.createObjectURL(file)
    try {
      const img = await loadImage(src)
      const width = img.naturalWidth
      const height = img.naturalHeight
      if (Math.min(width, height) < PROFILE_IMAGE_MIN_PX) {
        URL.revokeObjectURL(src)
        setError(BRAND_PROFILE_ERROR.imageResolution)
        return
      }
      setCropSource({ file, src, width, height })
    } catch {
      URL.revokeObjectURL(src)
      setError(BRAND_PROFILE_ERROR.imageType)
    }
  }

  const handleApply = async (cropped: File) => {
    setCropSource(null)
    const fileError = checkProfileImageFile(cropped)
    if (fileError) {
      setError(fileError)
      return
    }
    setIsUploading(true)
    try {
      onChange(await upload(cropped))
      setError(null)
    } catch (err) {
      setError(uploadErrorMessage?.(err) ?? BRAND_PROFILE_ERROR.imageUpload)
    } finally {
      setIsUploading(false)
    }
  }

  // 온보딩(64px)은 가입 화면 크기(03 `.ob-acts` · `.help`), 기본정보(72px)는 카드 크기
  const isAuthSize = size === 64
  const btnClass = cn(
    BTN_CLASS,
    isAuthSize ? "h-8 px-3 text-[12px]" : "h-7 px-2.5 text-[11px]"
  )
  const hintSize = isAuthSize ? "text-[12px]" : "text-[11px]"
  const avatarStyle = { width: size, height: size }

  return (
    <>
      <div
        className={cn("flex items-center", isAuthSize ? "gap-3.5" : "gap-4")}
      >
        {value ? (
          <img
            src={value}
            alt="브랜드 프로필 이미지"
            className="shrink-0 rounded-full border border-sz-n-300 bg-sz-n-200 object-cover"
            style={avatarStyle}
          />
        ) : (
          <button
            type="button"
            aria-label="프로필 이미지 고르기"
            disabled={disabled || isUploading}
            onClick={openFilePicker}
            className="flex shrink-0 items-center justify-center rounded-full border border-dashed border-sz-n-300 bg-sz-n-50 text-sz-n-400 disabled:cursor-not-allowed"
            style={avatarStyle}
          >
            <Plus className="size-[22px]" strokeWidth={1.6} aria-hidden />
          </button>
        )}

        <div className="min-w-0">
          {value && (
            <div className="flex gap-2">
              <button
                type="button"
                className={btnClass}
                disabled={disabled || isUploading}
                onClick={openFilePicker}
              >
                이미지 변경
              </button>
              <button
                type="button"
                className={btnClass}
                disabled={disabled || isUploading}
                onClick={() => {
                  setError(null)
                  onChange(null)
                }}
              >
                삭제
              </button>
            </div>
          )}
          {isUploading ? (
            <p className={cn(hintSize, "text-sz-n-500", value && "mt-1.5")}>
              올리는 중…
            </p>
          ) : error ? (
            <p
              role="alert"
              className={cn(
                "text-[12px] text-sz-danger-text",
                value && "mt-1.5"
              )}
            >
              {error}
            </p>
          ) : (
            <p
              className={cn(
                hintSize,
                "leading-[1.55] text-sz-n-500",
                value && "mt-1.5"
              )}
            >
              {value ? (
                PROFILE_IMAGE_HINT
              ) : (
                <>
                  {emptyHint[0]}
                  <br />
                  {emptyHint[1]}
                </>
              )}
            </p>
          )}
        </div>
      </div>

      <input
        ref={inputRef}
        type="file"
        accept={PROFILE_IMAGE_ACCEPT}
        className="hidden"
        onChange={handleSelect}
      />

      <ImageCropModal
        source={cropSource}
        onCancel={() => setCropSource(null)}
        onApply={handleApply}
      />
    </>
  )
}
