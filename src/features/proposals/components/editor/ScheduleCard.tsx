import Btn from "@/features/contracts/components/shared/Btn"
import type { CardProps } from "@/features/proposals/components/editor/ProposalCards"
import { EditorCard, Hint } from "@/features/proposals/components/editor/parts"
import { NARROW_INPUT, toNumberOrNull } from "@/features/proposals/utils/editor"
import {
  PROPOSAL_LIMITS,
  SCHEDULE_DEFAULTS,
} from "@/features/proposals/constants"
import { mmdd } from "@/features/proposals/utils/period"
import {
  buildSchedule,
  scheduleEditWords,
  scheduleValue,
  type ScheduleEditableKey,
} from "@/features/proposals/utils/schedule"
import { cn } from "@/lib/utils"
import dayjs from "dayjs"
import { useState } from "react"

/** 간격이 범위 밖이면 빨간 안내 — 계약은 3일 전보다 늦게 못 잡는다 */
function rangeError(key: ScheduleEditableKey, value: number | null) {
  if (value === null) return "숫자를 입력해 주세요"
  if (
    key === "contractDaysBeforeOpen" &&
    value < PROPOSAL_LIMITS.contractMinDaysBeforeOpen
  )
    return "계약은 서명 기한 때문에 공구 오픈 3일 전보다 늦게 잡을 수 없어요"
  if (value < 1 || value > 30) return "1~30일 안에서 정해 주세요"
  return null
}

/**
 * 5 진행 일정(예정) — 자동 7줄 · 줄마다 [바꾸기](12.20 확정 · 최종 검토 2-04).
 * [바꾸기] = 줄 아래 간격 입력 + 바뀔 날짜 미리 보기 + [취소] [적용] · Enter 적용 · Esc 취소.
 * 날짜가 아니라 간격이라 공구 기간을 바꾸면 따라 움직인다 · 바꾼 줄 = 「직접 정함」 · [자동 간격으로].
 */
export default function ScheduleCard(props: CardProps) {
  const { content, onChange } = props
  const rows = buildSchedule(content)
  const [editing, setEditing] = useState<ScheduleEditableKey | null>(null)
  const [draft, setDraft] = useState<string>("")

  const open = (key: ScheduleEditableKey) => {
    setEditing(key)
    setDraft(String(scheduleValue(content, key)))
  }
  const draftValue = toNumberOrNull(draft, 2)
  const error = editing ? rangeError(editing, draftValue) : null
  const apply = () => {
    if (!editing || error || draftValue === null) return
    onChange({
      schedule: {
        ...content.schedule,
        [editing]:
          draftValue === SCHEDULE_DEFAULTS[editing] ? null : draftValue,
      },
    })
    setEditing(null)
  }
  const resetAuto = () => {
    if (!editing) return
    onChange({ schedule: { ...content.schedule, [editing]: null } })
    setEditing(null)
  }
  const preview = (() => {
    if (!editing || draftValue === null || error) return null
    if (editing === "sampleDays") return null
    if (content.periodType !== "DATES" || !content.startDate) return null
    return `${mmdd(dayjs(content.startDate).subtract(draftValue, "day"))}까지`
  })()

  return (
    <EditorCard
      section="schedule"
      no={5}
      title="진행 일정(예정)"
      note="자동으로 채워지고 줄마다 바꿀 수 있어요 · 문서에 「예정」으로 표시돼요"
    >
      <ol className="m-0 list-none rounded-[6px] border border-sz-n-200 p-0">
        {rows.map((row, index) => {
          const isEditing =
            row.editable !== undefined && editing === row.editable
          return (
            <li
              key={row.key}
              className={cn(
                "flex flex-wrap items-center gap-x-3 border-b border-sz-n-100 px-3 py-2 text-[12px] last:border-b-0",
                isEditing && "bg-sz-n-50"
              )}
            >
              <b className="font-medium text-sz-n-900">
                <span className="inline-block w-5 font-normal tabular-nums text-sz-n-400">
                  {index + 1}
                </span>
                {row.label}
                {row.custom && (
                  <em className="ml-1.5 text-[11px] not-italic text-sz-n-500">
                    직접 정함
                  </em>
                )}
              </b>
              <span
                className={cn(
                  "ml-auto tabular-nums",
                  row.when ? "text-sz-n-600" : "text-sz-n-400"
                )}
              >
                {row.when ?? row.waitText}
              </span>
              <span className="w-[84px] shrink-0 text-right text-[11px]">
                {row.editable ? (
                  <button
                    type="button"
                    className="text-sz-accent-600 hover:underline"
                    onClick={() =>
                      isEditing ? setEditing(null) : open(row.editable!)
                    }
                  >
                    바꾸기
                  </button>
                ) : (
                  <span className="text-sz-n-400">{row.source}</span>
                )}
              </span>
              {isEditing && row.editable && (
                <>
                  <div className="flex basis-full items-center gap-2 pt-2.5 pb-1 pl-5">
                    <span className="text-sz-n-700">
                      {scheduleEditWords(content, row.editable).before}
                    </span>
                    <input
                      aria-label={`${row.label} 간격`}
                      autoFocus
                      inputMode="numeric"
                      className={cn(
                        NARROW_INPUT,
                        error && "border-sz-danger-text"
                      )}
                      value={draft}
                      onChange={event => setDraft(event.target.value)}
                      onKeyDown={event => {
                        if (event.key === "Enter") {
                          event.preventDefault()
                          apply()
                        }
                        if (event.key === "Escape") {
                          event.preventDefault()
                          event.stopPropagation()
                          setEditing(null)
                        }
                      }}
                    />
                    <span className="text-sz-n-700">
                      {scheduleEditWords(content, row.editable).after}
                    </span>
                    {preview && (
                      <span className="text-sz-n-600 tabular-nums">
                        → {preview}
                      </span>
                    )}
                    <span className="flex-1" />
                    {row.custom && (
                      <button
                        type="button"
                        className="px-1 text-[11px] text-sz-n-500 hover:text-sz-n-700"
                        onClick={resetAuto}
                      >
                        자동 간격으로
                      </button>
                    )}
                    <Btn
                      className="h-[30px] px-3"
                      onClick={() => setEditing(null)}
                    >
                      취소
                    </Btn>
                    <Btn
                      variant="primary"
                      className="h-[30px] px-3"
                      disabled={Boolean(error)}
                      onClick={apply}
                    >
                      적용
                    </Btn>
                  </div>
                  {error && (
                    <div className="basis-full pt-0.5 pb-1 pl-5 text-[11px] text-sz-danger-text">
                      {error}
                    </div>
                  )}
                </>
              )}
            </li>
          )
        })}
      </ol>
      <Hint>
        자동 간격 = 샘플 발송 <b>회신 뒤 3일</b>(샘플을 「공구 확정 뒤」로
        고르면 <b>계약 뒤 3일</b>) · 콘텐츠 초안 <b>오픈 4일 전</b> · 계약{" "}
        <b>오픈 3일 전</b>(계약 서명 기한과 같아요) · 샘플이 「없음」이거나 사전
        검수가 「없음」이면 그 줄은 빠져요 · 콘텐츠 게시는 콘텐츠 가이드의 게시
        시점에서 바꿔요
      </Hint>
    </EditorCard>
  )
}
