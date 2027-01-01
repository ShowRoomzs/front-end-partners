import { parseServerDateTime } from "@/common/utils/formatDate"
import dayjs from "dayjs"

/** 답변 기한(문의한 날부터 3영업일)의 서버 값 — 공휴일까지 아는 서버가 판정한다. 답변 대기가 아니면 dueAt이 null */
export interface AnswerDeadlineFields {
  dueAt: string | null
  overdue: boolean
  /** 기한이 다음 영업일까지(지난 것은 아님) */
  dueSoon: boolean
  overdueBusinessDays: number | null
}

interface AnswerDeadlineView {
  /** 목록 칸 — 「08.14까지」 · 「오늘까지」 · 「1영업일 지남」 */
  label: string
  /** 상세 패널 — 「08.14 금요일까지」 · 「답변 기한 1영업일 지남」 */
  longLabel: string
  className: string
}

const DAY_NAMES = ["일", "월", "화", "수", "목", "금", "토"]

export function answerDeadlineView(
  fields: AnswerDeadlineFields
): AnswerDeadlineView | null {
  if (!fields.dueAt) return null
  if (fields.overdue) {
    const label = fields.overdueBusinessDays
      ? `${fields.overdueBusinessDays}영업일 지남`
      : "기한 지남"
    return {
      label,
      longLabel: fields.overdueBusinessDays ? `답변 기한 ${label}` : label,
      className: "font-semibold text-sz-danger-text",
    }
  }
  const due = parseServerDateTime(fields.dueAt)
  return {
    label: due.isSame(dayjs(), "day")
      ? "오늘까지"
      : `${due.format("MM.DD")}까지`,
    longLabel: `${due.format("MM.DD")} ${DAY_NAMES[due.day()]}요일까지`,
    className: fields.dueSoon ? "font-semibold text-sz-warning-text" : "",
  }
}
