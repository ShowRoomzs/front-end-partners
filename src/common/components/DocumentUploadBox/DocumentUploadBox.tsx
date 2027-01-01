import { DOCUMENT_UPLOAD } from "@/common/constants/upload"
import { cn } from "@/lib/utils"
import { useEffect, useRef } from "react"

interface DocumentUploadBoxProps {
  /** 첨부 전 굵은 글자 — 서류 이름 */
  label: string
  /** 올린 뒤 — 굵은 이름과 아래 회색 글. 없으면 첨부 전 모양 */
  uploaded?: { name: string; sub?: string } | null
  uploading?: boolean
  /** 첨부 전 아래 글(기본 = 형식 · 크기 제한) */
  hint?: string
  error?: string
  exempt?: boolean
  disabled?: boolean
  /** 기본정보 관리(시안 06) 변경 요청 창 규격 — 한 단계 작은 글자와 여백. 끄면 가입(시안 02) 규격 */
  compact?: boolean
  onSelect: (file: File) => void
  /** 파일 창을 고르지 않고 닫았을 때 */
  onCancel?: () => void
}

/**
 * 서류 한 칸(시안 02 · 06 `.upload` · AK-64) — 첨부 전은 점선 상자, 올린 뒤는 흰 상자 + 실선 + 초록 체크 원 +
 * 이름(13 굵게) + 회색 글. 검사와 업로드는 쓰는 쪽(`FileUploadField` · `EvidenceUpload`)이 한다.
 */
export default function DocumentUploadBox(props: DocumentUploadBoxProps) {
  const {
    label,
    uploaded,
    uploading = false,
    hint = DOCUMENT_UPLOAD.hint,
    error,
    exempt = false,
    disabled = false,
    compact = false,
    onSelect,
    onCancel,
  } = props
  const inputRef = useRef<HTMLInputElement>(null)

  // React는 파일 입력의 `cancel`을 이어 주지 않는다
  useEffect(() => {
    const input = inputRef.current
    if (!input || !onCancel) return
    input.addEventListener("cancel", onCancel)
    return () => input.removeEventListener("cancel", onCancel)
  }, [onCancel])

  const done = !!uploaded && !error

  return (
    <div>
      <div
        className={cn(
          "flex items-center justify-between gap-3 border py-3.5",
          compact ? "rounded-[6px] px-3.5" : "rounded-[8px] px-4",
          exempt && "opacity-60",
          done
            ? "border-sz-n-300 bg-white"
            : error
              ? "border-dashed border-sz-danger-text bg-sz-danger-bg"
              : "border-dashed border-sz-n-300 bg-sz-n-50"
        )}
      >
        {done && (
          <span className="grid size-6 shrink-0 place-items-center rounded-full bg-sz-success-text">
            <svg
              viewBox="0 0 24 24"
              className="size-3.5"
              fill="none"
              stroke="#fff"
              strokeWidth="3.2"
              strokeLinecap="round"
              strokeLinejoin="round"
              role="img"
              aria-label="첨부 완료"
            >
              <path d="M5 12.5l4.5 4.5L19 7.5" />
            </svg>
          </span>
        )}
        <div className="flex min-w-0 flex-1 flex-col gap-0.5">
          <div
            className={cn(
              compact ? "text-[12px]" : "text-[13px]",
              done
                ? "truncate font-semibold text-sz-n-900"
                : "font-medium break-keep text-sz-n-700"
            )}
            title={done ? uploaded.name : undefined}
          >
            {done ? uploaded.name : label}
          </div>
          {(uploading || !done || uploaded.sub) && (
            <div
              className={cn(
                "truncate text-sz-n-500",
                compact ? "text-[11px]" : "text-[12px]"
              )}
              title={done && !uploading ? uploaded.sub : undefined}
            >
              {uploading ? "올리는 중…" : done ? uploaded.sub : hint}
            </div>
          )}
        </div>
        <button
          type="button"
          disabled={disabled || exempt || uploading}
          onClick={() => inputRef.current?.click()}
          className={cn(
            "h-8 shrink-0 whitespace-nowrap rounded-[6px] border border-sz-n-300 bg-white px-3.5 font-medium text-sz-n-700 hover:enabled:bg-sz-n-100 disabled:cursor-not-allowed disabled:opacity-60",
            compact ? "text-[11px]" : "text-[12px]"
          )}
        >
          {uploaded ? "다시 선택" : "파일 선택"}
        </button>
        <input
          ref={inputRef}
          type="file"
          accept={DOCUMENT_UPLOAD.accept}
          className="hidden"
          onChange={e => {
            const file = e.target.files?.[0]
            e.target.value = "" // 같은 파일 재선택 허용
            if (file) onSelect(file)
          }}
        />
      </div>
      {error && (
        <p role="alert" className="mt-1.5 text-[12px] text-sz-danger-text">
          {error}
        </p>
      )}
    </div>
  )
}
