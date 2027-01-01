import {
  deadlinePath,
  groupBuyDetailPath,
} from "@/features/home/constants/links"
import { CALENDAR_MAX_BAR_ROWS } from "@/features/home/constants/params"
import { useGetHomeCalendar } from "@/features/home/hooks/useHomeQueries"
import type {
  HomeCalendar,
  HomeCalendarDeadline,
  HomeCalendarGroupBuy,
} from "@/features/home/types"
import { holdShortLabel } from "@/features/suspension"
import { cn } from "@/lib/utils"
import dayjs, { type Dayjs } from "dayjs"
import { useMemo, useState } from "react"
import { useNavigate } from "react-router-dom"

const WEEKDAYS = ["일", "월", "화", "수", "목", "금", "토"]
/** 한 날짜에 세워 두는 기한 칩 수 — 넘치면 「+N」 */
const MAX_CHIPS = 2

/** 시안 `.hz .hz-bar.now · .next · .past` */
const BAR_TONE: Record<string, string> = {
  IN_PROGRESS: "bg-sz-accent-500 text-white hover:bg-sz-accent-600",
  UPCOMING: "bg-sz-accent-50 text-sz-accent-600 hover:bg-sz-accent-100",
  ENDED: "bg-sz-n-100 text-sz-n-500 hover:bg-sz-n-200",
}

/** 막대에서는 「공구」를 뺀다 — 「수분 크림 · 판매 중」 */
const shortName = (name: string) => name.replace(/\s*공구$/, "") || name

/** 막대 글자 — 앞의 시각(옅게)과 나머지. 정지 중이면 예정 막대에 「승인 보류」 */
function barLabel(bar: WeekBar): { time?: string; text: string } {
  const { gb } = bar
  const name = shortName(gb.name)
  const end = dayjs(gb.endAt)
  if (!bar.starts) {
    // 앞 주에서 이어진 막대 — 한 칸이면 「~23:59 종료」, 길면 「~10일 23:59 이름」
    if (bar.ends && bar.startCol === bar.endCol)
      return { time: `~${end.format("HH:mm")}`, text: "종료" }
    // 이 주가 걸친 달이 아닌 때에 끝나면 월까지 적는다
    const format = bar.endsInView ? "D일 HH:mm" : "MM.DD HH:mm"
    // 끝나는 주의 막대 — 종료된 공구는 앞 막대에 「종료」가 있어 이름을, 아니면 「종료」를 적는다
    return {
      time: `~${end.format(format)}`,
      text: bar.ends && gb.status !== "ENDED" ? "종료" : name,
    }
  }
  if (gb.status === "ENDED") return { text: `${name} · 종료` }
  if (gb.status === "UPCOMING")
    return {
      time: dayjs(gb.startAt).format("HH:mm"),
      text: gb.hold ? `${name} · ${holdShortLabel(gb.hold)}` : `${name} 오픈`,
    }
  return { text: `${name} · 판매 중` }
}

/** 칩 — 계약 서명만 마감 시각(그날 23:59)을 앞에 적는다 */
function chipLabel(deadline: HomeCalendarDeadline): {
  time?: string
  text: string
} {
  switch (deadline.kind) {
    case "SIGN_DUE":
      return { time: "23:59", text: "계약 서명" }
    case "SHIP_DUE":
      return { text: "발송 기한" }
    default:
      return { text: deadline.label.split(" · ")[0] }
  }
}

/** 칩에 올리면 「계약 서명 · 비타 세럼 공구 · 10.16 23:59 마감」 */
function chipTitle(deadline: HomeCalendarDeadline) {
  const day = dayjs(deadline.date).format("MM.DD")
  const due =
    deadline.kind === "SIGN_DUE"
      ? `${day} 23:59 마감`
      : deadline.kind === "SHIP_DUE"
        ? day
        : `${day}까지`
  return [chipLabel(deadline).text, deadline.groupBuyName, due]
    .filter(Boolean)
    .join(" · ")
}

/** 시안 `.hz .tm` — 막대 · 칩 앞의 시각 */
function Time({ children }: { children: string }) {
  return (
    <span className="mr-1 font-medium tabular-nums opacity-85">{children}</span>
  )
}

interface WeekBar {
  gb: HomeCalendarGroupBuy
  startCol: number
  endCol: number
  /** 이 주에서 시작 / 끝나는가 — 둥근 모서리 */
  starts: boolean
  ends: boolean
  /** 끝나는 달이 이 주가 걸친 달인가 — 아니면 막대 시각에 월까지 적는다 */
  endsInView: boolean
  row: number
}

