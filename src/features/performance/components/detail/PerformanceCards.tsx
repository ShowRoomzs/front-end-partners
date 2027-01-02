import {
  Em,
  K3Card,
  K3_TABLE,
  K3_TBODY,
  K3_TD,
  K3_TH,
} from "@/common/components/DetailLayout/DetailLayout"
import {
  DividerTitle,
  Est,
  HBar,
  K4,
  SubTitle,
} from "@/features/performance/components/detail/PerformanceDetailParts"
import { headCount, phaseOf, ratio } from "@/features/performance/utils/detail"
import type {
  PerformanceBreakdownGroup,
  PerformanceDetail,
  PerformanceFigure,
  PerformanceOptionRow,
} from "@/features/performance/types"
import {
  formatFigure,
  formatNumber,
  formatValue,
  formatWon,
} from "@/features/performance/utils/format"
import { parseServerDateTime } from "@/common/utils/formatDate"
import { GROUP_BUY_LIST_PATH } from "@/features/groupBuy/constants/params"
import { Link } from "react-router-dom"
import { cn } from "@/lib/utils"
import dayjs from "dayjs"
import { Fragment, useState } from "react"

/*
  성과 상세 왼쪽 카드(ui-partner-12 rev.15 D1 · D2 · D3 · D4) — 순서 고정:
  한눈에 보기 → 전환 → 콘텐츠 성과 → 상품 · 옵션별 성과 → 취소 · 반품 → 배송 품질 → 소비자 → 원가 · 수익(CostCard).
  카드 첫 줄 = 숫자가 든 결론 한 문장 · 해석하지 않는다(관찰 사실만) · 경고 · 위험색 없음.
  수치의 상태(예정 · 정산 후 확정 · 협의 중)는 서버 `PerformanceFigure.state` 그대로.
*/

type Props = { detail: PerformanceDetail }

const R = "text-right tabular-nums"
/** 숫자 칸 머리 — 첫 칸을 뺀 일곱 칸이 같은 너비(시안 D1) */
const NUM_TH = cn(K3_TH, "w-[12.5%] whitespace-nowrap pl-3 text-right")
const pct1 = (value: number) => `${value.toFixed(1)}%`
const n = (value: number | null | undefined) =>
  value == null ? "—" : formatNumber(value)

function isProjected(figure: PerformanceFigure | null | undefined) {
  return figure?.state === "PROJECTED"
}

// ── 한눈에 보기 ──

export function OverviewCard({ detail }: Props) {
  const { kpi, traffic, consumers, contract, aggregating } = detail
  const collecting = phaseOf(detail) === "COLLECTING"
  const conv = kpi.conversionRate.value
  const buyers = conv == null ? null : Math.round(conv)
  const roas = kpi.roas

  const head =
    buyers == null ? (
      "아직 쇼룸 방문이 없어요"
    ) : (
      <>
        {collecting && "지금까지 "}방문자 100명 중 <Em>{buyers}명</Em>이 샀
      </>
    )
  const lead =
    buyers == null ? (
      head
    ) : collecting ? (
      <>
        {head}어요 ·{" "}
        {aggregating && aggregating.openReturnCount > 0
          ? `반품 ${formatNumber(aggregating.openReturnCount)}건이 완료되면 확정돼요`
          : "주문 처리가 완료되면 확정돼요"}
      </>
    ) : roas.state === "NEGOTIATING" ? (
      <>{head}어요 · ROAS는 리워드 합의 뒤에 나와요</>
    ) : roas.value != null && roas.state === "FINAL" ? (
      <>
        {head}고, 쓴 돈 1원당 <Em>{(roas.value / 100).toFixed(1)}원</Em>이
        팔렸어요
      </>
    ) : (
      <>{head}어요</>
    )

  const roasSub =
    roas.state === "PENDING_SETTLEMENT"
      ? "정산이 완료되면 나와요"
      : roas.state === "NEGOTIATING"
        ? `원래 ${roas.original == null ? "—" : formatValue(roas.original, "roas")} · 합의 후 확정`
        : roas.value == null
          ? "총 비용이 0원이에요"
          : `총 비용 ${formatFigure(contract.totalSpend, "won")}${contract.totalSpend.original != null ? " · 합의 반영" : ""}`

  return (
    <K3Card
      title="한눈에 보기"
      aside={isProjected(kpi.confirmedSales) || collecting ? "예정" : "확정"}
      lead={lead}
    >
      <K4
        items={[
          {
            label: "확정 거래액",
            figure: kpi.confirmedSales,
            unit: "won",
            sub: `구매확정 ${n(traffic.funnel.confirmed.value)}건`,
          },
          {
            label: "전환율",
            figure: kpi.conversionRate,
            unit: "rate",
            sub: `쇼룸 방문 ${formatNumber(traffic.visitorCount)}명 대비`,
          },
          { label: "ROAS", figure: roas, unit: "roas", sub: roasSub },
          {
            label: "재구매율",
            figure: kpi.repurchaseRate,
            unit: "rate",
            sub: `구매 소비자 ${formatNumber(consumers.confirmedBuyerCount)}명 중 ${n(consumers.repurchaseBuyerCount.value)}명`,
          },
        ]}
      />
    </K3Card>
  )
}

