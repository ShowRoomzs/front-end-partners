import DocumentUploadBox from "@/common/components/DocumentUploadBox/DocumentUploadBox"
import { fileSizeText } from "@/common/utils/fileSizeText"
import { validateDocumentFile } from "@/common/constants/upload"
import { fileService } from "@/common/services/fileService"
import { useState } from "react"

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
  const [uploading, setUploading] = useState(false)
  const [internalError, setInternalError] = useState("")

  const handleSelect = async (file: File) => {
    setInternalError("")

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

  return (
    <DocumentUploadBox
      compact
      label={label}
      uploaded={value && { name: value.name, sub: fileSizeText(value.size) }}
      uploading={uploading}
      error={internalError || error}
      disabled={disabled}
      onSelect={handleSelect}
    />
  )
}
