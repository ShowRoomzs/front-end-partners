import {
  contractDetailPath,
  groupBuyDetailPath,
} from "@/features/home/constants/links"
import { CALENDAR_MAX_BAR_ROWS } from "@/features/home/constants/params"
import { useGetHomeCalendar } from "@/features/home/hooks/useHomeQueries"
import type {
  HomeCalendar,
  HomeCalendarDeadline,
  HomeCalendarGroupBuy,
} from "@/features/home/types"
import { cn } from "@/lib/utils"
import dayjs, { type Dayjs } from "dayjs"
import { useMemo, useState } from "react"
import { useNavigate } from "react-router-dom"

const WEEKDAYS = ["일", "월", "화", "수", "목", "금", "토"]
/** 막대 줄 — 날짜 줄 아래 28px부터, 줄마다 21px(막대 18px + 간격) */
const BAR_TOP = 28
const BAR_STEP = 21

/** 시안 `.hz .hz-bar.now · .next · .past` */
const BAR_TONE: Record<string, string> = {
  IN_PROGRESS: "bg-sz-accent-500 text-white hover:bg-sz-accent-600",
  UPCOMING: "bg-sz-accent-50 text-sz-accent-600 hover:bg-sz-accent-100",
  ENDED: "bg-sz-n-100 text-sz-n-500 hover:bg-sz-n-200",
}

/** 막대 첫 칸 라벨 — 「수분 크림 · 판매 중」 · 「10:00 리필 오픈」 · 「클렌징 폼 · 종료」. 정지 중이면 예정 막대에 「승인 보류」 */
function barLabel(gb: HomeCalendarGroupBuy) {
  if (gb.status === "ENDED") return `${gb.name} · 종료`
  if (gb.status === "UPCOMING") {
    if (gb.hold) return `${gb.name} · ${gb.hold.label.split(" · ")[0]}`
    return `${dayjs(gb.startAt).format("HH:mm")} ${gb.name} 오픈`
  }
  return `${gb.name} · 판매 중`
}

/** 서버 라벨 「서명 기한 · 공구명」 → 칩에는 짧게(시안 「계약 서명」 · 「발송 기한」) */
function chipLabel(deadline: HomeCalendarDeadline) {
  if (deadline.kind === "SIGN_DUE") return "계약 서명"
  if (deadline.kind === "SHIP_DUE") return "발송 기한"
  return deadline.label.split(" · ")[0]
}

interface WeekBar {
  gb: HomeCalendarGroupBuy
  startCol: number
  endCol: number
  /** 이 주에서 시작 / 끝나는가 — 둥근 모서리 */
  starts: boolean
  ends: boolean
  row: number
}

interface CalendarWeek {
  days: Array<Dayjs>
  bars: Array<WeekBar>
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
        row,
      })
    }
    weeks.push({ days, bars, overflow })
  }
  return weeks
}

/**
 * 공구 일정 월 달력 — 시안 `.hz`(쇼룸 스튜디오 03 홈 달력과 같은 문법 · 16 홈 rev.11).
 * 공구는 시작 ~ 종료 가로 막대(진행 중 인디고 · 예정 연한 인디고 · 종료 회색), 하루짜리 내 기한
 * (계약 서명 · 발송 기한)은 주황 칩, 오늘은 날짜 동그라미, 아래 한 줄 요약(이번 달 남은 기한 · 다음 공구).
 * 막대 · 칩을 누르면 해당 공구 · 계약 상세. 정지 중이면 예정 막대에 「승인 보류」.
 */
export default function GroupBuyCalendar() {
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
    navigate(
      deadline.targetType === "CONTRACT"
        ? contractDetailPath(deadline.targetId)
        : groupBuyDetailPath(deadline.targetId)
    )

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
          className="relative grid grid-cols-7 border-b border-sz-n-100"
        >
          {week.days.map((date, col) => {
            const key = date.format("YYYY-MM-DD")
            const holiday = holidays.get(key)
            const outside = date.month() !== month.month()
            const deadlines = deadlinesByDay.get(key) ?? []
            const isToday = key === today
            const isPast = key < today
            return (
              <div
                key={key}
                className="relative h-[114px] border-l border-[#F4F5F7] first:border-l-0"
              >
                <div
                  className={cn(
                    "px-2 pt-1.5 text-[12px] leading-[22px] text-sz-n-700 tabular-nums",
                    date.day() === 6 && "text-sz-accent-600",
                    (date.day() === 0 || holiday) && "text-sz-danger-text",
                    outside && "opacity-50"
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
                </div>
                {week.overflow[col] > 0 && (
                  <span className="absolute top-2 right-1.5 text-[10px] font-semibold text-sz-n-600">
                    +{week.overflow[col]}
                  </span>
                )}
                {deadlines.length > 0 && (
                  <button
                    type="button"
                    onClick={() => openDeadline(deadlines[0])}
                    title={deadlines.map(d => d.label).join("\n")}
                    className={cn(
                      "absolute right-1 bottom-1.5 left-1 z-[1] cursor-pointer truncate rounded-[5px] px-1.5 py-px text-left text-[10px] font-semibold",
                      isPast
                        ? "bg-sz-n-100 text-sz-n-500"
                        : "bg-sz-warning-bg text-sz-warning-text hover:bg-[#EEDDC1]"
                    )}
                  >
                    {chipLabel(deadlines[0])}
                    {deadlines.length > 1 && ` 외 ${deadlines.length - 1}`}
                  </button>
                )}
              </div>
            )
          })}

          {week.bars.map(bar => {
            const span = bar.endCol - bar.startCol + 1
            const inset = (bar.starts ? 4 : 0) + (bar.ends ? 4 : 0)
            const label = bar.starts
              ? barLabel(bar.gb)
              : bar.ends
                ? `~${dayjs(bar.gb.endAt).format("HH:mm")} 종료`
                : bar.gb.name
            return (
              <button
                key={bar.gb.groupBuyId}
                type="button"
                onClick={() => navigate(groupBuyDetailPath(bar.gb.groupBuyId))}
                title={`${bar.gb.name} 공구 상세 보기`}
                className={cn(
                  "absolute z-[1] flex h-[18px] cursor-pointer items-center overflow-hidden px-2 text-[11px] font-semibold text-ellipsis whitespace-nowrap",
                  BAR_TONE[bar.gb.status] ?? BAR_TONE.UPCOMING,
                  bar.starts && "rounded-l-[6px]",
                  bar.ends && "rounded-r-[6px]"
                )}
                style={{
                  left: `calc(${bar.startCol} * 100% / 7 + ${bar.starts ? 4 : 0}px)`,
                  width: `calc(${span} * 100% / 7 - ${inset}px)`,
                  top: BAR_TOP + bar.row * BAR_STEP,
                }}
              >
                <span className="truncate">{label}</span>
              </button>
            )
          })}
        </div>
      ))}

      <div className="flex items-center gap-3 px-4 py-2.5 text-[11px] text-sz-n-600">
        {isBlank ? (
          <span>공구가 생기면 기간과 기한이 보여요</span>
        ) : (
          <>
            <span>
              이번 달 남은 기한{" "}
              <b className="font-semibold text-sz-n-900">
                {remainingDeadlines}건
              </b>
            </span>
            {nextGroupBuy && (
              <>
                <span className="h-2.5 w-px bg-sz-n-200" />
                <span>
                  다음 공구{" "}
                  <b className="font-semibold text-sz-n-900">
                    {nextGroupBuy.name} ·{" "}
                    {dayjs(nextGroupBuy.startAt).format("MM.DD")} 오픈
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