// ── 전환 ──

export function FunnelCard({ detail }: Props) {
  const { funnel } = detail.traffic
  const { kpi } = detail
  const confirmed = funnel.confirmed.value
  const rateOf = (count: number) => ratio(count, funnel.visitors)

  return (
    <K3Card
      title="전환"
      aside="방문 대비"
      lead={
        funnel.orders > 0 && confirmed != null ? (
          <>
            {/* 서버 비율은 이미 소수 한 자리로 반올림한 값이라 건수로 다시 센다 */}
            주문의 <Em>{Math.round(ratio(confirmed, funnel.orders))}%</Em>가
            구매확정까지 갔어요
          </>
        ) : (
          "아직 주문이 없어요"
        )
      }
      foot={`주문 ${formatNumber(funnel.orders)}건 = 구매확정 ${n(confirmed)} · 취소 ${formatNumber(funnel.cancelled)} · 반품 ${formatNumber(funnel.returned)} · 배송 예외 ${formatNumber(funnel.deliveryException)} · 구매확정률 ${formatFigure(kpi.confirmRate, "rate")} · AOV ${formatFigure(kpi.aov, "won")}`}
    >
      <HBar
        label="쇼룸 방문"
        width={funnel.visitors > 0 ? 100 : 0}
        value={`${formatNumber(funnel.visitors)}명`}
      />
      <HBar
        label="주문"
        width={rateOf(funnel.orders)}
        value={`${formatNumber(funnel.orders)}건`}
        note={pct1(rateOf(funnel.orders))}
      />
      <HBar
        label="발송"
        width={rateOf(funnel.shipped)}
        value={`${formatNumber(funnel.shipped)}건`}
        note={pct1(rateOf(funnel.shipped))}
      />
      <HBar
        label={
          <>
            구매확정
            {isProjected(funnel.confirmed) && <Est />}
          </>
        }
        width={rateOf(confirmed ?? 0)}
        value={`${n(confirmed)}건`}
        note={confirmed == null ? undefined : pct1(rateOf(confirmed))}
      />
    </K3Card>
  )
}

// ── 콘텐츠 성과 ──

const WEEKDAY = ["일", "월", "화", "수", "목", "금", "토"]
const dayLabel = (date: string) => {
  const d = dayjs(date)
  return `${d.format("MM.DD")} (${WEEKDAY[d.day()]})`
}
const peakIndex = (values: Array<number>) =>
  values.reduce((best, value, i) => (value > values[best] ? i : best), 0)

/**
 * 날짜별 · 시간대별 막대의 하루(서버 `daily` · 설계서 63 3절 · AD-A · B) — 조회 = 게시물 조회 ·
 * 주문 = 게시물에서 이어진 주문(`postOrders`). 기록이 남지 않은 옛 공구는 조회가 null이다(`postViewsAvailable`).
 */
type ContentDay = {
  date: string
  views: number | null
  orders: number
  hourlyViews: Array<number>
  hourlyOrders: Array<number>
}

function contentDays(detail: PerformanceDetail): {
  days: Array<ContentDay>
  viewsAvailable: boolean
} {
  const daily = detail.daily
  if (!daily) return { days: [], viewsAvailable: false }
  const days = daily.days.map(day => {
    const hourOf = (hour: number) => day.hours.find(item => item.hour === hour)
    const hours = Array.from({ length: 24 }, (_, hour) => hourOf(hour))
    return {
      date: day.date,
      views: day.postImpressions,
      orders: day.postOrders,
      hourlyViews: hours.map(item => item?.postImpressions ?? 0),
      hourlyOrders: hours.map(item => item?.postOrders ?? 0),
    }
  })
  return { days, viewsAvailable: daily.postViewsAvailable }
}

