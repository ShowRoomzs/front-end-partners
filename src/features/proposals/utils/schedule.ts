import {
  POST_TIMING_LABEL,
  SCHEDULE_DEFAULTS,
  TEASER_LABEL,
} from "@/features/proposals/constants"
import {
  mmdd,
  periodLength,
  replyDueDate,
} from "@/features/proposals/utils/period"
import type {
  ProposalContent,
  ProposalScheduleOverrides,
} from "@/features/proposals/types"
import dayjs from "dayjs"

/** [바꾸기]가 있는 줄 */
export type ScheduleEditableKey = keyof ProposalScheduleOverrides

export interface ScheduleRow {
  key: "REPLY" | "SAMPLE" | "DRAFT" | "CONTRACT" | "POST" | "PERIOD" | "PAYOUT"
  label: string
  /** 일정 글자 — 비면 아직 정해지지 않음 */
  when: string | null
  /** 정해지지 않았을 때 회색 안내(작성 화면) */
  waitText?: string
  /** 문서 비고 칸 */
  note: string
  /** 작성 화면 오른쪽 출처 글자 */
  source?: string
  editable?: ScheduleEditableKey
  /** 바꾼 줄 — 「직접 정함」 */
  custom?: boolean
}

/** 간격 값(바꾸지 않았으면 자동) */
export function scheduleValue(
  content: ProposalContent,
  key: ScheduleEditableKey
): number {
  return content.schedule[key] ?? SCHEDULE_DEFAULTS[key]
}

/**
 * 5 진행 일정(예정) — 자동 7줄(샘플 없음 · 사전 검수 없음이면 그 줄은 빠짐).
 * 날짜가 아니라 간격을 들고 있어서 공구 기간을 바꾸면 따라 움직인다.
 */
export function buildSchedule(
  content: ProposalContent,
  sentAt?: string
): Array<ScheduleRow> {
  const start =
    content.periodType === "DATES" && content.startDate
      ? dayjs(content.startDate)
      : null
  const end =
    content.periodType === "DATES" && content.endDate
      ? dayjs(content.endDate)
      : null
  const days = periodLength(content)
  const beforeOpen = (n: number) =>
    start ? `${mmdd(start.subtract(n, "day"))}까지` : `오픈 ${n}일 전까지`

  const rows: Array<ScheduleRow> = [
    {
      key: "REPLY",
      label: "제안 검토 · 회신",
      when: sentAt
        ? `${mmdd(replyDueDate(content, sentAt))}까지`
        : `보낸 날부터 ${content.replyDays}일`,
      note: "",
      source: "회신 기한에서",
    },
  ]

  if (content.sampleType && content.sampleType !== "NONE") {
    const n = scheduleValue(content, "sampleDays")
    rows.push({
      key: "SAMPLE",
      label: "샘플 발송",
      when:
        content.sampleType === "AFTER_CONFIRM"
          ? `계약 뒤 ${n}일 안`
          : `회신 뒤 ${n}일 안`,
      note: content.sampleComposition ?? "",
      editable: "sampleDays",
      custom: content.schedule.sampleDays !== null,
    })
  }

  if (content.contentGuide.preReview) {
    const n = scheduleValue(content, "draftDaysBeforeOpen")
    rows.push({
      key: "DRAFT",
      label: "콘텐츠 초안 공유",
      when: beforeOpen(n),
      note: "올리기 전에 보내 주세요",
      editable: "draftDaysBeforeOpen",
      custom: content.schedule.draftDaysBeforeOpen !== null,
    })
  }

  rows.push({
    key: "CONTRACT",
    label: "계약",
    when: beforeOpen(scheduleValue(content, "contractDaysBeforeOpen")),
    note: "전자 서명",
    editable: "contractDaysBeforeOpen",
    custom: content.schedule.contractDaysBeforeOpen !== null,
  })

  const guide = content.contentGuide
  const postWhen = (() => {
    if (!content.periodType) return null
    if (guide.postTiming === "ANYTIME") return "공구 기간 안에"
    if (!start) return POST_TIMING_LABEL[guide.postTiming]
    const day =
      guide.postTiming === "DAY_BEFORE_OPEN" ? start.subtract(1, "day") : start
    return `${mmdd(day)} ${POST_TIMING_LABEL[guide.postTiming]}`
  })()
  const teaser = guide.teaserTiming
    ? start
      ? `예고 스토리 ${mmdd(
          start.subtract(
            guide.teaserTiming === "TWO_DAYS_BEFORE" ? 2 : 1,
            "day"
          )
        )}`
      : `예고 스토리 ${TEASER_LABEL[guide.teaserTiming]}`
    : ""
  rows.push({
    key: "POST",
    label: "콘텐츠 게시",
    when: postWhen,
    waitText: "공구 기간을 고르면 채워져요",
    note: teaser,
    source: "게시 시점에서",
  })

  rows.push({
    key: "PERIOD",
    label: "공구 오픈 ~ 마감",
    when:
      start && end
        ? `${mmdd(start)} ~ ${mmdd(end)}`
        : content.periodType === "DAYS" && days
          ? `${days}일 · 날짜 협의`
          : null,
    waitText: "공구 기간을 고르면 채워져요",
    note: days ? `${days}일` : "",
    source: "공구 기간에서",
  })

  rows.push({
    key: "PAYOUT",
    label: "리워드 지급",
    when: "공구 마감 뒤",
    note: "정산이 확정되면 지급",
  })

  return rows
}

/** [바꾸기] 줄의 간격 문장 — 「공구 오픈 [3]일 전까지」 앞뒤 */
export function scheduleEditWords(
  content: ProposalContent,
  key: ScheduleEditableKey
): { before: string; after: string } {
  if (key === "sampleDays") {
    return {
      before: content.sampleType === "AFTER_CONFIRM" ? "계약 뒤" : "회신 뒤",
      after: "일 안",
    }
  }
  return { before: "공구 오픈", after: "일 전까지" }
}
