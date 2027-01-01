import { useState } from "react"
import DocumentUploadBox from "@/common/components/DocumentUploadBox/DocumentUploadBox"
import { fileSizeText } from "@/common/utils/fileSizeText"
import { validateDocumentFile } from "@/common/constants/upload"
import { authService } from "@/features/auth/services/authService"

type FileUploadFieldProps = {
  label: string
  /** 업로드된 이미지 URL(RHF 필드 값) */
  value: string
  onChange: (url: string) => void
  /** 첫 상호작용 표시(에러 노출 타이밍용) */
  onInteract?: () => void
  /** RHF required 등 외부 에러(미첨부) */
  error?: string
  showError?: boolean
  /** 간이과세자 등 첨부 면제 */
  exempt?: boolean
  exemptHint?: string
  disabled?: boolean
}

// 단일 서류(공용 제한 DOCUMENT_UPLOAD) 선택 즉시 검증 → signup-documents API로 실제 업로드 → URL 저장.
// 칸 이름이 상자 안에만 있어 올린 뒤에도 서류 이름을 그대로 두고 아래에 「파일 이름 · 크기」를 적는다(AK-64).
export function FileUploadField({
  label,
  value,
  onChange,
  onInteract,
  error,
  showError = true,
  exempt = false,
  exemptHint,
  disabled = false,
}: FileUploadFieldProps) {
  const [file, setFile] = useState<{ name: string; size: number } | null>(null)
  const [uploading, setUploading] = useState(false)
  const [internalError, setInternalError] = useState<string>("")
  /** 너무 큰 파일을 골랐을 때 상자 안 글 — 「선택한 파일 6.2MB」(시안 2-B) */
  const [oversize, setOversize] = useState<number | null>(null)

  const handleSelect = async (file: File) => {
    onInteract?.()
    setInternalError("")
    setOversize(null)

    const invalid = validateDocumentFile(file)
    if (invalid) {
      if (invalid === "SIZE") setOversize(file.size)
      setInternalError(
        invalid === "SIZE"
          ? "파일 크기가 5MB를 넘었어요. 5MB 이하의 파일을 선택해 주세요."
          : "PDF · JPG · PNG 파일만 올릴 수 있어요."
      )
      return
    }

    try {
      setUploading(true)
      const res = await authService.uploadSignupDocument(file)
      setFile({ name: file.name, size: file.size })
      onChange(res.imageUrl)
    } catch {
      setInternalError("올리지 못했어요. 다시 시도해 주세요.")
    } finally {
      setUploading(false)
    }
  }

  const shownError = internalError || (showError ? error : undefined)
  const uploaded = !!value && !exempt

  return (
    <div className="mb-[18px]">
      <DocumentUploadBox
        label={label}
        uploaded={
          uploaded
            ? {
                name: label,
                sub: file
                  ? `${file.name} · ${fileSizeText(file.size)}`
                  : undefined,
              }
            : null
        }
        uploading={uploading}
        hint={
          exempt
            ? (exemptHint ?? "첨부하지 않아도 돼요")
            : oversize != null
              ? `선택한 파일 ${fileSizeText(oversize)}`
              : undefined
        }
        error={shownError}
        exempt={exempt}
        disabled={disabled}
        onSelect={handleSelect}
        onCancel={onInteract}
      />
    </div>
  )
}
