import type { RequestAttachment } from "@/features/connections/types"

/** 올리는 중 · 다 올린 첨부 한 개 */
export interface RequestAttachmentDraft {
  localId: string
  file: File
  /** 0 ~ 100 */
  progress: number
  /** 다 올라가면 채워진다 */
  uploaded: RequestAttachment | null
  /** 이미지 썸네일(로컬 주소) */
  previewUrl: string | null
}

/** 다 올라가기 전에는 [요청 보내기]를 끈다(B3) */
export const isAttachmentUploading = (drafts: Array<RequestAttachmentDraft>) =>
  drafts.some(draft => draft.uploaded === null)

export const toRequestAttachments = (
  drafts: Array<RequestAttachmentDraft>
): Array<RequestAttachment> =>
  drafts.flatMap(draft => (draft.uploaded ? [draft.uploaded] : []))
