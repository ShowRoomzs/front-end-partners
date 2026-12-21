import { parseServerDateTime } from "@/common/utils/formatDate"
import { SUSPENSION_COPY } from "@/features/suspension/constants/copy"
import type { MemberAccountSanction } from "@/features/suspension/types"
import dayjs from "dayjs"

/** 배너 제목 옆 통지 시각 — `now()`로 찍힌 값이라 UTC → 로컬 */
export const formatSuspendedAt = (sanction: MemberAccountSanction) =>
  parseServerDateTime(sanction.suspendedAt).format("YYYY.MM.DD HH:mm")

/** 자동 해제 · 이의 기한 — 서버가 KST 날짜로 계산한 UTC 순간 → 로컬 날짜 */
export const formatTermDate = (value: string | null | undefined) =>
  value ? parseServerDateTime(value).format("YYYY.MM.DD") : null

/**
 * 한 줄 배너 기간(S1) — 「2026.10.08 ~ 11.07 (30일)」. 끝 날짜는 해가 같으면 연도를 뗀다.
 * 기간 없는 정지는 「2026.10.08 ~ 해제 시까지」.
 */
export function formatBannerPeriod(sanction: MemberAccountSanction) {
  const start = parseServerDateTime(sanction.suspendedAt)
  const endsOn = sanction.term?.endsOn
  if (!endsOn) {
    return `${start.format("YYYY.MM.DD")} ~ ${SUSPENSION_COPY.untilReleased}`
  }
  const end = dayjs(endsOn)
  const endText = end.format(
    end.year() === start.year() ? "MM.DD" : "YYYY.MM.DD"
  )
  const days = sanction.term?.periodDays
  return `${start.format("YYYY.MM.DD")} ~ ${endText}${days != null ? ` (${days}일)` : ""}`
}
