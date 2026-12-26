import {
  DOCUMENT_UPLOAD,
  validateDocumentFile,
} from "@/common/constants/upload"
import { fileService } from "@/common/services/fileService"
import { cn } from "@/lib/utils"
import { useRef, useState } from "react"

export interface EvidenceFile {
  url: string
  name: string
  size: number
}

interface EvidenceUploadProps {
  label: string
  value: EvidenceFile | null
  onChange: (file: EvidenceFile | null) => void
  error?: string
  disabled?: boolean
}

/**
 * 시안 `.upload` — 변경 요청 증빙 파일 첨부.
 *
 * `FileUploadField.tsx`(가입 서류 첨부)와 제한 · 모양은 같고, 업로드 대상이
 * `fileService.upload(file, "CHANGE_REQUEST_DOCUMENT")`이며 `CreateChangeRequestRequest`가 URL 외에
 * 파일명·크기도 요구해 `onChange`가 `{url,name,size}` 객체를 돌려준다.
 */
export function EvidenceUpload(props: EvidenceUploadProps) {
  const { label, value, onChange, error, disabled = false } = props
  const inputRef = useRef<HTMLInputElement>(null)
  const [uploading, setUploading] = useState(false)
  const [internalError, setInternalError] = useState("")

  const handleSelect = async (e: React.ChangeEvent<HTMLInputElement>) => {
    setInternalError("")
    const file = e.target.files?.[0]
    e.target.value = ""
    if (!file) return

    const invalid = validateDocumentFile(file)
    if (invalid) {
      setInternalError(
        invalid === "SIZE"
          ? "5MB를 넘었어요. 5MB 이하 파일을 올려 주세요."
          : "PDF · JPG · PNG 파일만 올릴 수 있어요."
      )
      return
    }

    try {
      setUploading(true)
      const res = await fileService.upload(file, "CHANGE_REQUEST_DOCUMENT")
      onChange({ url: res.imageUrl, name: file.name, size: file.size })
    } catch {
      setInternalError("올리지 못했어요. 다시 시도해 주세요.")
    } finally {
      setUploading(false)
    }
  }

  const shownError = internalError || error
  const done = !!value

  return (
    <div>
      <div
        className={cn(
          "flex items-center justify-between gap-3 rounded-[6px] border p-3.5",
          done
            ? "border-sz-success-text bg-sz-success-bg"
            : shownError
              ? "border-sz-danger-text border-dashed bg-sz-danger-bg"
              : "border-dashed border-sz-n-300 bg-sz-n-50"
        )}
      >
        <div className="flex min-w-0 flex-col gap-0.5">
          <div className="text-[12px] font-medium break-all text-sz-n-700">
            {done ? (
              <>
                <span className="font-bold text-sz-success-text">✓ </span>
                {value.name}
              </>
            ) : (
              `📎 ${label}`
            )}
          </div>
          <div
            className={cn(
              "text-[11px]",
              done ? "font-medium text-sz-success-text" : "text-sz-n-500"
            )}
          >
            {uploading
              ? "업로드 중…"
              : done
                ? "업로드 완료"
                : DOCUMENT_UPLOAD.hint}
          </div>
        </div>
        <button
          type="button"
          disabled={disabled || uploading}
          onClick={() => inputRef.current?.click()}
          className="h-8 shrink-0 rounded-[6px] border border-sz-n-300 bg-white px-3.5 text-[11px] font-medium whitespace-nowrap text-sz-n-700 hover:enabled:bg-sz-n-100 disabled:cursor-not-allowed disabled:opacity-60"
        >
          {done ? "다시 선택" : "파일 선택"}
        </button>
        <input
          ref={inputRef}
          type="file"
          accept={DOCUMENT_UPLOAD.accept}
          className="hidden"
          onChange={handleSelect}
        />
      </div>
      {shownError && (
        <p role="alert" className="mt-1.5 text-[12px] text-sz-danger-text">
          {shownError}
        </p>
      )}
    </div>
  )
}
