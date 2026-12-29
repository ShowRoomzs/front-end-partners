import {
  HOME_LINKS,
  contractDetailPath,
  groupBuyDetailPath,
} from "@/features/home/constants/links"
import { useGetHomeCalendar } from "@/features/home/hooks/useHomeQueries"
import { URGENT_DEV_MOCK } from "@/features/home/home.devMock"
import type {
  HomeCalendarDeadline,
  HomePendingTasks,
  HomeSettlement,
} from "@/features/home/types"
import {
  formatMonthDayWeekday,
  formatNumber,
} from "@/features/home/utils/format"
import { cn } from "@/lib/utils"
import dayjs from "dayjs"
import type { ReactNode } from "react"
import { Link, useNavigate } from "react-router-dom"

/*
  홈 오른쪽 열(16 홈 rev.11 H1) — 급한 일 · 정산.
  계약 진행 · 오픈 예정 카드는 12.13(rev.6)에 삭제 — 처리할 일 · 달력과 같은 내용이 두 번 보였다.
*/

/** 시안 `.ha-card` + `.ha-h` */
function Card(props: {
  title: string
  aside?: ReactNode
  children: ReactNode
}) {
  return (
    <div className="overflow-hidden rounded-[8px] border border-sz-n-200 bg-white">
      <div className="flex items-baseline gap-2 border-b border-sz-n-100 px-4 py-3">
        <b className="text-[13px] font-semibold text-sz-n-900">{props.title}</b>
        {props.aside}
      </div>
      {props.children}
    </div>
  )
}

// ─────────────────────────────────────────── 급한 일

interface UrgentItem {
  key: string
  title: string
  sub: string
  /** 기한 지남(위험색) · 오늘까지(경고색) */
  when: { text: string; late: boolean }
  to: string
}

/** 서버 기한 라벨 「발송 기한 · 밤 리페어 크림 공구」 → 제목 · 보조 줄 */
function deadlineItem(deadline: HomeCalendarDeadline): UrgentItem {
  const [head, ...rest] = deadline.label.split(" · ")
  const title =
    deadline.kind === "SIGN_DUE"
      ? "계약 서명"
      : deadline.kind === "SHIP_DUE"
        ? "발송 기한"
        : head
  return {
    key: `${deadline.kind}-${deadline.targetType}-${deadline.targetId}`,
    title,
    sub: rest.join(" · ") || head,
    when: {
      text: deadline.kind === "SIGN_DUE" ? "오늘 23:59" : "오늘 마감",
      late: false,
    },
    to:
      deadline.targetType === "CONTRACT"
        ? contractDetailPath(deadline.targetId)
        : groupBuyDetailPath(deadline.targetId),
  }
}

/**
 * 급한 일 — 기한이 지났거나 오늘까지인 일만 한 줄씩(이름 · 대상 · 기한). 없으면 카드를 숨긴다.
 * 서버에 「급한 일」 목록이 없어 실제 값으로 모은다: 처리할 일의 발송 · 검수 기한 지남 건수 +
 * 공구 일정 달력의 오늘 기한(계약 서명 · 발송 기한). 취소 요청 응답 기한 · 현금영수증 확인 기한 ·
 * 지난 건의 공구명과 기한은 서버 값이 없어 개발 모드에서만 보인다(AK-28).
 */
