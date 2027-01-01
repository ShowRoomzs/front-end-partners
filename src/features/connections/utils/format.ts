import { parseServerDateTime } from "@/common/utils/formatDate"
import dayjs from "dayjs"

/** 시안 표기 그대로 — "245KB", "1.8MB", "218MB" */
export function formatBytes(bytes: number) {
  if (bytes < 1024) {
    return `${bytes}B`
  }
  const kb = bytes / 1024
  if (kb < 1024) {
    return `${Math.round(kb)}KB`
  }
  const mb = kb / 1024
  if (mb < 1024) {
    return `${Number(mb.toFixed(1))}MB`
  }
  return `${Number((mb / 1024).toFixed(1))}GB`
}

/** 영상 재생시간 — "0:42", "1:05:30" */
export function formatDuration(seconds: number) {
  const hours = Math.floor(seconds / 3600)
  const minutes = Math.floor((seconds % 3600) / 60)
  const rest = Math.floor(seconds % 60)
  const paddedSeconds = String(rest).padStart(2, "0")

  if (hours > 0) {
    return `${hours}:${String(minutes).padStart(2, "0")}:${paddedSeconds}`
  }
  return `${minutes}:${paddedSeconds}`
}

/** 운영팀 스레드의 요청 이름 — 「계약 문의 · 가을 리페어 크림 공구」 */
export const requestLabel = (name: string, target?: string | null) =>
  [name, target].filter(Boolean).join(" · ")

/** 메시지 전송 시각 — "14:02" */
export function formatMessageTime(date: string) {
  return parseServerDateTime(date).format("HH:mm")
}

/** 사진 크게 보기의 「오늘 14:05」 */
export function formatWhen(date: string) {
  const at = parseServerDateTime(date)
  const now = dayjs()
  const day = at.isSame(now, "day")
    ? "오늘"
    : at.isSame(now.subtract(1, "day"), "day")
      ? "어제"
      : at.format("MM.DD")
  return `${day} ${at.format("HH:mm")}`
}

/** 날짜 구분선 — "2026.08.05" */
export function formatDayMark(date: string) {
  return parseServerDateTime(date).format("YYYY.MM.DD")
}

/** 팔로워 수 — 시안 "팔로워 1.2만", "팔로워 8천" */
export function formatFollowerCount(count: number | null) {
  if (count === null) {
    return null
  }
  if (count >= 10_000) {
    const value = count / 10_000
    return `팔로워 ${Number.isInteger(value) ? value : value.toFixed(1)}만`
  }
  if (count >= 1_000) {
    const value = count / 1_000
    return `팔로워 ${Number.isInteger(value) ? value : value.toFixed(1)}천`
  }
  return `팔로워 ${count.toLocaleString()}`
}

/** 금액 — "1,240,000원" */
export function formatWon(amount: number) {
  return `${amount.toLocaleString("ko-KR")}원`
}

/** 카드 머리 · 종결 시각(이벤트 시각 — UTC 벽시계를 로컬로) — "2026.08.29 09:00" */
export function formatDateTime(date: string) {
  return parseServerDateTime(date).format("YYYY.MM.DD HH:mm")
}

/**
 * 합의 기한 — "2026.09.12". 서버가 「KST 그날 23:59:59」를 UTC 순간("Z")으로 내린다 → 로컬 날짜.
 */
export function formatDeadline(date: string) {
  return dayjs(date).format("YYYY.MM.DD")
}

/** D-1 안내의 마감 — "2026.09.12 23:59" */
export function formatDeadlineTime(date: string) {
  return dayjs(date).format("YYYY.MM.DD HH:mm")
}
