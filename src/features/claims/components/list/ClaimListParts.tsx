import Btn from "@/features/contracts/components/shared/Btn"
import { INPUT_CLASS } from "@/features/contracts/components/shared/styles"
import { SELECT_CHEVRON_STYLE } from "@/features/contracts/constants/params"
import {
  CLAIM_REASON_OPTIONS,
  CLAIM_TAB_LABEL,
  CLAIM_TAB_OPTIONS,
  CLAIM_TYPE_OPTIONS,
  MAX_PERIOD_DAYS,
  PERIOD_OPTIONS,
  periodRange,
} from "@/features/claims/constants/params"
import type {
  ClaimListParams,
  ClaimPeriodPreset,
  ClaimReason,
  ClaimSummaryResponse,
  ClaimTab,
  ClaimType,
} from "@/features/claims/types"
import { cn } from "@/lib/utils"
import dayjs from "dayjs"
import { Check } from "lucide-react"
import type { ReactNode } from "react"
import { GuideButton } from "@/features/guide"

export const SELECT_SM_CLASS =
  "h-8 cursor-pointer appearance-none rounded-[6px] border border-sz-n-300 bg-white py-0 pl-2.5 pr-8 text-[13px] text-sz-n-900 outline-none focus:border-sz-accent-500 focus:ring-[3px] focus:ring-sz-accent-50"

/**
 * 처리 대기 바(11 rev.6 · 12.11 대표 확정) — 브랜드가 할 일만 센다. 회수 대기 · 지연은 바에서 뺐다
 * (소비자가 보내는 단계 · 탭과 행 「지연」 칩으로만). 시안은 「입고 확인」 · 「검수」 · 「재발송」 3칸이다.
 * 서버 KPI는 앞의 둘을 `inspection` 하나로 합쳐 주므로(AK-27 대기) 배포본은 2칸으로 두고, 3칸은 개발 모드에서만 보인다.
 */
function kpiItems(
  kpi: ClaimSummaryResponse["kpi"] | undefined
): Array<{ label: string; count: number; tab: ClaimTab }> {
  const reship = {
    label: "재발송",
    count: kpi?.reship ?? 0,
    tab: "RESHIP" as const,
  }
  // 개발 모드 목업 — 서버가 입고 확인 전과 검수 대기를 나눠 주면 그 값으로 바꾼다
  const receipt =
    import.meta.env.DEV && kpi ? Math.min(1, kpi.inspection) : null
  if (!kpi || receipt === null) {
    return [
      {
        label: "입고 확인 · 검수",
        count: kpi?.inspection ?? 0,
        tab: "INSPECTION",
      },
      reship,
    ]
  }
  return [
    { label: "입고 확인", count: receipt, tab: "INSPECTION" },
    { label: "검수", count: kpi.inspection - receipt, tab: "INSPECTION" },
    reship,
  ]
}

/**
 * 반품·교환 관리 상단 — 제목 · 처리 대기 바. 판매 관리와는 사이드바 별도 메뉴라 1차 탭이 없다(12.11).
 * 바는 검색 조건과 무관한 전체 기준이라 검색 결과가 없어도 숫자가 남는다(A0s).
 */
export function ClaimsHeader(props: {
  tab: ClaimTab
  summary: ClaimSummaryResponse | undefined
  onSelectTab: (tab: ClaimTab) => void
}) {
  const { tab, summary, onSelectTab } = props

  return (
    <>
      <div className="mb-4 flex shrink-0 items-end justify-between gap-4">
        <div className="min-w-0">
          <h1 className="text-[20px] font-semibold text-sz-n-900">
            반품·교환 관리
          </h1>
          <p className="mt-0.5 text-[12px] text-sz-n-600">
            소비자가 신청한 반품·교환을 처리해요.
          </p>
        </div>
        <GuideButton />
      </div>

      <div className="mb-4 flex shrink-0 overflow-hidden rounded-[8px] border border-sz-n-200 bg-white">
        {kpiItems(summary?.kpi).map(item => {
          const { count } = item
          const isOn = count > 0
          return (
            <button
              key={item.label}
              type="button"
              aria-pressed={tab === item.tab}
              onClick={() => onSelectTab(item.tab)}
              className={cn(
                "flex-1 cursor-pointer border-r border-sz-n-100 px-4 py-3 text-left last:border-r-0",
                isOn ? "bg-sz-accent-50" : "hover:bg-sz-n-50"
              )}
            >
              <div
                className={cn(
                  "text-[20px] font-semibold leading-[1.2] tabular-nums",
                  isOn ? "text-sz-accent-600" : "text-sz-n-400"
                )}
              >
                {count}
              </div>
              <div
                className={cn(
                  "mt-[3px] text-[11px]",
                  isOn ? "font-medium text-sz-accent-600" : "text-sz-n-600"
                )}
              >
                {item.label}
              </div>
            </button>
          )
        })}
      </div>
    </>
  )
}