/**
 * 공구 게시물 1건 · 쇼룸 안 지표(인스타그램 수치 없음 · 공유 수치 없음 · 사진 칸 없음).
 * 게시물 한 줄은 서버 `traffic.post.info`, 날짜별 막대 · 시간대별 ‹ 날짜 ›는 서버 `daily`(설계서 63).
 */
export function ContentCard({ detail }: Props) {
  const post = detail.traffic.post
  if (!post) {
    return (
      <K3Card
        title="콘텐츠 성과"
        aside="쇼룸 안 지표"
        lead="이 공구에 연결된 게시물이 없어요"
      />
    )
  }
  const productViews = post.productViewCount.value
  const orders = post.orderCount.value
  const viewRate = ratio(productViews ?? 0, post.impressionCount)
  const orderRate = ratio(orders ?? 0, productViews ?? 0)
  const info = post.info ?? null
  const { days, viewsAvailable } = contentDays(detail)

  return (
    <K3Card
      title="콘텐츠 성과"
      aside="공구 게시물 1건 · 쇼룸 안 지표"
      lead={
        post.impressionCount > 0 && productViews != null ? (
          <>
            게시물을 본 사람의 <Em>{Math.round(viewRate)}%</Em>가 상품을
            눌렀어요
          </>
        ) : (
          "아직 게시물 조회가 없어요"
        )
      }
      foot={`고유 조회 ${formatNumber(post.uniqueViewerCount)}명 · 좋아요 ${formatNumber(post.likeCount)} · 주문은 게시물에서 이어진 주문만 세요${days.length > 0 ? ` · 시간대 막대에 올리면 숫자가 보여요${viewsAvailable ? "" : " · 이 공구는 날짜별 조회 기록이 남아 있지 않아요"}` : ""}`}
    >
      {info && (
        <div className="mb-3 flex items-center gap-3 rounded-[8px] border border-sz-n-200 px-3 py-2.5">
          <div className="flex min-w-0 flex-1 flex-col gap-0.5">
            <b className="truncate text-[13px] font-medium text-sz-n-900">
              {info.title}
            </b>
            <span className="text-[12px] text-sz-n-500">
              {detail.influencer.showroomName}
              {info.publishedAt &&
                ` · ${parseServerDateTime(info.publishedAt).format("MM.DD HH:mm")} 등록`}{" "}
              · {parseServerDateTime(info.exposedFrom).format("MM.DD")} ~{" "}
              {parseServerDateTime(info.exposedTo).format("MM.DD")} 노출
            </span>
          </div>
          {/* 게시물은 공구 상세의 게시물 카드에서 본다(개편정리 1-4) */}
          <Link
            to={`${GROUP_BUY_LIST_PATH}/${detail.groupBuyId}`}
            className="shrink-0 whitespace-nowrap text-[12px] text-sz-accent-600 hover:underline"
          >
            게시물 보기 ›
          </Link>
        </div>
      )}
      <HBar
        label="게시물 조회"
        width={post.impressionCount > 0 ? 100 : 0}
        value={`${formatNumber(post.impressionCount)}회`}
      />
      <HBar
        label="상품 상세 이동"
        width={viewRate}
        value={`${n(productViews)}회`}
        note={productViews == null ? undefined : pct1(viewRate)}
      />
      <HBar
        label={
          <>
            게시물 → 주문
            {isProjected(post.orderCount) && <Est />}
          </>
        }
        width={orderRate}
        value={`${n(orders)}건`}
        note={orders == null ? undefined : pct1(orderRate)}
      />
      {days.length > 0 && (
        <>
          <DailyBars days={days} viewsAvailable={viewsAvailable} />
          <HourlyBars days={days} viewsAvailable={viewsAvailable} />
        </>
      )}
    </K3Card>
  )
}

function DailyBars(props: {
  days: Array<ContentDay>
  viewsAvailable: boolean
}) {
  const { days, viewsAvailable } = props
  // 조회 기록이 없는 옛 공구는 막대를 주문으로 그린다
  const barOf = (day: ContentDay) =>
    viewsAvailable ? (day.views ?? 0) : day.orders
  const max = Math.max(1, ...days.map(barOf))
  return (
    <>
      <DividerTitle>
        {viewsAvailable ? "날짜별 조회 · 주문" : "날짜별 주문"}
      </DividerTitle>
      <div
        className="grid gap-2.5"
        style={{
          gridTemplateColumns: `repeat(${days.length}, minmax(0, 1fr))`,
        }}
      >
        {days.map(day => (
          <div
            key={day.date}
            className="flex flex-col items-center gap-1 tabular-nums"
          >
            <span className="text-[11px] text-sz-n-600">
              {viewsAvailable ? n(day.views) : ""}
            </span>
            <span className="flex h-14 w-full items-end overflow-hidden rounded-[4px] bg-sz-n-50">
              <i
                className="block w-full rounded-t-[4px] bg-sz-accent-500 opacity-85"
                style={{ height: `${(barOf(day) / max) * 100}%` }}
              />
            </span>
            <span className="text-[11px] text-sz-n-500">
              {dayjs(day.date).format("MM.DD")}
            </span>
            <span className="text-[12px] font-medium text-sz-n-900">
              {formatNumber(day.orders)}건
            </span>
          </div>
        ))}
      </div>
    </>
  )
}