export function UrgentCard(props: { tasks: HomePendingTasks }) {
  const { tasks } = props
  const navigate = useNavigate()
  const today = dayjs().format("YYYY-MM-DD")
  // 공구 일정 달력과 같은 질의 — 이번 달이면 캐시를 같이 쓴다
  const { data: calendar } = useGetHomeCalendar(dayjs().format("YYYY-MM"))

  const items: Array<UrgentItem> = []
  if (tasks.sales.shipOverdue > 0) {
    items.push({
      key: "ship-overdue",
      title: `송장 등록 ${formatNumber(tasks.sales.shipOverdue)}건`,
      sub: URGENT_DEV_MOCK?.shipOverdue ?? "발송 기한이 지났어요",
      when: { text: "기한 지남", late: true },
      to: HOME_LINKS.invoiceRegister,
    })
  }
  if (tasks.claims.inspectOverdue > 0) {
    items.push({
      key: "inspect-overdue",
      title: `검수 ${formatNumber(tasks.claims.inspectOverdue)}건`,
      sub: URGENT_DEV_MOCK?.inspectOverdue ?? "검수 기한이 지났어요",
      when: { text: "기한 지남", late: true },
      to: HOME_LINKS.inspection,
    })
  }
  for (const deadline of calendar?.deadlines ?? []) {
    if (deadline.date === today) items.push(deadlineItem(deadline))
  }
  if (URGENT_DEV_MOCK && items.length > 0) {
    items.push({
      key: "cancel-request",
      ...URGENT_DEV_MOCK.cancelRequest,
      when: { text: "오늘 마감", late: false },
      to: HOME_LINKS.cancelRequests,
    })
  }

  if (items.length === 0) return null

  return (
    <Card
      title={`급한 일 ${items.length}건`}
      aside={
        <span className="text-[11px] text-sz-n-500">기한 지남 · 오늘까지</span>
      }
    >
      {items.map(item => (
        <button
          key={item.key}
          type="button"
          onClick={() => navigate(item.to)}
          className="flex w-full cursor-pointer items-center gap-2.5 border-t border-sz-n-100 px-4 py-[11px] text-left first-of-type:border-t-0 hover:bg-sz-n-50"
        >
          <span className="min-w-0 flex-1">
            <b className="block text-[12px] font-semibold text-sz-n-900">
              {item.title}
            </b>
            <span className="block truncate text-[11px] text-sz-n-500">
              {item.sub}
            </span>
          </span>
          <span
            className={cn(
              "text-[11px] font-semibold whitespace-nowrap tabular-nums",
              item.when.late ? "text-sz-danger-text" : "text-sz-warning-text"
            )}
          >
            {item.when.text}
          </span>
          <span className="text-sz-n-400">›</span>
        </button>
      ))}
    </Card>
  )
}

// ─────────────────────────────────────────── 정산

/**
 * 정산 — 다음 지급 예정 금액 · 날짜 + 정산 확인 중 건수(금액 분해는 정산 관리 몫).
 * 조정 협의 · 현금영수증 확인 건수는 처리할 일 정산 관리 칸에 들어 있어 다시 적지 않는다.
 */
export function SettlementCard(props: { settlement: HomeSettlement }) {
  const { nextPayoutAmount, nextPayoutDate, reviewingCount } = props.settlement
  const isEmpty = nextPayoutAmount == null && reviewingCount === 0

  return (
    <Card
      title="정산"
      aside={
        <Link
          to={HOME_LINKS.settlements}
          className="ml-auto text-[11px] text-sz-accent-500 hover:text-sz-accent-600"
        >
          정산 관리 ›
        </Link>
      }
    >
      {isEmpty ? (
        <div className="px-4 py-[22px] text-center text-[12px] text-sz-n-500">
          첫 공구가 종료되고 주문이 모두 처리되면 보여요
        </div>
      ) : (
        <>
          <div className="px-4 py-3.5">
            <span className="text-[11px] text-sz-n-500">
              다음 지급 예정
              {nextPayoutDate && ` · ${formatMonthDayWeekday(nextPayoutDate)}`}
            </span>
            <b className="mt-[3px] block text-[22px] font-bold text-sz-n-900 tabular-nums">
              {nextPayoutAmount != null
                ? `${formatNumber(nextPayoutAmount)}원`
                : "—"}
            </b>
          </div>
          <div className="flex justify-between border-t border-sz-n-100 px-4 py-2.5 text-[12px] text-sz-n-700">
            <span>정산 확인 중</span>
            <b className="text-sz-n-900 tabular-nums">
              {formatNumber(reviewingCount)}건
            </b>
          </div>
        </>
      )}
    </Card>
  )
}