interface CalendarWeek {
  days: Array<Dayjs>
  bars: Array<WeekBar>
  /** 막대 줄 수(기한 칩은 그 아래 줄) */
  rows: number
  /** 3줄을 넘어 접힌 막대 수(칸별) */
  overflow: Array<number>
}

function buildWeeks(month: Dayjs, data: HomeCalendar | undefined) {
  const first = month.startOf("month")
  const gridStart = first.subtract(first.day(), "day")
  const last = month.endOf("month").startOf("day")
  const gridEnd = last.add(6 - last.day(), "day")
  const weeks: Array<CalendarWeek> = []

  for (
    let weekStart = gridStart;
    !weekStart.isAfter(gridEnd);
    weekStart = weekStart.add(7, "day")
  ) {
    const days = Array.from({ length: 7 }, (_, i) => weekStart.add(i, "day"))
    const weekEnd = days[6]
    const rowsEnd: Array<number> = []
    const overflow = Array<number>(7).fill(0)
    const bars: Array<WeekBar> = []

    const overlapping = (data?.groupBuys ?? [])
      .map(gb => ({
        gb,
        start: dayjs(gb.startAt).startOf("day"),
        end: dayjs(gb.endAt).startOf("day"),
      }))
      .filter(
        ({ start, end }) => !end.isBefore(weekStart) && !start.isAfter(weekEnd)
      )
      .sort((a, b) => a.start.valueOf() - b.start.valueOf())

    for (const { gb, start, end } of overlapping) {
      const startCol = start.isBefore(weekStart)
        ? 0
        : start.diff(weekStart, "day")
      const endCol = end.isAfter(weekEnd) ? 6 : end.diff(weekStart, "day")
      // 겹치는 공구는 줄을 쌓는다 — 동시에 몇 개가 도는지 보이게
      let row = rowsEnd.findIndex(lastCol => lastCol < startCol)
      if (row === -1) row = rowsEnd.length
      rowsEnd[row] = endCol
      if (row >= CALENDAR_MAX_BAR_ROWS) {
        for (let col = startCol; col <= endCol; col++) overflow[col] += 1
        continue
      }
      bars.push({
        gb,
        startCol,
        endCol,
        starts: !start.isBefore(weekStart),
        ends: !end.isAfter(weekEnd),
        endsInView: !end.isAfter(weekEnd.endOf("month")),
        row,
      })
    }
    weeks.push({
      days,
      bars,
      rows: Math.min(Math.max(rowsEnd.length, 1), CALENDAR_MAX_BAR_ROWS),
      overflow,
    })
  }
  return weeks
}

/**
 * 공구 일정 월 달력 — 시안 `.hz`(쇼룸 스튜디오 03 홈 달력과 같은 문법 · 16 홈 rev.11).
 * 공구는 시작 ~ 종료 가로 막대(진행 중 인디고 · 예정 연한 인디고 · 종료 회색), 하루짜리 내 기한
 * (계약 서명 · 발송 기한)은 주황 칩, 오늘은 날짜 동그라미, 아래 한 줄 요약(이번 달 남은 기한 · 다음 공구).
 * 막대 · 칩을 누르면 해당 공구 · 계약 상세. 정지 중이면 예정 막대에 「승인 보류」.
 */
