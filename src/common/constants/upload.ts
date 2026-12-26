/**
 * 제출 서류 공용 제한 — 1개 최대 5MB · JPG · JPEG · PNG · PDF(12.24 대표 결정 · Y-13).
 * 회원가입 서류와 사업자 정보 · 정산 계좌 변경 증빙이 같은 값을 쓴다.
 */
export const DOCUMENT_UPLOAD = {
  maxBytes: 5 * 1024 * 1024,
  /** 소문자 확장자 */
  extensions: ["jpg", "jpeg", "png", "pdf"] as const,
  /** `<input accept>` 값 */
  accept: ".jpg,.jpeg,.png,.pdf",
  /** 안내 한 줄(시안 02 · 06) */
  hint: "최대 5MB · PDF · JPG · PNG",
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

/** 서류 제한(DOCUMENT_UPLOAD) 검사 — 통과하면 null. 문구는 화면마다 말투가 달라 부르는 쪽이 정한다 */
export function validateDocumentFile(file: File): "TYPE" | "SIZE" | null {
  const ext = fileExtension(file.name)
  if (!(DOCUMENT_UPLOAD.extensions as ReadonlyArray<string>).includes(ext)) {
    return "TYPE"
  }
  if (file.size > DOCUMENT_UPLOAD.maxBytes) {
    return "SIZE"
  }
  return null
}
