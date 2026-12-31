/** 콤마·문자를 걷어낸 정수. 비어 있으면 null */
export function parseIntegerInput(raw: string): number | null {
  const digits = raw.replace(/[^0-9]/g, "")
  return digits === "" ? null : Number(digits)
}

/** 정수를 천 단위 콤마 문자열로 — 입력 칸에 그대로 보인다 */
export function formatIntegerInput(value: number | null): string {
  return value === null ? "" : value.toLocaleString("ko-KR")
}
