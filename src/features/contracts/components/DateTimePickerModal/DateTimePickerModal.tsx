import { ModalShell } from "@/common/components/ModalShell/ModalShell"
import CalendarGrid from "@/features/contracts/components/DateTimePickerModal/CalendarGrid"
import TimeSelect from "@/features/contracts/components/DateTimePickerModal/TimeSelect"
import { useCalendarMonth } from "@/features/contracts/components/DateTimePickerModal/useCalendarMonth"
import Btn from "@/features/contracts/components/shared/Btn"
import { FLINK_CLASS } from "@/features/contracts/components/shared/styles"
import { MINUTE_STEP } from "@/features/contracts/constants/rules"
import { cn } from "@/lib/utils"
import dayjs, { type Dayjs } from "dayjs"
import type { ReactNode } from "react"
import { useState } from "react"

interface DateTimePickerModalProps {
  title: string
  /** 일 단위 경계(양끝 포함). 밖은 잠긴다 */
  minDate: Dayjs | null
  maxDate: Dayjs | null
  /**
   * 시각까지 본 하한 — 경계일(minDate)에서 이보다 이른 시각은 고를 수 없다.
   * 서버 H5는 「검토 요청 시각 + 7일」을 분 단위로 보므로 날짜만 잠그면 경계일 오전이 통과해 버린다.
   */
  minDateTime?: Dayjs | null
  /** 현재 값 — 재진입 시 그 달·그 시각으로 연다 */
  value: Dayjs | null
  /** 종료 모달의 앵커(시작 일시) — 격자에 구간을 칠하고 상단 앵커 행을 그린다 */
  rangeStart?: Dayjs | null
  /** 앵커 행의 [변경] — 시작 모달로 되돌아간다 */
  onChangeAnchor?: () => void
  /** 점 표시(검토 요청일 = 오늘) */
  marker?: Dayjs | null
  /** 시안 `.cal-note` */
  note: ReactNode
  /** false면 날짜만 고른다(게시 완료 기한) */
  withTime?: boolean
  defaultTime?: { hour: number; minute: number }
  /** 종료 모달 — 분 목록에 59를 더하고 [23:59 마감] 버튼을 둔다(요청서 K-1 · 시안 C2) */
  endOfDayShortcut?: { hour: number; minute: number }
  timeLabel?: string
  submitLabel: string
  /** 푸터 좌측 요약(`.cal-sum`) */
  renderSummary: (value: Dayjs | null) => ReactNode
  onCancel: () => void
  onSubmit: (value: Dayjs) => void
}

/**
 * 시안 C1·C2 — 달력 모달. 시작·종료를 **각각 다른 모달**에서 고르고, 제한값은 에러가 아니라
 * 선택 자체를 잠근다(§25-6-2). 시각은 시·분 드롭다운으로만 받는다.
 */
