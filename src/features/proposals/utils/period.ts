import { PROPOSAL_LIMITS } from "@/features/proposals/constants"
import type {
  ProposalContent,
  ProposalSendability,
} from "@/features/proposals/types"
import dayjs, { type Dayjs } from "dayjs"

const WEEKDAYS = ["일", "월", "화", "수", "목", "금", "토"]

/** 「01.12」 */
export const mmdd = (date: Dayjs | string) => dayjs(date).format("MM.DD")
/** 「2027.01.12」 */
export const ymd = (date: Dayjs | string) => dayjs(date).format("YYYY.MM.DD")
/** 「1월 12일(화)」 */
export const koreanDay = (date: Dayjs | string) => {
  const d = dayjs(date)
  return `${d.month() + 1}월 ${d.date()}일(${WEEKDAYS[d.day()]})`
}

/** 공구 기간 일수(시작 · 끝 포함) */
export function periodLength(content: ProposalContent): number | null {
  if (content.periodType === "DAYS") return content.periodDays
  if (content.periodType === "DATES" && content.startDate && content.endDate) {
    return dayjs(content.endDate).diff(dayjs(content.startDate), "day") + 1
  }
  return null
}

/** 공구 기간을 골랐는가(날짜 지정은 두 날 · 일수만은 일수) */
export function isPeriodChosen(content: ProposalContent) {
  if (content.periodType === "DATES")
    return Boolean(content.startDate && content.endDate)
  if (content.periodType === "DAYS") return content.periodDays !== null
  return false
}

/** 회신 기한 — 보낸 날(기본 오늘) + N일 */
export function replyDueDate(content: ProposalContent, sentAt?: string) {
  return dayjs(sentAt ?? undefined)
    .startOf("day")
    .add(content.replyDays, "day")
}

/** 고를 수 있는 가장 이른 공구 시작일 = 회신 기한 + 7일 */
export function earliestStartDate(content: ProposalContent) {
  return replyDueDate(content).add(PROPOSAL_LIMITS.startAfterReplyDays, "day")
}

/**
 * P3j 보내기 검사 — 지금 보내면 안 되는 이유(없으면 null). 판정은 서버 `sendability`(목록 · 상세 · 모든 보내기
 * API가 같은 판정)이고, 여기서는 문장만 만든다.
 */
export function sendBlockReason(
  content: ProposalContent,
  sendability: ProposalSendability,
  today: Dayjs = dayjs()
): { title: string; detail: string } | null {
  switch (sendability.code) {
    case "OK":
      return null
    case "PERIOD_PASSED":
      return {
        title:
          content.startDate && content.endDate
            ? `공구 기간(${mmdd(content.startDate)} ~ ${mmdd(content.endDate)})이 지났어요`
            : "공구 기간이 지났어요",
        detail:
          "같은 조건으로 다음 공구를 제안하려면 목록에서 [복제]한 뒤 공구 기간을 새로 골라 주세요.",
      }
    case "DEADLINE_AFTER_START": {
      const due = sendability.replyDeadlineDate
        ? dayjs(sendability.replyDeadlineDate)
        : today.startOf("day").add(content.replyDays, "day")
      return {
        title: "지금 보내면 회신 기한이 공구 시작일보다 늦어요",
        detail: `오늘(${mmdd(today)}) 보내면 회신 기한이 ${mmdd(due)}예요.${
          content.startDate
            ? ` 이 제안서의 공구는 ${mmdd(content.startDate)}에 시작해요.`
            : ""
        } 공구 기간을 수정하거나 회신 기한을 줄인 뒤 보내 주세요.`,
      }
    }
    case "ITEMS_INVALID": {
      const names = sendability.invalidItems.map(item => item.name)
      return {
        title: "저장한 뒤 상품이 바뀌어 지금은 보낼 수 없어요",
        detail: `${
          names.length > 0 ? `${names.join(" · ")} — ` : ""
        }진열에서 내려갔거나 정가가 공구가보다 낮아졌어요. 상품 · 공구가를 수정한 뒤 보내 주세요.`,
      }
    }
  }
}
