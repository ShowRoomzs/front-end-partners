/** 1.8MB · 340KB — 파일을 올린 칸의 크기 */
export function fileSizeText(bytes: number) {
  const mb = bytes / 1024 / 1024
  return mb >= 0.1
    ? `${mb.toFixed(1)}MB`
    : `${Math.max(1, Math.round(bytes / 1024))}KB`
}