export default function DateTimePickerModal(props: DateTimePickerModalProps) {
  const {
    title,
    minDate,
    maxDate,
    minDateTime = null,
    value,
    rangeStart = null,
    onChangeAnchor,
    marker = null,
    note,
    withTime = true,
    defaultTime = { hour: 0, minute: 0 },
    endOfDayShortcut,
    timeLabel = "시각",
    submitLabel,
    renderSummary,
    onCancel,
    onSubmit,
  } = props

  const [selectedDate, setSelectedDate] = useState<Dayjs | null>(
    value ? value.startOf("day") : null
  )
  const [hour, setHour] = useState(value ? value.hour() : defaultTime.hour)
  const [minute, setMinute] = useState(
    value ? value.minute() : defaultTime.minute
  )

  const { month, canPrev, canNext, prev, next } = useCalendarMonth(
    value ?? minDate ?? dayjs(),
    minDate,
    maxDate
  )

  const composed = selectedDate
    ? withTime
      ? selectedDate.hour(hour).minute(minute).second(0).millisecond(0)
      : selectedDate
    : null
  // 시각 하한을 분 단위 선택지(MINUTE_STEP)로 올림한 값 — 경계일에서 고를 수 있는 가장 이른 시각
  const earliest = minDateTime
    ? minDateTime
        .second(0)
        .millisecond(0)
        .minute(Math.ceil(minDateTime.minute() / MINUTE_STEP) * MINUTE_STEP)
    : null
  const tooEarly =
    withTime && composed !== null && earliest !== null
      ? composed.isBefore(earliest)
      : false

  const selectDate = (date: Dayjs) => {
    setSelectedDate(date)
    // 경계일을 고르면 하한보다 이른 시각을 하한으로 끌어올린다 — 잠긴 값이 그대로 남지 않게
    if (withTime && earliest && date.isSame(earliest, "day")) {
      const candidate = date.hour(hour).minute(minute)
      if (candidate.isBefore(earliest)) {
        setHour(earliest.hour())
        setMinute(earliest.minute())
      }
    }
  }

  return (
    <ModalShell
      isOpen
      title={title}
      width={392}
      onClose={onCancel}
      bodyClassName="p-5"
      footer={
        <>
          <span className="mr-auto self-center text-[12px] tabular-nums text-sz-n-700">
            {renderSummary(composed)}
          </span>
          <Btn variant="ghost" onClick={onCancel}>
            취소
          </Btn>
          <Btn
            variant="primary"
            disabled={composed === null || tooEarly}
            onClick={() => composed && !tooEarly && onSubmit(composed)}
          >
            {submitLabel}
          </Btn>
        </>
      }
    >
      {rangeStart && (
        <div className="mb-[14px] flex items-center gap-2 rounded-[6px] border border-sz-n-200 bg-sz-n-50 px-3 py-[9px] text-[12px] tabular-nums text-sz-n-900">
          <span className="text-sz-n-500">시작</span>
          {rangeStart.format("YYYY.MM.DD HH:mm")}
          {onChangeAnchor && (
            <button
              type="button"
              className={cn(FLINK_CLASS, "ml-auto")}
              onClick={onChangeAnchor}
            >
              변경
            </button>
          )}
        </div>
      )}

      <div className="mb-[2px] flex items-center justify-between">
        <button
          type="button"
          aria-label="이전 달"
          disabled={!canPrev}
          onClick={prev}
          className={cn(
            "flex h-7 w-7 items-center justify-center rounded-[6px] border bg-white text-[15px] leading-none",
            canPrev
              ? "border-sz-n-200 text-sz-n-600 hover:border-sz-n-300 hover:bg-sz-n-100 hover:text-sz-n-900"
              : "cursor-not-allowed border-sz-n-100 text-sz-n-300"
          )}
        >
          ‹
        </button>
        <span className="text-[13px] font-semibold tabular-nums text-sz-n-900">
          {month.format("YYYY년 M월")}
        </span>
        <button
          type="button"
          aria-label="다음 달"
          disabled={!canNext}
          onClick={next}
          className={cn(
            "flex h-7 w-7 items-center justify-center rounded-[6px] border bg-white text-[15px] leading-none",
            canNext
              ? "border-sz-n-200 text-sz-n-600 hover:border-sz-n-300 hover:bg-sz-n-100 hover:text-sz-n-900"
              : "cursor-not-allowed border-sz-n-100 text-sz-n-300"
          )}
        >
          ›
        </button>
      </div>

      <div className="my-2 mb-3 text-[11px] leading-[1.6] text-sz-n-500">
        {note}
      </div>

      <CalendarGrid
        month={month}
        min={minDate}
        max={maxDate}
        selected={selectedDate}
        rangeStart={rangeStart}
        marker={marker}
        onSelect={selectDate}
      />

      {withTime && (
        <TimeSelect
          label={timeLabel}
          hour={hour}
          minute={minute}
          onChange={(nextHour, nextMinute) => {
            setHour(nextHour)
            setMinute(nextMinute)
          }}
          extraMinute={endOfDayShortcut?.minute}
          trailing={
            endOfDayShortcut && (
              <button
                type="button"
                onClick={() => {
                  setHour(endOfDayShortcut.hour)
                  setMinute(endOfDayShortcut.minute)
                }}
                className="ml-2.5 h-[30px] cursor-pointer whitespace-nowrap rounded-[6px] border border-sz-accent-500 bg-sz-accent-50 px-2.5 text-[11px] font-medium tabular-nums text-sz-accent-600 hover:bg-sz-accent-100"
              >
                {String(endOfDayShortcut.hour).padStart(2, "0")}:
                {String(endOfDayShortcut.minute).padStart(2, "0")} 마감
              </button>
            )
          }
        />
      )}
      {tooEarly && earliest && (
        <p className="mt-2 text-[11px] text-sz-danger-text">
          {earliest.format("MM.DD")}은{" "}
          <b className="font-semibold">{earliest.format("HH:mm")}</b> 이후로만
          고를 수 있어요 — 지금부터 7일이 지나야 해요.
        </p>
      )}
    </ModalShell>
  )
}
