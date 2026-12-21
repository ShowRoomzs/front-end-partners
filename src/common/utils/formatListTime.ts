import { parseServerDateTime } from "@/common/utils/formatDate"
import dayjs from "dayjs"

/**
 * 목록 상대 시간 — 알림 창 · 연결·소통 · 이슈 스레드 왼쪽 목록이 같이 쓰는 규칙
 * (1220 1장 「목록 시간」 · Y-21 · DS v1.4 「파트너센터 적용 규칙」 1 · 12.20 최종 검토 6-06).
 *
 * - 오늘: 「N분 전」(1시간 미만) · 「N시간 전」
 * - 어제(달력 기준): 「어제」
 * - 그 전: 「MM.DD」
 * - 「방금」 · 「N일 전」은 쓰지 않는다 — 1분이 안 됐으면 「1분 전」
 *
 * 한 목록에서 같은 날을 두 가지로 쓰지 않도록 「오늘 · 어제」는 시간 차가 아니라 달력 날짜로 가른다
 * (어제 23시 · 지금 01시 → 2시간 전이 아니라 「어제」).
 *
 * @param date 서버 시각(UTC · "Z") — 없으면 빈 문자열
 * @param now 테스트용 기준 시각
 */
export function formatListTime(
  date: string | null | undefined,
  now: dayjs.Dayjs = dayjs()
): string {
  if (!date) {
    return ""
  }
  const target = parseServerDateTime(date)
  if (!target.isValid()) {
    return ""
  }

  if (target.isSame(now, "day")) {
    const minutes = now.diff(target, "minute")
    if (minutes < 60) {
      return `${Math.max(1, minutes)}분 전`
    }
    return `${now.diff(target, "hour")}시간 전`
  }
  if (target.isSame(now.subtract(1, "day"), "day")) {
    return "어제"
  }
  return target.format("MM.DD")
}
