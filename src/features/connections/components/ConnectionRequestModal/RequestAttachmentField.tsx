import {
  CONNECTION_ATTACHMENT_UPLOAD,
  fileExtension,
} from "@/common/constants/upload"
import Btn from "@/features/contracts/components/shared/Btn"
import { requestService } from "@/features/connections/services/requestService"
import type { RequestAttachmentDraft } from "@/features/connections/utils/requestAttachment"
import { formatBytes } from "@/features/connections/utils/format"
import { cn } from "@/lib/utils"
import { X } from "lucide-react"
import { useRef, useState } from "react"

const { maxBytes, maxFiles, extensions, accept } = CONNECTION_ATTACHMENT_UPLOAD

/**
 * 연결 요청 첨부(04 B2 · B3 · B3a · 03a P3b · A16) — 1개 20MB · PDF · JPG · PNG · 최대 3개(Y-13 · 공용 제한값).
 *
 * 한 줄에 파일 하나(종류 · 이름 · 크기 · ✕) · 올리는 중이면 크기 자리에 「올리는 중 · N%」 + 가는 막대 ·
 * 3개를 채우면 [파일 추가]가 꺼지고 「3개 다 넣었어요」. 못 넣은 파일은 목록에 넣지 않고 아래 빨간 글자로
 * 파일마다 한 줄 — 다음 파일을 넣거나 창을 닫으면 사라진다(B3a).
 */
export default function RequestAttachmentField(props: {
  value: Array<RequestAttachmentDraft>
  onChange: (
    next: (
      current: Array<RequestAttachmentDraft>
    ) => Array<RequestAttachmentDraft>
  ) => void
  disabled?: boolean
  /** 「첨부 파일」 이름을 부르는 쪽에서 적는다(03a P3b) */
  hideLabel?: boolean
}) {
  const { value, onChange, disabled = false, hideLabel = false } = props
  const inputRef = useRef<HTMLInputElement>(null)
  const [errors, setErrors] = useState<Array<string>>([])
  const isFull = value.length >= maxFiles

  const upload = (draft: RequestAttachmentDraft) => {
    requestService
      .uploadAttachment(draft.file, percent =>
        onChange(current =>
          current.map(item =>
            item.localId === draft.localId
              ? { ...item, progress: percent }
              : item
          )
        )
      )
      .then(uploaded =>
        onChange(current =>
          current.map(item =>
            item.localId === draft.localId
              ? { ...item, progress: 100, uploaded }
              : item
          )
        )
      )
      .catch(() => {
        onChange(current =>
          current.filter(item => item.localId !== draft.localId)
        )
        setErrors(previous => [
          ...previous,
          `${draft.file.name} · 올리지 못했어요. 다시 넣어 주세요`,
        ])
      })
  }

  const handleFiles = (files: FileList | null) => {
    if (!files) return
    const nextErrors: Array<string> = []
    const accepted: Array<RequestAttachmentDraft> = []
    let room = maxFiles - value.length

    for (const file of Array.from(files)) {
      const ext = fileExtension(file.name)
      if (!(extensions as ReadonlyArray<string>).includes(ext)) {
        nextErrors.push(`${file.name} · PDF · JPG · PNG만 넣을 수 있어요`)
        continue
      }
      if (file.size > maxBytes) {
        nextErrors.push(
          `${file.name} · 20MB가 넘어요(${formatBytes(file.size)})`
        )
        continue
      }
      if (room <= 0) {
        nextErrors.push(`${file.name} · 3개까지 넣을 수 있어요`)
        continue
      }
      room -= 1
      accepted.push({
        localId: `${Date.now()}-${Math.random().toString(36).slice(2)}`,
        file,
        progress: 0,
        uploaded: null,
        previewUrl: file.type.startsWith("image/")
          ? URL.createObjectURL(file)
          : null,
      })
    }

    setErrors(nextErrors)
    if (accepted.length > 0) {
      onChange(current => [...current, ...accepted])
      accepted.forEach(upload)
    }
  }

  return (
    <div>
      {!hideLabel && (
        <div className="mb-1.5 flex items-center gap-1.5 text-[12px] font-medium text-sz-n-700">
          첨부 파일
          <span className="text-[11px] font-normal text-sz-n-500">
            {value.length} / {maxFiles}
          </span>
        </div>
      )}

      {value.length > 0 && (
        <ul className="mb-2 flex flex-col gap-1.5">
          {value.map(draft => {
            const isPdf = fileExtension(draft.file.name) === "pdf"
            const isUploading = draft.uploaded === null
            return (
              <li
                key={draft.localId}
                className="relative flex items-center gap-2.5 overflow-hidden rounded-[6px] border border-sz-n-200 bg-white px-2.5 py-2"
              >
                {draft.previewUrl ? (
                  <img
                    src={draft.previewUrl}
                    alt=""
                    className="h-7 w-7 shrink-0 rounded-[4px] object-cover"
                  />
                ) : (
                  <span
                    className={cn(
                      "flex h-7 w-7 shrink-0 items-center justify-center rounded-[4px] text-[8px] font-bold text-white",
                      isPdf ? "bg-sz-danger-text" : "bg-sz-n-400"
                    )}
                  >
                    {isPdf ? "PDF" : "IMG"}
                  </span>
                )}
                <span className="min-w-0 flex-1 truncate text-[12px] text-sz-n-900">
                  {draft.file.name}
                </span>
                <span className="shrink-0 text-[11px] text-sz-n-500 tabular-nums">
                  {isUploading
                    ? `올리는 중 · ${draft.progress}%`
                    : formatBytes(draft.file.size)}
                </span>
                <button
                  type="button"
                  aria-label={`${draft.file.name} 빼기`}
                  disabled={disabled}
                  onClick={() =>
                    onChange(current =>
                      current.filter(item => item.localId !== draft.localId)
                    )
                  }
                  className="shrink-0 text-sz-n-400 hover:text-sz-n-600 disabled:cursor-not-allowed"
                >
                  <X className="size-3.5" aria-hidden />
                </button>
                {isUploading && (
                  <span
                    className="absolute bottom-0 left-0 h-[2px] bg-sz-accent-500 transition-[width]"
                    style={{ width: `${draft.progress}%` }}
                  />
                )}
              </li>
            )
          })}
        </ul>
      )}

      <div className="flex items-center gap-2 text-[12px] text-sz-n-600">
        <Btn
          variant="secondary"
          className="h-7 px-2.5 text-[11px]"
          disabled={disabled || isFull}
          onClick={() => inputRef.current?.click()}
        >
          파일 추가
        </Btn>
        <span>
          {isFull
            ? "3개 다 넣었어요"
            : "PDF · JPG · PNG · 1개 20MB까지 · 최대 3개"}
        </span>
        <input
          ref={inputRef}
          type="file"
          multiple
          accept={accept}
          className="hidden"
          onChange={event => {
            handleFiles(event.target.files)
            event.target.value = ""
          }}
        />
      </div>

      {errors.length > 0 && (
        <ul className="mt-1.5 flex flex-col gap-0.5">
          {errors.map((error, index) => (
            <li key={index} className="text-[11px] text-sz-danger-text">
              {error}
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}
