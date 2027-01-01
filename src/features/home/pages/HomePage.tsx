import NotReady from "@/common/components/NotReady/NotReady"
import Btn from "@/features/contracts/components/shared/Btn"
import {
  SettlementCard,
  UrgentCard,
} from "@/features/home/components/BottomCards"
import FirstGroupBuyGuide from "@/features/home/components/FirstGroupBuyGuide"
import GroupBuyCalendar from "@/features/home/components/GroupBuyCalendar"
import LiveGroupBuyCard from "@/features/home/components/LiveGroupBuyCard"
import PendingTasksSection from "@/features/home/components/PendingTasksSection"
import {
  useGetHome,
  useGetHomeCalendar,
  useGetHomeLive,
} from "@/features/home/hooks/useHomeQueries"
import { formatMonthDayWeekday } from "@/features/home/utils/format"
import { resolveGuide } from "@/features/home/utils/guide"
import { pendingCellsOf } from "@/features/home/utils/pendingCells"
import { useGetSettlementSummary } from "@/features/settlement/hooks/useSettlementQueries"
import { useAccountSuspension } from "@/features/suspension"
import dayjs from "dayjs"
import { useMemo, type ReactNode } from "react"
import { GuideButton } from "@/features/guide"

/**
 * 파트너센터 홈 — 시안 ui-partner-16-home rev.11(H1 · H2 · H3 ~ H3g · H4 · 12.13 대표 확정 구조).
 * 「오늘 처리할 일이 몇 건이고 어디로 가면 되나」에만 답한다 — 분석은 성과 관리, 금액 분해는 정산 관리 몫.
 * 읽는 순서: 처리할 일 5칸 → 판매 중인 공구 한 줄 → 왼쪽 2/3 공구 일정 · 오른쪽 급한 일 + 정산.
 * 첫 공구 가이드가 보이는 동안은 처리할 일 · 판매 중인 공구 · 급한 일을 숨기고 달력 + 정산만 둔다(X-4).
 */
export default function HomePage() {
  const { data: home, isLoading, refetch } = useGetHome()
  const { data: live } = useGetHomeLive(home?.live)
  // 가이드의 서명 기한(달력 SIGN_DUE)용 — 공구 일정 달력 · 급한 일과 같은 질의라 캐시를 같이 쓴다
  const { data: calendar } = useGetHomeCalendar(dayjs().format("YYYY-MM"))
  // 처리할 일 정산 칸의 확인할 현금영수증 수 — 셸(사이드바 배지)과 같은 질의라 캐시를 같이 쓴다
  const { data: settlementSummary } = useGetSettlementSummary()
  const suspension = useAccountSuspension()
  // 계정 상태 API와 홈 응답의 account는 같은 블록이다 — 어느 쪽이 먼저 오든 정지 표시를 맞춘다
  const suspended =
    suspension.isSuspended || home?.account?.status === "SUSPENDED"
  const guideVisible = home?.guide.visible ?? false
  const guide = useMemo(
    () =>
      home && guideVisible ? resolveGuide(home, calendar?.deadlines) : null,
    [home, guideVisible, calendar]
  )

  const header = (
    <div className="mb-3 flex items-end justify-between gap-4">
      <div className="min-w-0">
        <h1 className="text-[20px] font-semibold text-sz-n-900">홈</h1>
        <p className="mt-0.5 text-[12px] text-sz-n-600">
          {guideVisible
            ? "SHOWROOMZ 파트너센터에 오신 것을 환영해요."
            : `${dayjs().format("YYYY.")}${formatMonthDayWeekday(dayjs().toISOString())} ${dayjs().format("HH:mm")} 기준`}
        </p>
      </div>
      <GuideButton />
    </div>
  )

  if (isLoading) return header

  if (!home) {
    return (
      <>
        {header}
        <Panel>
          <NotReady
            title="홈을 불러오지 못했어요."
            action={<Btn onClick={() => refetch()}>다시 시도</Btn>}
          />
        </Panel>
      </>
    )
  }

  return (
    <div>
      {/* 정지 배너는 셸(MainLayout)이 모든 페이지에 붙인다 */}
      {header}

      {guide ? (
        <FirstGroupBuyGuide guide={guide} suspended={suspended} />
      ) : (
        <>
          <PendingTasksSection
            cells={pendingCellsOf(
              home.pendingTasks,
              settlementSummary?.cashReceiptToConfirmCount ?? 0
            )}
          />
          <LiveGroupBuyCard live={live ?? home.live} />
        </>
      )}

      <div className="grid grid-cols-[minmax(0,2fr)_minmax(0,1fr)] items-start gap-4">
        <GroupBuyCalendar isFirst={!!guide} />
        <div className="flex flex-col gap-4">
          {!guide && <UrgentCard home={home} />}
          <SettlementCard settlement={home.settlement} />
        </div>
      </div>
    </div>
  )
}

function Panel(props: { children: ReactNode }) {
  return (
    <div className="rounded-[8px] border border-sz-n-200 bg-white">
      {props.children}
    </div>
  )
}
