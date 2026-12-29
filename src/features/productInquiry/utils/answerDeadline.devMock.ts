import { parseServerDateTime } from "@/common/utils/formatDate"
import dayjs from "dayjs"

/**
 * 답변 기한(문의한 날 + 3영업일 · AK-45 · AJ-30)의 서버 대기 값 — 개발 모드에서만 쓴다.
 * 기한 · 지난 영업일 수는 공휴일까지 아는 서버가 내려 줘야 해서, 배포본에는 `null`(기한을 보이지 않음)이다.
 */
export interface AnswerDeadlineView {
  /** 목록 「답변 기한」 칸 — 「08.14까지」 · 「오늘까지」 · 「1영업일 지남」 */
  label: string
  /** 상세 패널 — 「08.14 금요일까지」 */
  longLabel: string
  tone: "normal" | "soon" | "overdue"
}

const DAY_NAMES = ["일", "월", "화", "수", "목", "금", "토"]

const isBusinessDay = (date: dayjs.Dayjs) =>
  date.day() !== 0 && date.day() !== 6

/** from 다음 날부터 to까지의 영업일 수(주말만 뺀 목업) */
function countBusinessDays(from: dayjs.Dayjs, to: dayjs.Dayjs): number {
  let count = 0
  for (let day = from.add(1, "day"); !day.isAfter(to); day = day.add(1, "day"))
    if (isBusinessDay(day)) count += 1
  return count
}

function mockAnswerDeadline(createdAt: string): AnswerDeadlineView {
  let due = parseServerDateTime(createdAt).startOf("day")
  for (let left = 3; left > 0; ) {
    due = due.add(1, "day")
    if (isBusinessDay(due)) left -= 1
  }
  const today = dayjs().startOf("day")
  const longLabel = `${due.format("MM.DD")} ${DAY_NAMES[due.day()]}요일까지`
  if (today.isAfter(due)) {
    const days = Math.max(1, countBusinessDays(due, today))
    return { label: `${days}영업일 지남`, longLabel, tone: "overdue" }
  }
  return {
    label: today.isSame(due) ? "오늘까지" : `${due.format("MM.DD")}까지`,
    longLabel,
    tone: countBusinessDays(today, due) <= 1 ? "soon" : "normal",
  }
}

export const getAnswerDeadlineMock = import.meta.env.DEV
  ? mockAnswerDeadline
  : null
