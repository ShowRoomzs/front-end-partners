import dayjs from "dayjs"

export const formatNumber = (value: number) => value.toLocaleString("ko-KR")

const WEEKDAY = ["일", "월", "화", "수", "목", "금", "토"]

/** 「10.20 (화)」 — 날짜(LocalDate)든 UTC 순간이든 로컬 날짜로 */
export const formatMonthDayWeekday = (value: string) => {
  const date = dayjs(value)
  return `${date.format("MM.DD")} (${WEEKDAY[date.day()]})`
}

/** 「10.20 (화) 10:00」 — UTC 순간("Z") → 로컬 */
export const formatMonthDayWeekdayTime = (value: string) =>
  `${formatMonthDayWeekday(value)} ${dayjs(value).format("HH:mm")}`
