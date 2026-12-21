/**
 * 서류 파일 올리기 공용 제한 — 1220 1장 「파일 올리기」 · Y-13.
 * 사업자 정보 · 정산 계좌 변경 증빙 · 회원가입 증빙이 같은 값을 쓴다(같은 FileUploadField).
 * 최대 20MB · JPG · JPEG · PNG · PDF.
 */
export const DOCUMENT_UPLOAD = {
  maxBytes: 20 * 1024 * 1024,
  maxLabel: "20MB",
  /** 소문자 확장자 */
  extensions: ["jpg", "jpeg", "png", "pdf"] as const,
  /** `<input accept>` 값 */
  accept: ".jpg,.jpeg,.png,.pdf",
  /** 안내 한 줄 — 「최대 20MB · JPG · JPEG · PNG · PDF」 */
  hint: "최대 20MB · JPG · JPEG · PNG · PDF",
  invalidType: "JPG · JPEG · PNG · PDF 파일만 올릴 수 있어요",
  tooLarge: "20MB 이하 파일만 올릴 수 있어요",
} as const

/**
 * 연결 요청 첨부 — 1개 20MB · PDF · JPG · PNG · 최대 3개(1220 1장 · Y-13).
 */
export const CONNECTION_ATTACHMENT_UPLOAD = {
  maxBytes: 20 * 1024 * 1024,
  maxFiles: 3,
  extensions: ["pdf", "jpg", "jpeg", "png"] as const,
  accept: ".pdf,.jpg,.jpeg,.png",
} as const

/** 파일 이름의 확장자(소문자) — 점이 없으면 빈 문자열 */
export const fileExtension = (fileName: string) => {
  const dot = fileName.lastIndexOf(".")
  return dot < 0 ? "" : fileName.slice(dot + 1).toLowerCase()
}

/** 서류 제한(20MB · JPG · JPEG · PNG · PDF) 검사 — 통과하면 null, 아니면 오류 문구 */
export function validateDocumentFile(file: File): string | null {
  const ext = fileExtension(file.name)
  if (!(DOCUMENT_UPLOAD.extensions as ReadonlyArray<string>).includes(ext)) {
    return DOCUMENT_UPLOAD.invalidType
  }
  if (file.size > DOCUMENT_UPLOAD.maxBytes) {
    return DOCUMENT_UPLOAD.tooLarge
  }
  return null
}
