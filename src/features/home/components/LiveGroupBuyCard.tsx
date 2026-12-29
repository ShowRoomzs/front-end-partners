import { groupBuyDetailPath } from "@/features/home/constants/links"
import type { HomeLive, HomeLiveItem } from "@/features/home/types"
import {
  formatMonthDayWeekdayTime,
  formatNumber,
} from "@/features/home/utils/format"
import dayjs from "dayjs"
import { useNavigate } from "react-router-dom"

/**
 * 판매 중인 공구 · 한 줄 — 시안 `.ha-live`(16 홈 rev.11 H1). 처리할 일 아래.
 * 공구명 · 인플루언서 · 기간 / 종료까지 / 결제 금액(오늘 증가분) / 주문(오늘 증가분) / 재고.
 * 시간대별 그래프 · 쇼룸 방문 수는 성과 관리 몫이라 뺐다. 재고는 숫자만(경고 문구 없음).
 * 판매 중인 공구가 없으면 그리지 않는다. 드물게 겹치면 같은 줄을 세로로 쌓는다.
 */
export default function LiveGroupBuyCard(props: {
  live: HomeLive | undefined
}) {
  const items = props.live?.items ?? []
  if (items.length === 0) return null

  return (
    <div className="mb-4 overflow-hidden rounded-[8px] border border-sz-n-200 bg-white">
      {items.map((item, index) => (
        <LiveRow key={item.groupBuyId} item={item} divided={index > 0} />
      ))}
    </div>
  )
}

/** 종료까지 남은 시간 — 종료 시각은 UTC 순간("Z") */
function remainingText(endAt: string) {
  const minutes = dayjs(endAt).diff(dayjs(), "minute")
  if (minutes <= 0) return "종료"
  const days = Math.floor(minutes / (60 * 24))
  const hours = Math.floor((minutes % (60 * 24)) / 60)
  return days > 0 ? `${days}일 ${hours}시간` : `${hours}시간 ${minutes % 60}분`
}

function LiveRow(props: { item: HomeLiveItem; divided: boolean }) {
  const { item, divided } = props
  const navigate = useNavigate()
  const kpis = [
    {
      label: "종료까지",
      value: remainingText(item.endAt),
      sub: <>{formatMonthDayWeekdayTime(item.endAt)} 종료</>,
    },
    {
      label: "결제 금액",
      value: `${formatNumber(item.paidCumulative)}원`,
      sub: (
        <>
          오늘{" "}
          <em className="font-semibold text-sz-accent-600 not-italic">
            +{formatNumber(item.paidToday)}원
          </em>
        </>
      ),
    },
    {
      label: "주문",
      value: `${formatNumber(item.ordersCumulative)}건`,
      sub: (
        <>
          오늘{" "}
          <em className="font-semibold text-sz-accent-600 not-italic">
            +{formatNumber(item.ordersToday)}건
          </em>
        </>
      ),
    },
    {
      label: "재고",
      value: `${formatNumber(item.stock.remaining)}개`,
      sub:
        item.stock.minQuantity != null ? (
          <>준비 물량 {formatNumber(item.stock.minQuantity)}개 중</>
        ) : null,
    },
  ]

  return (
    <button
      type="button"
      onClick={() => navigate(groupBuyDetailPath(item.groupBuyId))}
      title={`${item.name} 공구 상세 보기`}
      className={
        "grid w-full cursor-pointer grid-cols-[1.5fr_repeat(4,minmax(0,1fr))] text-left hover:bg-sz-n-50" +
        (divided ? " border-t border-sz-n-100" : "")
      }
    >
      <div className="px-4 py-3.5">
        <div className="text-[11px] font-semibold text-sz-accent-600">
          판매 중인 공구
        </div>
        <div className="mt-[3px] truncate text-[15px] font-semibold text-sz-n-900">
          {item.name}
        </div>
        <div className="mt-0.5 text-[11px] text-sz-n-500">
          {item.creatorName} · {dayjs(item.startAt).format("MM.DD")} ~{" "}
          {dayjs(item.endAt).format("MM.DD")}
        </div>
      </div>
      {kpis.map(kpi => (
        <div key={kpi.label} className="border-l border-sz-n-100 px-4 py-3.5">
          <div className="text-[11px] text-sz-n-500">{kpi.label}</div>
          <div className="mt-[3px] text-[19px] font-bold text-sz-n-900 tabular-nums">
            {kpi.value}
          </div>
          {kpi.sub && (
            <div className="mt-px text-[11px] text-sz-n-500 tabular-nums">
              {kpi.sub}
            </div>
          )}
        </div>
      ))}
    </button>
  )
}