/** 시안 `.tabs` — 단계 탭 7종. 반품과 교환을 탭으로 나누지 않는다(흐름이 같다) */
export function ClaimStatusTabs(props: {
  tab: ClaimTab
  counts: ClaimSummaryResponse["tabCounts"] | undefined
  onChange: (tab: ClaimTab) => void
}) {
  const { tab, counts, onChange } = props
  return (
    <div className="mb-4 flex shrink-0 flex-wrap border-b border-sz-n-200">
      {CLAIM_TAB_OPTIONS.map(item => {
        const isActive = tab === item.value
        return (
          <button
            key={item.value}
            type="button"
            onClick={() => onChange(item.value)}
            className={cn(
              "mr-[22px] flex items-center gap-1.5 whitespace-nowrap border-b-2 px-0.5 py-[9px] text-[12px]",
              isActive
                ? "border-sz-accent-500 font-medium text-sz-accent-500"
                : "border-transparent text-sz-n-500 hover:text-sz-n-700"
            )}
          >
            {item.label}
            <span
              className={cn(
                "rounded-lg px-1.5 text-[10px]",
                isActive
                  ? "bg-sz-accent-50 text-sz-accent-600"
                  : "bg-sz-n-100 text-sz-n-600"
              )}
            >
              {counts?.[item.value] ?? 0}
            </span>
          </button>
        )
      })}
    </div>
  )
}

/** 시안 `.fp-item` — 유형 필터 체크박스(색 없는 텍스트 + 건수) */
function TypeCheck(props: {
  checked: boolean
  label: string
  count: number
  onToggle: () => void
}) {
  const { checked, label, count, onToggle } = props
  return (
    <button
      type="button"
      role="checkbox"
      aria-checked={checked}
      onClick={onToggle}
      className={cn(
        "inline-flex shrink-0 cursor-pointer items-center gap-1.5 text-[12px]",
        checked ? "font-medium text-sz-n-900" : "text-sz-n-600"
      )}
    >
      <span
        className={cn(
          "flex size-[15px] shrink-0 items-center justify-center rounded-[4px] border-[1.5px]",
          checked
            ? "border-sz-accent-500 bg-sz-accent-500"
            : "border-sz-n-300 bg-white"
        )}
      >
        {checked && <Check className="size-[9px] text-white" strokeWidth={3} />}
      </span>
      {label}
      <span
        className={cn(
          "text-[11px]",
          checked ? "text-sz-n-500" : "text-sz-n-400"
        )}
      >
        {count}
      </span>
    </button>
  )
}

function FilterLabel(props: { children: ReactNode; inline?: boolean }) {
  return (
    <span
      className={cn(
        "shrink-0 text-[11px] font-semibold text-sz-n-500",
        props.inline ? "ml-3.5" : "w-[62px]"
      )}
    >
      {props.children}
    </span>
  )
}

/**
 * 시안 `.qform` — 유형(복수) · 사유(단일) · 기간(신청일시) / 검색어.
 * 유형·사유·기간은 바로 적용되고, 검색어만 [검색]·Enter로 적용된다.
 * 유형은 둘 중 하나는 남아야 한다 — 둘 다 끄면 「전체」와 같은데 화면은 아무것도 고르지 않은 것처럼 보인다.
 */