export default function GroupBuyCalendar({
  isFirst = false,
}: {
  /** 첫 공구 가이드 중 — 아래 요약을 「첫 공구 … 10.20 10:00 오픈」으로 */
  isFirst?: boolean
}) {
  const navigate = useNavigate()
  const [month, setMonth] = useState(() => dayjs().startOf("month"))
  const monthKey = month.format("YYYY-MM")
  const { data } = useGetHomeCalendar(monthKey)

  const weeks = useMemo(() => buildWeeks(month, data), [month, data])
  const holidays = useMemo(
    () => new Map((data?.holidays ?? []).map(h => [h.date, h.name])),
    [data]
  )
  const deadlinesByDay = useMemo(() => {
    const map = new Map<string, Array<HomeCalendarDeadline>>()
    for (const deadline of data?.deadlines ?? []) {
      map.set(deadline.date, [...(map.get(deadline.date) ?? []), deadline])
    }
    return map
  }, [data])
  const today = dayjs().format("YYYY-MM-DD")
  const isBlank =
    !!data && data.groupBuys.length === 0 && data.deadlines.length === 0

  // 아래 한 줄 요약 — 이번 달(보는 달)의 남은 기한 · 다음 공구
  const remainingDeadlines = (data?.deadlines ?? []).filter(
    d => d.date >= today && d.date.startsWith(monthKey)
  ).length
  const nextGroupBuy = (data?.groupBuys ?? [])
    .filter(gb => gb.status === "UPCOMING")
    .sort((a, b) => dayjs(a.startAt).valueOf() - dayjs(b.startAt).valueOf())[0]

  const openDeadline = (deadline: HomeCalendarDeadline) =>
    navigate(deadlinePath(deadline))

  return (
    <div className="overflow-hidden rounded-[8px] border border-sz-n-200 bg-white">
      <div className="flex items-center gap-3 border-b border-sz-n-100 px-4 py-3">
        <span className="text-[13px] font-semibold text-sz-n-900">
          {month.format("YYYY년 M월")}
        </span>
        <CalendarLegend />
        <span className="flex gap-1">
          <MonthArrow
            label={`이전 달 · ${month.subtract(1, "month").format("M")}월`}
            onClick={() => setMonth(prev => prev.subtract(1, "month"))}
          >
            ‹
          </MonthArrow>
          <MonthArrow
            label={`다음 달 · ${month.add(1, "month").format("M")}월`}
            onClick={() => setMonth(prev => prev.add(1, "month"))}
          >
            ›
          </MonthArrow>
        </span>
      </div>

      <div className="grid grid-cols-7 border-b border-sz-n-100">
        {WEEKDAYS.map((label, index) => (
          <div
            key={label}
            className={cn(
              "py-1.5 text-center text-[11px] text-sz-n-500",
              index === 0 && "text-sz-danger-text",
              index === 6 && "text-sz-accent-600"
            )}
          >
            {label}
          </div>
        ))}
      </div>

      {weeks.map(week => (
        <div
          key={week.days[0].format("YYYY-MM-DD")}
          // 시안 `.hz-wk` — 날짜 줄 → 막대 줄(겹치면 아래로) → 기한 칩 줄. 높이는 내용만큼, 최소 92
          className="relative grid min-h-[92px] auto-rows-min grid-cols-7 content-start border-b border-sz-n-100 pb-1.5"
        >
          <div className="pointer-events-none absolute inset-0 grid grid-cols-7">
            {week.days.map(date => (
              <i
                key={date.date()}
                className="border-r border-[#F4F5F7] last:border-r-0"
              />
            ))}
          </div>

          {week.days.map((date, col) => {
            const key = date.format("YYYY-MM-DD")
            const holiday = holidays.get(key)
            const outside = date.month() !== month.month()
            const isToday = key === today
            return (
              <div
                key={key}
                style={{ gridRow: 1, gridColumn: col + 1 }}
                className={cn(
                  "relative px-2 pt-1.5 pb-0.5 text-[12px] leading-[22px] text-sz-n-700 tabular-nums",
                  outside && "text-sz-n-400",
                  date.day() === 6 &&
                    (outside ? "text-[#A9B7EC]" : "text-sz-accent-600"),
                  (date.day() === 0 || (holiday && date.day() !== 6)) &&
                    (outside ? "text-[#E3A9A9]" : "text-sz-danger-text")
                )}
              >
                {isToday ? (
                  <span className="-ml-1 inline-flex h-[22px] w-[22px] items-center justify-center rounded-full bg-sz-accent-500 font-semibold text-white">
                    {date.date()}
                  </span>
                ) : (
                  date.date()
                )}
                {holiday && (
                  <em className="ml-1 text-[10px] not-italic opacity-80">
                    {holiday}
                  </em>
                )}
                {week.overflow[col] > 0 && (
                  <span className="absolute top-2 right-1.5 text-[10px] leading-[18px] font-semibold text-sz-n-600">
                    +{week.overflow[col]}
                  </span>
                )}
              </div>
            )
          })}

          {week.bars.map(bar => {
            const label = barLabel(bar)
            return (
              <button
                key={bar.gb.groupBuyId}
                type="button"
                onClick={() => navigate(groupBuyDetailPath(bar.gb.groupBuyId))}
                title={`${bar.gb.name} 상세 보기`}
                className={cn(
                  "relative z-[1] my-0.5 h-[22px] min-w-0 cursor-pointer truncate px-2 text-left text-[11px] leading-[22px] font-semibold",
                  BAR_TONE[bar.gb.status] ?? BAR_TONE.UPCOMING,
                  bar.starts && "ml-1 rounded-l-[6px]",
                  bar.ends && "mr-1 rounded-r-[6px]"
                )}
                style={{
                  gridRow: 2 + bar.row,
                  gridColumn: `${bar.startCol + 1} / ${bar.endCol + 2}`,
                }}
              >
                {label.time && <Time>{label.time}</Time>}
                {label.text}
              </button>
            )
          })}

          {week.days.map((date, col) => {
            const key = date.format("YYYY-MM-DD")
            const deadlines = deadlinesByDay.get(key) ?? []
            if (deadlines.length === 0) return null
            return (
              <div
                key={key}
                className="relative z-[1] mx-1 mt-0.5 flex min-w-0 flex-col gap-0.5"
                style={{ gridRow: 2 + week.rows, gridColumn: col + 1 }}
              >
                {deadlines.slice(0, MAX_CHIPS).map(deadline => {
                  const label = chipLabel(deadline)
                  return (
                    <button
                      key={`${deadline.kind}-${deadline.targetType}-${deadline.targetId}`}
                      type="button"
                      onClick={() => openDeadline(deadline)}
                      title={chipTitle(deadline)}
                      className={cn(
                        "w-full cursor-pointer truncate rounded-[5px] border border-transparent px-1.5 py-px text-left text-[10px] leading-[1.55] font-semibold",
                        key < today
                          ? "bg-sz-n-100 text-sz-n-500"
                          : "bg-sz-warning-bg text-sz-warning-text hover:bg-[#EEDDC1]"
                      )}
                    >
                      {label.time && <Time>{label.time}</Time>}
                      {label.text}
                    </button>
                  )
                })}
                {deadlines.length > MAX_CHIPS && (
                  <span
                    title={deadlines.slice(MAX_CHIPS).map(chipTitle).join("\n")}
                    className="px-0.5 text-[10px] font-semibold text-sz-n-600"
                  >
                    +{deadlines.length - MAX_CHIPS}
                  </span>
                )}
              </div>
            )
          })}
        </div>
      ))}

      <div className="flex items-center gap-3 px-4 py-2.5 text-[11px] text-sz-n-600">
        {isBlank ? (
          <span>공구가 생기면 기간과 기한이 보여요</span>
        ) : (
          <>
            {/* 시안 H2 — 남은 기한이 없으면 다음 공구만 */}
            {(remainingDeadlines > 0 || !nextGroupBuy) && (
              <span>
                이번 달 남은 기한{" "}
                <b className="font-semibold text-sz-n-900">
                  {remainingDeadlines}건
                </b>
              </span>
            )}
            {nextGroupBuy && (
              <>
                {remainingDeadlines > 0 && (
                  <span className="h-2.5 w-px bg-sz-n-200" />
                )}
                <span>
                  {isFirst ? "첫 공구" : "다음 공구"}{" "}
                  <b className="font-semibold text-sz-n-900">
                    {shortName(nextGroupBuy.name)} ·{" "}
                    {dayjs(nextGroupBuy.startAt).format(
                      isFirst ? "MM.DD HH:mm" : "MM.DD"
                    )}{" "}
                    오픈
                    {nextGroupBuy.hold &&
                      ` · ${holdShortLabel(nextGroupBuy.hold)}`}
                  </b>
                </span>
              </>
            )}
          </>
        )}
      </div>
    </div>
  )
}

function MonthArrow(props: {
  label: string
  onClick: () => void
  children: string
}) {
  return (
    <button
      type="button"
      aria-label={props.label}
      onClick={props.onClick}
      className="h-[26px] min-w-[26px] cursor-pointer rounded-[6px] border border-sz-n-200 bg-white text-[13px] leading-none text-sz-n-600 hover:bg-sz-n-50 hover:text-sz-n-900"
    >
      {props.children}
    </button>
  )
}

/** 시안 `.hz-lg` — 판매 중인 공구 · 예정 · 종료 · 내 기한 */
function CalendarLegend() {
  const swatch = "mr-[5px] inline-block h-2 w-2.5 rounded-[2px] align-[0]"
  return (
    <span className="ml-auto flex gap-3 text-[11px] text-sz-n-600">
      <span>
        <i className={cn(swatch, "bg-sz-accent-500")} />
        판매 중인 공구
      </span>
      <span>
        <i className={cn(swatch, "bg-sz-accent-50")} />
        예정
      </span>
      <span>
        <i className={cn(swatch, "bg-sz-n-100")} />
        종료
      </span>
      <span>
        <i className={cn(swatch, "bg-sz-warning-bg")} />내 기한
      </span>
    </span>
  )
}