const NAV_BTN =
  "size-7 cursor-pointer rounded-[6px] border border-sz-n-300 bg-white p-0 text-[14px] leading-none text-sz-n-700 disabled:cursor-default disabled:border-sz-n-200 disabled:text-sz-n-300"

function HourlyBars(props: {
  days: Array<ContentDay>
  viewsAvailable: boolean
}) {
  const { days, viewsAvailable } = props
  const [index, setIndex] = useState(0)
  const day = days[Math.min(index, days.length - 1)]
  const viewPeak = peakIndex(day.hourlyViews)
  const orderPeak = peakIndex(day.hourlyOrders)
  const hasViews = viewsAvailable && (day.views ?? 0) > 0
  const hasOrders = day.orders > 0

  return (
    <>
      <DividerTitle
        right={
          <>
            <button
              type="button"
              aria-label="전날"
              className={NAV_BTN}
              disabled={index === 0}
              onClick={() => setIndex(i => Math.max(0, i - 1))}
            >
              ‹
            </button>
            <span className="min-w-[84px] text-center text-[12px] font-medium tabular-nums text-sz-n-900">
              {dayLabel(day.date)}
            </span>
            <button
              type="button"
              aria-label="다음 날"
              className={NAV_BTN}
              disabled={index >= days.length - 1}
              onClick={() => setIndex(i => Math.min(days.length - 1, i + 1))}
            >
              ›
            </button>
          </>
        }
      >
        {viewsAvailable ? "시간대별 조회 · 주문" : "시간대별 주문"}
      </DividerTitle>
      <div className="mb-2.5 text-[12px] text-sz-n-600 [&_b]:font-medium [&_b]:text-sz-n-900">
        {viewsAvailable && (
          <>
            조회 <b>{n(day.views)}회</b> ·{" "}
          </>
        )}
        주문 <b>{formatNumber(day.orders)}건</b>
        {hasViews && (
          <>
            {" "}
            · 조회는 <b>{viewPeak}시</b>
            {hasOrders ? (
              <>
                , 주문은 <b>{orderPeak}시</b>에 가장 많았어요
              </>
            ) : (
              "에 가장 많았어요"
            )}
          </>
        )}
        {!hasViews && hasOrders && (
          <>
            {" "}
            · 주문은 <b>{orderPeak}시</b>에 가장 많았어요
          </>
        )}
      </div>
      <div className="flex flex-col gap-1.5">
        {viewsAvailable && (
          <HourRow
            label="조회"
            values={day.hourlyViews}
            peak={hasViews ? viewPeak : -1}
            unit="회"
            tall
          />
        )}
        <HourRow
          label="주문"
          values={day.hourlyOrders}
          peak={hasOrders ? orderPeak : -1}
          unit="건"
        />
        <div className="flex gap-3">
          <span className="w-8 flex-none" />
          <div className="grid flex-1 grid-cols-24 gap-1 text-center text-[10px] tabular-nums text-sz-n-500">
            {Array.from({ length: 24 }, (_, hour) => (
              <span key={hour}>{hour % 3 === 0 ? hour : ""}</span>
            ))}
          </div>
        </div>
      </div>
    </>
  )
}

function HourRow(props: {
  label: string
  values: Array<number>
  peak: number
  unit: string
  tall?: boolean
}) {
  const max = Math.max(1, ...props.values)
  const order = !props.tall
  return (
    <div className="flex items-end gap-3">
      <span className="w-8 flex-none pb-0.5 text-[11px] text-sz-n-500">
        {props.label}
      </span>
      <div
        className={cn(
          "grid flex-1 grid-cols-24 items-end gap-1 border-b border-sz-n-200",
          props.tall ? "h-14" : "h-9"
        )}
      >
        {props.values.map((value, hour) => (
          <i
            key={hour}
            title={`${hour}시 · ${formatNumber(value)}${props.unit}`}
            className={cn(
              "block rounded-t-[2px]",
              hour === props.peak
                ? order
                  ? "bg-sz-n-700"
                  : "bg-sz-accent-500"
                : order
                  ? "bg-sz-n-200"
                  : "bg-sz-accent-100"
            )}
            style={{ height: `${(value / max) * 100}%` }}
          />
        ))}
      </div>
    </div>
  )
}

