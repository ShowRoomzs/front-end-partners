import {
  HOME_LINKS,
  claimDetailPath,
  deadlinePath,
} from "@/features/home/constants/links"
import { useGetHomeCalendar } from "@/features/home/hooks/useHomeQueries"
import type {
  HomeCalendarDeadline,
  HomeSettlement,
  SellerHome,
} from "@/features/home/types"
import {
  formatMonthDayWeekday,
  formatNumber,
} from "@/features/home/utils/format"
import { holdShortLabel } from "@/features/suspension"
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

/** 오늘이 기한인 일 — 제목 + 「공구명 · 상대」(정지로 멈춘 계약은 상대 대신 「성립 보류」) */
function deadlineItem(
  deadline: HomeCalendarDeadline,
  contracts: SellerHome["contractsInProgress"]["items"]
): UrgentItem {
  const title = (() => {
    switch (deadline.kind) {
      case "SIGN_DUE":
        return "계약 서명"
      case "SHIP_DUE":
        return "발송 기한"
      case "CANCEL_RESPOND_DUE":
        return `취소 요청 응답 ${formatNumber(deadline.count ?? 1)}건`
      case "CASH_RECEIPT_CONFIRM_DUE":
        return "현금영수증 확인"
      default:
        return deadline.label.split(" · ")[0]
    }
  })()
  const hold =
    deadline.kind === "SIGN_DUE"
      ? contracts.find(row => row.contractId === deadline.targetId)?.hold
      : null
  const sub = [
    deadline.groupBuyName,
    hold ? holdShortLabel(hold) : deadline.counterpartyName,
  ]
    .filter(Boolean)
    .join(" · ")
  return {
    key: `${deadline.kind}-${deadline.targetType}-${deadline.targetId}`,
    title,
    sub: sub || "공구가 아닌 주문",
    when: {
      text: deadline.kind === "SIGN_DUE" ? "오늘 23:59" : "오늘 마감",
      late: false,
    },
    to: deadlinePath(deadline),
  }
}

/**
 * 급한 일 — 기한이 지났거나 오늘까지인 일만 한 줄씩(이름 · 대상 · 기한). 없으면 카드를 숨긴다.
 * 지난 건 = 서버 홈 `urgent`(송장 등록 · 검수), 오늘까지 = 공구 일정 달력의 오늘 기한(계약 서명 · 발송 기한 ·
 * 취소 요청 응답 · 현금영수증 확인).
 */
export function UrgentCard(props: { home: SellerHome }) {
  const { urgent, contractsInProgress } = props.home
  const navigate = useNavigate()
  const today = dayjs().format("YYYY-MM-DD")
  // 공구 일정 달력과 같은 질의 — 이번 달이면 캐시를 같이 쓴다
  const { data: calendar } = useGetHomeCalendar(dayjs().format("YYYY-MM"))

  const late = { text: "기한 지남", late: true }
  const items: Array<UrgentItem> = [
    ...(urgent?.overdueShipments ?? []).map(row => ({
      key: `ship-${row.groupBuyId}-${row.shipDueAt}`,
      title: `송장 등록 ${formatNumber(row.count)}건`,
      sub: [
        row.groupBuyName,
        `발송 기한 ${dayjs(row.shipDueAt).format("MM.DD")}`,
      ]
        .filter(Boolean)
        .join(" · "),
      when: late,
      to: HOME_LINKS.invoiceRegister,
    })),
    ...(urgent?.overdueInspections ?? []).map(row => ({
      key: `inspect-${row.claimId}`,
      title: "검수 1건",
      sub: `${row.claimNumber} · 검수 기한 ${dayjs(row.inspectDueAt).format("MM.DD")}`,
      when: late,
      to: claimDetailPath(row.claimId),
    })),
  ]
  for (const deadline of calendar?.deadlines ?? []) {
    // 내 서명을 마친 계약은 상대를 기다리는 중이라 급한 일이 아니다
    if (deadline.mySignatureRequired === false) continue
    if (deadline.date === today)
      items.push(deadlineItem(deadline, contractsInProgress.items))
  }
  if (items.length === 0) return null

  return (
    <Card
      title={`급한 일 ${items.length}건`}
      aside={
        <span className="text-[11px] text-sz-n-500">기한 지남 · 오늘까지</span>
      }
    >
      {/* 기한 지난 건이 많으면(서버 최대 40줄) 카드 안에서 넘긴다 */}
      <div className="max-h-[440px] overflow-y-auto">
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
      </div>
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