export function ClaimFilters(props: {
  params: ClaimListParams
  keyword: string
  typeCounts: ClaimSummaryResponse["typeCounts"] | undefined
  onChange: (next: Partial<ClaimListParams>) => void
  onKeywordChange: (keyword: string) => void
  onSearch: () => void
  onReset: () => void
}) {
  const {
    params,
    keyword,
    typeCounts,
    onChange,
    onKeywordChange,
    onSearch,
    onReset,
  } = props

  const toggleType = (type: ClaimType) => {
    const has = params.types.includes(type)
    if (has && params.types.length === 1) {
      return
    }
    onChange({
      types: has
        ? params.types.filter(item => item !== type)
        : [...params.types, type],
      page: 1,
    })
  }

  const handlePreset = (preset: ClaimPeriodPreset) => {
    if (preset === "CUSTOM") {
      onChange({ period: "CUSTOM" })
      return
    }
    onChange({ period: preset, ...periodRange(preset), page: 1 })
  }

  const handleCustomDate = (key: "from" | "to", value: string) => {
    if (!value) return
    onChange({ [key]: value, page: 1 })
  }

  const overYear =
    params.period === "CUSTOM" &&
    dayjs(params.to).diff(dayjs(params.from), "day") > MAX_PERIOD_DAYS

  return (
    <div className="mb-3 rounded-[8px] border border-sz-n-200 bg-white px-4 py-3.5">
      <div className="flex flex-wrap items-center gap-2.5">
        <FilterLabel>유형</FilterLabel>
        {CLAIM_TYPE_OPTIONS.map(option => (
          <TypeCheck
            key={option.value}
            label={option.label}
            checked={params.types.includes(option.value)}
            count={typeCounts?.[option.value] ?? 0}
            onToggle={() => toggleType(option.value)}
          />
        ))}

        <FilterLabel inline>사유</FilterLabel>
        <select
          aria-label="사유"
          value={params.reason}
          onChange={event =>
            onChange({
              reason: event.target.value as ClaimReason | "",
              page: 1,
            })
          }
          style={SELECT_CHEVRON_STYLE}
          className={SELECT_SM_CLASS}
        >
          <option value="">전체</option>
          {CLAIM_REASON_OPTIONS.map(option => (
            <option key={option.value} value={option.value}>
              {option.label}
            </option>
          ))}
        </select>

        <FilterLabel inline>기간</FilterLabel>
        <div className="flex overflow-hidden rounded-[6px] border border-sz-n-300">
          {PERIOD_OPTIONS.map(option => (
            <button
              key={option.value}
              type="button"
              onClick={() => handlePreset(option.value)}
              className={cn(
                "inline-flex h-8 cursor-pointer items-center whitespace-nowrap border-r border-sz-n-300 px-3 text-[12px] last:border-r-0",
                params.period === option.value
                  ? "bg-sz-accent-500 font-medium text-white"
                  : "bg-white text-sz-n-600 hover:bg-sz-n-100 hover:text-sz-n-900"
              )}
            >
              {option.label}
            </button>
          ))}
        </div>
        {params.period === "CUSTOM" ? (
          <>
            <input
              type="date"
              aria-label="시작일"
              value={params.from}
              max={params.to}
              onChange={event => handleCustomDate("from", event.target.value)}
              className={cn(INPUT_CLASS, "h-8 w-[138px]")}
            />
            <span className="text-[12px] text-sz-n-600">~</span>
            <input
              type="date"
              aria-label="종료일"
              value={params.to}
              min={params.from}
              max={dayjs().format("YYYY-MM-DD")}
              onChange={event => handleCustomDate("to", event.target.value)}
              className={cn(INPUT_CLASS, "h-8 w-[138px]")}
            />
            <span
              className={cn(
                "text-[11px]",
                overYear ? "text-sz-danger-text" : "text-sz-n-500"
              )}
            >
              최대 1년 · 넘으면 조회할 수 없어요
            </span>
          </>
        ) : (
          <span className="text-[11px] tabular-nums text-sz-n-500">
            {dayjs(params.from).format("YYYY.MM.DD")} ~{" "}
            {dayjs(params.to).format("YYYY.MM.DD")}
          </span>
        )}
      </div>

      <div className="mt-2.5 flex flex-wrap items-center gap-2.5 border-t border-sz-n-100 pt-2.5">
        <FilterLabel>검색</FilterLabel>
        <input
          className={cn(INPUT_CLASS, "h-8 w-[320px]")}
          placeholder="접수번호 · 주문번호 검색"
          value={keyword}
          onChange={event => onKeywordChange(event.target.value)}
          onKeyDown={event => {
            if (event.key === "Enter") onSearch()
          }}
        />
        <Btn variant="primary" onClick={onSearch}>
          검색
        </Btn>
        <Btn variant="secondary" onClick={onReset}>
          초기화
        </Btn>
      </div>
    </div>
  )
}

/** 빈 상태 2종 — 신청이 아예 없음(A0) / 검색 조건에 맞는 신청 없음(A0s) */
export function ClaimEmptyState(props: {
  hasCondition: boolean
  tab: ClaimTab
  keyword: string
  onReset: () => void
}) {
  const { hasCondition, tab, keyword, onReset } = props

  if (hasCondition) {
    return (
      <div className="px-6 py-[72px] text-center">
        <div className="mb-1 text-[13px] font-semibold text-sz-n-700">
          검색 결과가 없어요
        </div>
        <div className="text-[12px] text-sz-n-500">
          {keyword
            ? `${CLAIM_TAB_LABEL[tab]} 탭에서 “${keyword}”${objectParticle(keyword)} 찾지 못했어요 · 다른 탭에는 있을 수 있어요`
            : `${CLAIM_TAB_LABEL[tab]} 탭에 해당하는 신청이 없어요 · 다른 탭에는 있을 수 있어요`}
        </div>
        <Btn variant="secondary" className="mt-4" onClick={onReset}>
          검색 조건 초기화
        </Btn>
      </div>
    )
  }

  return (
    <div className="px-6 py-[72px] text-center">
      <div className="mb-1 text-[13px] font-semibold text-sz-n-700">
        아직 반품·교환 신청이 없어요
      </div>
      <div className="text-[12px] text-sz-n-500">
        소비자가 반품이나 교환을 신청하면 여기에 들어와요
      </div>
    </div>
  )
}

/** 받침 유무로 목적격 조사를 고른다 — 「CLM-9999를」 */
function objectParticle(word: string) {
  const last = word.charCodeAt(word.length - 1)
  const isHangul = last >= 0xac00 && last <= 0xd7a3
  if (isHangul) {
    return (last - 0xac00) % 28 === 0 ? "를" : "을"
  }
  // 숫자·영문은 읽는 소리로 — 끝이 2·4·5·9 / 모음 소리면 「를」
  return /[2459]$|[aeiouyAEIOUY]$/.test(word) ? "를" : "을"
}