// ── 상품 · 옵션별 성과 ──

const SHARE_COLORS = [
  "bg-sz-accent-500",
  "bg-sz-accent-100",
  "bg-sz-n-300",
  "bg-sz-n-200",
]

/**
 * 상품 · 옵션별 한 표(T · AD-J) — 첫 문장은 판매 수량 비율 · 그 아래 수량 비율 막대 + 범례(확정 수량 기준).
 * 옵션 줄은 서버 `products[].options`(옵션이 하나뿐인 상품은 빈 목록 · 설계서 63).
 */
export function ProductCard({ detail }: Props) {
  const { products, total } = detail.sales
  const projected = isProjected(total.confirmedQuantity)
  const totalQty = total.confirmedQuantity.value ?? 0
  const shares = products.map(product => ({
    name: product.productName,
    qty: product.confirmedQuantity.value ?? 0,
  }))
  const top = shares.reduce(
    (best, item) => (item.qty > best.qty ? item : best),
    shares[0] ?? { name: "", qty: 0 }
  )
  const topProduct = products.find(product => product.productName === top.name)
  const topOptions = topProduct?.options ?? []
  const hasOptions = products.some(
    product => (product.options ?? []).length > 0
  )
  const topOptionText = topOptions
    .map(
      option =>
        `${option.optionName} ${Math.round(option.ratioInProduct ?? ratio(option.confirmedQuantity.value ?? 0, top.qty))}%`
    )
    .join(" · ")

  const lead =
    totalQty > 0 ? (
      <>
        판매 수량 {formatNumber(totalQty)}개 중{" "}
        <Em>{Math.round(ratio(top.qty, totalQty))}%</Em>가 {top.name}였
        {topOptions.length > 1
          ? `고, 그 안에서는 ${topOptionText}였어요`
          : "어요"}
      </>
    ) : (
      "아직 확정된 판매 수량이 없어요"
    )

  return (
    <K3Card
      title="상품 · 옵션별 성과"
      aside={projected ? "예정" : "확정 기준"}
      lead={lead}
      foot={`전환율 = 조회자 대비 주문 · 조회자 합계는 중복을 뺀 값 · 반품률 = 확정 수량 대비${hasOptions ? " · 옵션 줄의 조회 · 조회자 · 전환율은 상품 단위로만 집계해 – · 상품 안 = 그 상품 확정 수량 대비" : ""}`}
    >
      {totalQty > 0 && (
        <>
          <div className="flex h-3 gap-0.5 overflow-hidden rounded-[6px] bg-sz-n-100">
            {shares.map((item, index) =>
              item.qty > 0 ? (
                <i
                  key={index}
                  title={`${item.name} · ${formatNumber(item.qty)}개 · ${Math.round(ratio(item.qty, totalQty))}%`}
                  className={cn(
                    "block h-full",
                    SHARE_COLORS[index % SHARE_COLORS.length]
                  )}
                  style={{ width: `${ratio(item.qty, totalQty)}%` }}
                />
              ) : null
            )}
          </div>
          <div className="mb-3.5 mt-2 flex flex-wrap gap-x-[18px] gap-y-1.5 text-[12px] text-sz-n-600">
            {shares.map((item, index) => (
              <span key={index} className="inline-flex items-center gap-1.5">
                <i
                  className={cn(
                    "inline-block size-2 rounded-[2px]",
                    SHARE_COLORS[index % SHARE_COLORS.length]
                  )}
                />
                {item.name}{" "}
                <b className="font-medium text-sz-n-900">
                  {formatNumber(item.qty)}개
                </b>{" "}
                {Math.round(ratio(item.qty, totalQty))}%
              </span>
            ))}
          </div>
        </>
      )}
      <table className={K3_TABLE}>
        <thead>
          <tr>
            <th className={K3_TH}>상품 · 옵션</th>
            <th className={NUM_TH}>상세 조회</th>
            <th className={NUM_TH}>조회자</th>
            <th className={NUM_TH}>주문</th>
            <th className={NUM_TH}>전환율</th>
            <th className={NUM_TH}>확정 수량{projected && <Est />}</th>
            <th className={NUM_TH}>확정 거래액{projected && <Est />}</th>
            <th className={NUM_TH}>반품률</th>
          </tr>
        </thead>
        <tbody
          className={cn(K3_TBODY, "[&_td+td]:whitespace-nowrap [&_td+td]:pl-3")}
        >
          {products.map((product, index) => (
            <Fragment key={product.contractItemId ?? index}>
              <tr>
                <td className={K3_TD}>{product.productName}</td>
                <td className={cn(K3_TD, R)}>
                  {formatNumber(product.detailViews)}
                </td>
                <td className={cn(K3_TD, R)}>
                  {formatNumber(product.viewers)}
                </td>
                <td className={cn(K3_TD, R)}>
                  {formatNumber(product.orderCount)}
                </td>
                <td className={cn(K3_TD, R)}>
                  {formatFigure(product.conversionRate, "rate")}
                </td>
                <td className={cn(K3_TD, R)}>
                  {formatFigure(product.confirmedQuantity, "pieces")}
                </td>
                <td className={cn(K3_TD, R)}>
                  {formatFigure(product.confirmedSales, "won")}
                </td>
                <td className={cn(K3_TD, R)}>
                  {formatFigure(product.returnRate, "rate")}
                </td>
              </tr>
              {(product.options ?? []).map((option, optionIndex) => (
                <OptionRow
                  key={
                    option.variantId ?? `${option.optionName}-${optionIndex}`
                  }
                  option={option}
                />
              ))}
            </Fragment>
          ))}
          <tr className="[&>td]:border-t [&>td]:border-sz-n-200 [&>td]:font-semibold [&>td]:text-sz-n-900">
            <td className={K3_TD}>합계</td>
            <td className={cn(K3_TD, R)}>{formatNumber(total.detailViews)}</td>
            <td className={cn(K3_TD, R)}>{formatNumber(total.viewers)}</td>
            <td className={cn(K3_TD, R)}>{formatNumber(total.orderCount)}</td>
            <td className={cn(K3_TD, R)}>
              {formatFigure(total.conversionRate, "rate")}
            </td>
            <td className={cn(K3_TD, R)}>
              {formatFigure(total.confirmedQuantity, "pieces")}
            </td>
            <td className={cn(K3_TD, R)}>
              {formatFigure(total.confirmedSales, "won")}
            </td>
            <td className={cn(K3_TD, R)}>
              {formatFigure(total.returnRate, "rate")}
            </td>
          </tr>
        </tbody>
      </table>
    </K3Card>
  )
}

