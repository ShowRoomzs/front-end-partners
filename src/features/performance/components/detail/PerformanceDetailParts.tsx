import type { PerformanceFigure } from "@/features/performance/types"
import { figureOffText } from "@/features/performance/utils/detail"
import {
  formatFigure,
  type FigureUnit,
} from "@/features/performance/utils/format"
import { cn } from "@/lib/utils"
import type { ReactNode } from "react"

/*
  성과 상세(ui-partner-12 rev.15 `.sx`) 카드 안 부품 — 값은 시안 `.k4` · `.hb` · `.est` · `.neg` · `.sub`.
  틀(카드 · 패널)은 `common/components/DetailLayout`.
*/

/** 시안 `.est` — 라벨 옆 회색 「예정」 */
export function Est() {
  return (
    <span className="ml-1.5 inline-block rounded-[3px] bg-sz-n-100 px-[5px] py-px align-[2px] text-[11px] font-medium text-sz-n-600">
      예정
    </span>
  )
}

export interface K4Item {
  label: ReactNode
  figure?: PerformanceFigure | null
  unit?: FigureUnit
  /** figure 대신 직접 그릴 값 */
  value?: ReactNode
  sub?: ReactNode
}

/** 시안 `.k4`(4칸) · `.k4.c3`(3칸) — 칸 사이 세로줄 · 값 21/600 · 글자 상태는 15/500 회색 */
export function K4(props: { items: Array<K4Item>; cols?: 3 | 4 }) {
  const { items, cols = 4 } = props
  return (
    <div className={cn("grid", cols === 4 ? "grid-cols-4" : "grid-cols-3")}>
      {items.map((item, index) => {
        const off =
          item.value === undefined
            ? (figureOffText(item.figure) ??
              (item.figure?.value == null ? "—" : null))
            : null
        return (
          <div
            key={index}
            className="min-w-0 border-l border-sz-n-100 px-4 first:border-l-0 first:pl-0"
          >
            <div className="text-[12px] text-sz-n-600">
              {item.label}
              {item.figure?.state === "PROJECTED" && <Est />}
            </div>
            {off ? (
              <div className="my-1 text-[15px] font-medium leading-[28px] text-sz-n-500">
                {off}
              </div>
            ) : (
              <div className="my-1 whitespace-nowrap text-[21px] font-semibold tabular-nums text-sz-n-900">
                {item.value !== undefined
                  ? item.value
                  : formatFigure(item.figure, item.unit ?? "plain")}
              </div>
            )}
            {item.sub !== undefined && (
              <div className="truncate text-[11px] text-sz-n-500">
                {item.sub}
              </div>
            )}
          </div>
        )
      })}
    </div>
  )
}

/** 시안 `.hb` — 라벨 128 · 막대 8px · 값 150(오른쪽 작은 보조) */
export function HBar(props: {
  label: ReactNode
  /** 0 ~ 100 · 두 칸이면 여 · 남 */
  width?: number
  split?: { female: number; male: number }
  value: ReactNode
  note?: ReactNode
}) {
  const { label, width = 0, split, value, note } = props
  return (
    <div className="flex items-center gap-3 py-1.5 text-[13px]">
      <span className="w-32 flex-none text-sz-n-700">{label}</span>
      <span className="flex h-2 flex-1 overflow-hidden rounded-[4px] bg-sz-n-100">
        {split ? (
          <>
            <i
              className="block h-full bg-[#D9455F]"
              style={{ width: `${split.female}%` }}
            />
            <i
              className="block h-full bg-[#3B5BDB]"
              style={{ width: `${split.male}%` }}
            />
          </>
        ) : (
          <i
            className="block h-full bg-sz-accent-500"
            style={{ width: `${Math.min(100, Math.max(0, width))}%` }}
          />
        )}
      </span>
      <span className="w-[150px] flex-none whitespace-nowrap text-right font-medium tabular-nums text-sz-n-900">
        {value}
        {note !== undefined && (
          <small className="ml-1.5 text-[12px] font-normal text-sz-n-500">
            {note}
          </small>
        )}
      </span>
    </div>
  )
}

/** 시안 `.sub` — 카드 안 작은 소제목 */
export function SubTitle({ children }: { children: ReactNode }) {
  return (
    <div className="mb-1.5 mt-3.5 text-[12px] font-semibold text-sz-n-700">
      {children}
    </div>
  )
}

/** 시안 `.cd-t` — 구분선 위 소제목(날짜별 · 시간대별) */
export function DividerTitle(props: {
  children: ReactNode
  right?: ReactNode
}) {
  return (
    <div className="mb-2 mt-4 flex items-center border-t border-sz-n-100 pt-3.5 text-[12px] text-sz-n-600">
      {props.children}
      {props.right !== undefined && (
        <span className="ml-auto flex items-center gap-1.5">{props.right}</span>
      )}
    </div>
  )
}

/** 시안 `.neg` — 패널 안 회색 상자(원래 · 요청 · 제안 리워드) */
export function NegBox(props: {
  rows: Array<{ label: ReactNode; value: ReactNode }>
}) {
  return (
    <div className="mt-3 rounded-[6px] bg-sz-n-50 px-3 py-2.5">
      {props.rows.map((row, index) => (
        <div
          key={index}
          className="flex justify-between gap-3 py-[3px] text-[12px]"
        >
          <span className="text-sz-n-600">{row.label}</span>
          <b className="font-semibold tabular-nums text-sz-n-900">
            {row.value}
          </b>
        </div>
      ))}
    </div>
  )
}

/** 패널 금액 칸이 글자일 때(시안 `.big.off`) — 17/600 회색 */
export function OffAmount({ children }: { children: ReactNode }) {
  return (
    <span className="text-[17px] font-semibold leading-8 text-sz-n-500">
      {children}
    </span>
  )
}
