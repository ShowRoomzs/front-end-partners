import { parseServerDateTime } from "@/common/utils/formatDate"

/** 패널 짧은 시각(시안 「08.11 09:12」) */
export function formatShortDateTime(date: string | null | undefined): string {
  if (!date) {
    return "—"
  }
  return parseServerDateTime(date).format("MM.DD HH:mm")
}