function OptionRow(props: { option: PerformanceOptionRow }) {
  const { option } = props
  const dash = <span className="text-sz-n-400">–</span>
  const extra = option.extraPrice
  return (
    <tr>
      <td className={cn(K3_TD, "whitespace-nowrap")}>
        <span className="pl-3 text-sz-n-600">└ {option.optionName}</span>{" "}
        <span className="text-[12px] text-sz-n-500">
          {[
            extra != null &&
              `${extra >= 0 ? "+" : "−"}${formatWon(Math.abs(extra))}`,
            option.ratioInProduct != null &&
              `상품 안 ${Math.round(option.ratioInProduct)}%`,
          ]
            .filter(Boolean)
            .join(" · ")}
        </span>
      </td>
      <td className={cn(K3_TD, R)}>{dash}</td>
      <td className={cn(K3_TD, R)}>{dash}</td>
      <td className={cn(K3_TD, R)}>{formatNumber(option.orderCount)}</td>
      <td className={cn(K3_TD, R)}>{dash}</td>
      <td className={cn(K3_TD, R)}>
        {formatFigure(option.confirmedQuantity, "pieces")}
      </td>
      <td className={cn(K3_TD, R)}>
        {formatFigure(option.confirmedSales, "won")}
      </td>
      <td className={cn(K3_TD, R)}>
        {formatFigure(option.returnRate, "rate")}
      </td>
    </tr>
  )
}

// ── 취소 · 반품 ──

