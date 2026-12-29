import { parseServerDateTime } from "@/common/utils/formatDate"
import dayjs from "dayjs"

/**
 * 답변 대기 경과(시안 A1 `.t-ago` 「2일 전」 · B1 패널 「2일 지남」).
 *
 * 목록 시간 규칙(formatListTime — 「어제 · MM.DD」)과 다르다: 여기서는 **얼마나 기다렸는지**가
 * 값이라 날짜가 아니라 걸린 시간으로 센다. 1시간 미만 「N분」 · 하루 미만 「N시간」 · 그 뒤 「N일」.
 */
export function formatWaitingElapsed(
  createdAt: string,
  now: dayjs.Dayjs = dayjs()
): string {
  const target = parseServerDateTime(createdAt)
  if (!target.isValid()) {
    return ""
  }
  const minutes = Math.max(1, now.diff(target, "minute"))
  if (minutes < 60) {
    return `${minutes}분`
  }
  const hours = now.diff(target, "hour")
  if (hours < 24) {
    return `${hours}시간`
  }
  return `${now.diff(target, "day")}일`
}

/** 패널 짧은 시각(시안 「08.11 09:12」) */
export function formatShortDateTime(date: string | null | undefined): string {
  if (!date) {
    return "—"
  }
  return parseServerDateTime(date).format("MM.DD HH:mm")
}
