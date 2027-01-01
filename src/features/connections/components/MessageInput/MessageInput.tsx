import { Button } from "@/components/ui/button"
import AttachPreview, {
  type StagedFile,
} from "@/features/connections/components/MessageInput/AttachPreview"
import { AttachIcon, SendIcon } from "@/features/connections/components/icons"
import {
  ALLOWED_EXTENSIONS,
  ATTACHMENT_COUNT_MAX,
  ATTACHMENT_TOTAL_SIZE_MAX,
} from "@/features/connections/constants/params"
import type { MessageContextBody } from "@/features/connections/services/threadService"
import type { OperatorRequest } from "@/features/connections/utils/operatorRequest"
import { requestLabel } from "@/features/connections/utils/format"
import { getExtension } from "@/features/connections/utils/attachmentIcon"
import { X } from "lucide-react"
import { useRef, useState } from "react"
import toast from "@/common/lib/toast"

interface MessageInputProps {
  onSend: (
    content: string,
    files: Array<File>,
    context?: { body: MessageContextBody; label: string }
  ) => void
  /** 운영팀 스레드 — 입력칸 위에 붙는 요청 이름 · 대상(05b W5) */
  request?: OperatorRequest | null
  /** ✕ · 보낸 뒤 — 이름을 뗀다 */
  onClearRequest?: () => void
}

/**
 * 메시지 입력창 (시안 `.th-input`).
 *
 * 개수(20개)와 총 용량(500MB)은 **서로 독립적인 두 축**이라 둘 다 봐야 한다 —
 * 개수는 통과했는데 용량이 초과인 경우(대용량 영상 2개 등)도 전송 불가다(§13-7).
 * 여기 검증은 즉시 피드백용이고, 서버가 전송 시 다시 판정한다.
 */
export default function MessageInput(props: MessageInputProps) {
  const { onSend, request, onClearRequest } = props
  const [content, setContent] = useState("")
  const [staged, setStaged] = useState<Array<StagedFile>>([])
  const fileInputRef = useRef<HTMLInputElement>(null)

  const totalSize = staged.reduce((sum, item) => sum + item.file.size, 0)
  const isOverCount = staged.length > ATTACHMENT_COUNT_MAX
  const isOverSize = totalSize > ATTACHMENT_TOTAL_SIZE_MAX
  const canSend =
    !isOverCount &&
    !isOverSize &&
    (content.trim().length > 0 || staged.length > 0)

  const handlePickFiles = (fileList: FileList | null) => {
    if (!fileList) {
      return
    }

    const picked = Array.from(fileList)
    const rejected = picked.filter(
      file => !ALLOWED_EXTENSIONS.includes(getExtension(file.name))
    )
    if (rejected.length > 0) {
      toast.warning("첨부할 수 없는 형식이에요", {
        description: rejected.map(file => file.name).join(", "),
      })
    }

    const accepted = picked.filter(file =>
      ALLOWED_EXTENSIONS.includes(getExtension(file.name))
    )
    setStaged(prev => [
      ...prev,
      ...accepted.map(file => ({ localId: crypto.randomUUID(), file })),
    ])
  }

  const handleSend = () => {
    if (!canSend) {
      return
    }
    onSend(
      content,
      staged.map(item => item.file),
      request
        ? {
            body: {
              requestType: request.type,
              ...(request.target && {
                targetType: request.target.type,
                targetId: request.target.id,
              }),
            },
            label: requestLabel(request.name, request.target?.name),
          }
        : undefined
    )
    setContent("")
    setStaged([])
    onClearRequest?.()
  }

  return (
    <div className="flex min-h-16 shrink-0 flex-col justify-center border-t border-sz-n-200 bg-white px-4 py-3">
      {request && (
        <div className="mb-2.5 flex h-9 items-center gap-2 rounded-[6px] bg-sz-accent-50 pr-1.5 pl-3.5 text-[12px] text-sz-n-700">
          <b className="shrink-0 font-semibold text-sz-n-900">{request.name}</b>
          <span className="truncate">{request.target?.name}</span>
          <button
            type="button"
            aria-label="요청 이름 떼기"
            onClick={onClearRequest}
            className="ml-auto grid size-7 shrink-0 place-items-center text-sz-n-600 hover:text-sz-n-900"
          >
            <X className="size-3.5" aria-hidden />
          </button>
        </div>
      )}
      <AttachPreview
        files={staged}
        onRemove={localId =>
          setStaged(prev => prev.filter(item => item.localId !== localId))
        }
      />

      {(isOverCount || isOverSize) && (
        <div className="flex items-center gap-1.5 pb-2 text-[11px] font-medium text-sz-danger-text">
          <span>
            {isOverCount ? (
              <>
                첨부는 최대{" "}
                <b className="font-bold">{ATTACHMENT_COUNT_MAX}개</b>까지 보낼
                수 있어요.
              </>
            ) : (
              "최대 500MB를 넘었어요. 일부 파일을 빼거나 나눠서 보내 주세요."
            )}
          </span>
        </div>
      )}

      {/* 시안 05 rev.3 `.th-input-row` — 첨부 · 입력칸 · 전송 모두 40px, 전송은 동그라미(아래 정렬해 입력칸이 늘어나도 붙어 있다) */}
      <div className="flex items-end gap-2.5">
        <input
          ref={fileInputRef}
          type="file"
          multiple
          hidden
          onChange={event => {
            handlePickFiles(event.target.files)
            event.target.value = ""
          }}
        />
        <button
          type="button"
          onClick={() => fileInputRef.current?.click()}
          aria-label="파일 첨부"
          className="flex size-10 shrink-0 items-center justify-center rounded-[6px] border border-sz-n-300 bg-white text-sz-n-600 hover:bg-sz-n-100"
        >
          <AttachIcon />
        </button>

        <textarea
          value={content}
          onChange={event => setContent(event.target.value)}
          onKeyDown={event => {
            // 줄바꿈은 Shift+Enter — 채팅에서 Enter는 전송이다
            if (event.key === "Enter" && !event.shiftKey) {
              event.preventDefault()
              handleSend()
            }
          }}
          rows={1}
          placeholder="메시지 입력…"
          className="field-sizing-content min-h-10 max-h-[120px] flex-1 resize-none rounded-[6px] border border-sz-n-300 bg-white px-3.5 py-2.5 text-[13px] leading-[18px] text-sz-n-900 placeholder:text-sz-n-400 focus:border-sz-accent-500 focus:outline-none focus:ring-[3px] focus:ring-sz-accent-50"
        />

        <Button
          type="button"
          // 쓴 것이 없을 때도 켜진 모양 그대로(누르면 아무 일 없음) — 첨부가 한도를 넘었을 때만 꺼진다(A9 · A11)
          disabled={isOverCount || isOverSize}
          onClick={handleSend}
          aria-label="전송"
          className="size-10 shrink-0 rounded-full p-0 disabled:border-0 disabled:bg-sz-n-200 disabled:text-sz-n-400"
        >
          <SendIcon />
        </Button>
      </div>
    </div>
  )
}