export function BreakdownCard({ detail }: Props) {
  const { breakdown, traffic } = detail
  const changeOfMind = breakdown.returned.lines.find(
    line => line.key === "CHANGE_OF_MIND"
  )
  const changeShare =
    breakdown.returned.count > 0 && changeOfMind
      ? Math.round(ratio(changeOfMind.count, breakdown.returned.count))
      : null
  const pending = breakdown.pendingReturnCount ?? 0

  return (
    <K3Card
      title="취소 · 반품"
      aside={`총 ${formatNumber(breakdown.totalCount)}건${pending > 0 ? ` · 미처리 반품 ${formatNumber(pending)}건 포함` : ""}`}
      lead={
        breakdown.totalCount === 0 ? (
          "취소 · 반품 없이 완료됐어요"
        ) : (
          <>
            주문 {formatNumber(traffic.funnel.orders)}건 중{" "}
            <Em>{formatNumber(breakdown.totalCount)}건</Em>이 빠졌
            {changeShare != null
              ? `고, 반품의 ${changeShare}%는 단순 변심이에요`
              : "어요"}
          </>
        )
      }
      foot="배송 예외(반송 · 분실)는 반품률에 넣지 않아요 · 건별 내역은 판매 관리에서"
    >
      <table className={K3_TABLE}>
        <thead>
          <tr>
            <th className={K3_TH}>구분</th>
            <th className={cn(K3_TH, "text-right")}>건수</th>
            <th className={cn(K3_TH, "w-1/3 text-right")}>금액</th>
          </tr>
        </thead>
        <tbody className={K3_TBODY}>
          <BreakdownRows label="취소" group={breakdown.cancel} />
          <BreakdownRows label="반품" group={breakdown.returned} />
          <BreakdownRows
            label="배송 예외"
            group={breakdown.deliveryException}
          />
        </tbody>
      </table>
    </K3Card>
  )
}

function BreakdownRows(props: {
  label: string
  group: PerformanceBreakdownGroup
}) {
  const { label, group } = props
  return (
    <>
      <tr className="[&>td]:bg-sz-n-50 [&>td]:px-2 [&>td]:font-semibold [&>td]:text-sz-n-900">
        <td className={K3_TD}>{label}</td>
        <td className={cn(K3_TD, R)}>{formatNumber(group.count)}건</td>
        <td className={cn(K3_TD, R)}>{formatWon(group.amount)}</td>
      </tr>
      {group.lines.map(line => (
        <tr key={line.key}>
          <td className={K3_TD}>
            <span className="pl-3">
              {/* 서버 「직권 취소」는 화면에서 「브랜드 취소」로 부른다(1229 용어) */}
              {line.key === "SELLER_DIRECT" ? "브랜드 취소" : line.label}
            </span>
          </td>
          <td className={cn(K3_TD, R)}>{formatNumber(line.count)}건</td>
          <td className={cn(K3_TD, R)}>{formatWon(line.amount)}</td>
        </tr>
      ))}
    </>
  )
}

// ── 배송 품질 ──

export function DeliveryCard({ detail }: Props) {
  const { delivery, traffic } = detail
  const shipped = traffic.funnel.shipped
  const onTime =
    delivery.shipOnTimeRate.value == null
      ? null
      : Math.round((delivery.shipOnTimeRate.value * shipped) / 100)

  return (
    <K3Card
      title="배송 품질"
      aside="공구 기간 전체"
      lead={
        shipped > 0 && onTime != null ? (
          <>
            발송 {formatNumber(shipped)}건 중 <Em>{formatNumber(onTime)}건</Em>
            을 기한 안에 보냈어요
          </>
        ) : (
          "아직 발송한 주문이 없어요"
        )
      }
    >
      <K4
        items={[
          {
            label: "발송 기한 준수율",
            figure: delivery.shipOnTimeRate,
            unit: "rate",
            sub:
              onTime == null
                ? "발송 기록이 없어요"
                : `발송 ${formatNumber(shipped)}건 중 ${formatNumber(onTime)}건`,
          },
          {
            label: "평균 발송 소요",
            figure: delivery.avgShipDays,
            unit: "days",
            sub: "결제 완료 → 송장 등록",
          },
          {
            label: "배송 클레임률",
            figure: delivery.claimRate,
            unit: "rate",
            sub: `반송 · 분실 ${formatNumber(traffic.funnel.deliveryException)}건`,
          },
          {
            label: "문의 응답 평균",
            figure: delivery.avgInquiryHours,
            unit: "hours",
            sub: "상품 문의 답변까지",
          },
        ]}
      />
    </K3Card>
  )
}

// ── 소비자 ──

export function ConsumersCard({ detail }: Props) {
  const { consumers } = detail
  const { gender, ageBands, estimated } = consumers
  const known = ageBands.filter(
    band => band.band !== "UNKNOWN" && band.band !== "OTHER"
  )
  const topBand = known.reduce<(typeof known)[number] | null>(
    (best, band) => (!best || band.total > best.total ? band : best),
    null
  )
  const maxTotal = Math.max(1, ...ageBands.map(band => band.total))
  const topGender =
    topBand && topBand.female + topBand.male > 0
      ? topBand.female >= topBand.male
        ? "여성"
        : "남성"
      : ""
  const repeatPer10 =
    detail.kpi.repurchaseRate.value == null
      ? 0
      : Math.round(detail.kpi.repurchaseRate.value / 10)
  const acquisition = consumers.acquisitionCost
  const hasGender = gender.femaleRatio != null && gender.maleRatio != null
  const estTag = estimated ? <Est /> : null

  return (
    <K3Card
      title="소비자"
      aside={`구매확정 ${formatNumber(consumers.confirmedOrderCount)}건 기준`}
      lead={
        topBand ? (
          <>
            <Em>
              {topBand.label}
              {topGender && ` ${topGender}`}
            </Em>
            이 가장 많이 샀
            {repeatPer10 > 0 ? (
              <>
                고, 10명 중 <Em>{repeatPer10}명</Em>은 다시 산 분이에요
              </>
            ) : (
              "어요"
            )}
          </>
        ) : consumers.confirmedBuyerCount > 0 ? (
          // 나이대마다 5명이 안 되면 서버가 「기타」로 묶어 가장 많은 나이대를 말할 수 없다
          <>
            구매 소비자는{" "}
            <Em>{formatNumber(consumers.confirmedBuyerCount)}명</Em>이에요
          </>
        ) : (
          "아직 구매 소비자가 없어요"
        )
      }
      foot="분포만 보여요 · 5명 미만은 「5명 미만」으로 표시해요"
    >
      <K4
        items={[
          {
            label: <>구매 소비자{estTag}</>,
            value: `${formatNumber(consumers.confirmedBuyerCount)}명`,
            sub: `팔로워 ${formatFigure(consumers.followerShare, "rate")}`,
          },
          {
            label: "신규",
            figure: consumers.newBuyerCount,
            unit: "people",
            sub: "이 브랜드 첫 구매",
          },
          {
            label: "재구매",
            figure: consumers.repurchaseBuyerCount,
            unit: "people",
            // AA-7 · repeatInBrand 정의 그대로
            sub: "이 브랜드 이전 공구에서 구매",
          },
          {
            label: "신규 고객 획득 단가",
            figure: acquisition,
            unit: "won",
            sub:
              acquisition.state === "PENDING_SETTLEMENT"
                ? "정산이 완료되면 나와요"
                : acquisition.state === "NEGOTIATING"
                  ? `원래 ${acquisition.original == null ? "—" : formatWon(acquisition.original)}`
                  : detail.contract.totalSpend.original != null
                    ? `총 비용 ${formatFigure(detail.contract.totalSpend, "won")} ÷ ${n(consumers.newBuyerCount.value)}명`
                    : `총 비용 ÷ 신규 ${n(consumers.newBuyerCount.value)}명`,
          },
        ]}
      />
      {hasGender && (
        <>
          <SubTitle>성별</SubTitle>
          <div className="flex h-2 gap-0.5 overflow-hidden rounded-[4px]">
            <i
              className="block h-full bg-[#D9455F]"
              style={{ width: `${gender.femaleRatio}%` }}
            />
            <i
              className="block h-full bg-[#3B5BDB]"
              style={{ width: `${gender.maleRatio}%` }}
            />
          </div>
          <div className="mt-2 flex gap-3.5 text-[12px] text-sz-n-600">
            <span className="inline-flex items-center">
              <i className="mr-[5px] inline-block size-2 rounded-[2px] bg-[#D9455F]" />
              여성{" "}
              <b className="ml-0.5 font-semibold text-sz-n-900">
                {Math.round(gender.femaleRatio ?? 0)}%
              </b>
            </span>
            <span className="inline-flex items-center">
              <i className="mr-[5px] inline-block size-2 rounded-[2px] bg-[#3B5BDB]" />
              남성{" "}
              <b className="ml-0.5 font-semibold text-sz-n-900">
                {Math.round(gender.maleRatio ?? 0)}%
              </b>
            </span>
          </div>
        </>
      )}
      {ageBands.length > 0 && (
        <>
          <SubTitle>연령대 · 성별</SubTitle>
          {ageBands.map(band =>
            band.band === "UNKNOWN" ? (
              <HBar
                key={band.band}
                label={band.label}
                width={ratio(band.total, maxTotal)}
                value={`${headCount(band.total)}명`}
              />
            ) : (
              <HBar
                key={band.band}
                label={band.label}
                split={{
                  female: ratio(band.female, maxTotal),
                  male: ratio(band.male, maxTotal),
                }}
                value={`${formatNumber(band.total)}명`}
                note={`여 ${headCount(band.female)} · 남 ${headCount(band.male)}`}
              />
            )
          )}
        </>
      )}
    </K3Card>
  )
}
