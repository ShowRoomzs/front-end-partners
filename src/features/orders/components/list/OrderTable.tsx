import StatusBadge from "@/common/components/StatusBadge/StatusBadge"
import { parseServerDateTime } from "@/common/utils/formatDate"
import dayjs from "dayjs"
import {
  ActBtn,
  Cb,
  DCount,
  OrderBadge,
  SelectSm,
  SortMark,
  TNote,
} from "@/features/orders/components/shared/OrderParts"
import {
  CARRIERS,
  hasShipDueSort,
  isOperatorDelivered,
} from "@/features/orders/constants/params"
import type {
  DeliveryCarrier,
  InvoiceDraft,
  OrderItem,
  OrderListItem,
  OrderTab,
} from "@/features/orders/types"
import {
  formatDateTime,
  formatNumber,
  invoiceOfItem,
  isInvoiceLocked,
  sanitizeTrackingNumber,
  splitLabel,
  statusLabelOf,
  formatTrackingNumber,
  trackingAlertLabelOf,
} from "@/features/orders/utils/view"
import { cn } from "@/lib/utils"
import type { ReactNode } from "react"

type InvoicePatch = Partial<Pick<InvoiceDraft, "carrier" | "trackingNumber">>

export interface InvoiceRowState {
  draft: InvoiceDraft | undefined
  filled: boolean
  error: string | null
}

export interface OrderTableContext {
  tab: OrderTab
  selectedIds: Set<number>
  onToggleSelect: (id: number, checked: boolean) => void
  onToggleSelectAll: (checked: boolean) => void
  onOpenDetail: (row: OrderListItem) => void
  onPrepareStart: (row: OrderListItem) => void
  /** 발송 기한 열 정렬(신규·상품준비중) */
  shipDueSortActive: boolean
  onToggleShipDueSort: () => void
  // 상품준비중 — 셀 입력
  invoiceOf: (row: OrderListItem) => InvoiceRowState
  onInvoiceChange: (
    row: OrderListItem,
    patch: InvoicePatch,
    /** 상품별로 나눈 주문에서 고친 상품 — 그 상품이 든 송장만 바뀐다 */
    item?: OrderItem
  ) => void
  onInvoiceBlur: (row: OrderListItem) => void
  onRegisterRow: (row: OrderListItem) => void
  registeringIds: Set<number>
  // 배송중 — 「택배 수거 확인 필요」 행만 송장 셀이 열린다
  shipEditOf: (row: OrderListItem) => { value: string; error: string | null }
  onShipEditChange: (row: OrderListItem, value: string) => void
  onUpdateShipment: (row: OrderListItem) => void
  updatingIds: Set<number>
}

interface OrderColumn {
  key: string
  header: ReactNode
  width?: number
  center?: boolean
  /** 체크박스·토글처럼 좁은 열은 기본 패딩(16px)을 줄인다 */
  cellClassName?: string
  /** 첫 줄 — 주문 단위 값과 첫 상품 */
  render: (row: OrderListItem) => ReactNode
  /** 둘째 상품부터의 줄 — 없으면 빈칸으로 둔다(주문 단위 값은 첫 줄에만 적는다) */
  renderItem?: (row: OrderListItem, item: OrderItem) => ReactNode
}

/**
 * 줄 순서 — 상품마다 한 줄(10a~10e · 1229 AK-33). 첫 줄에 버튼 · 입력 칸이 있어
 * 취소된 상품은 뒤로, 취소 요청 탭에서는 요청한 상품을 앞으로 보낸다.
 */
function linesOf(row: OrderListItem): Array<OrderItem> {
  const rank = (item: OrderItem) =>
    item.cancelled ? 2 : item.cancelRequested ? 0 : 1
  return [...row.items].sort((a, b) => rank(a) - rank(b))
}

/**
 * 상품준비중 셀 입력 — 첫 줄은 늘 열려 있고, 둘째 상품부터는 엑셀에서 상품별로 나눈 주문의 다른 송장만 열린다.
 * 파일에 없는 상품은 빈칸으로 닫아 둔다.
 */
function invoiceCellOf(
  row: OrderListItem,
  ctx: OrderTableContext,
  item: OrderItem | undefined
) {
  const { draft, error } = ctx.invoiceOf(row)
  const first = linesOf(row)[0]
  const target = item ?? first
  const invoice = target ? invoiceOfItem(row, draft, target) : (draft ?? null)
  const disabled = draft?.lines
    ? !invoice ||
      (item !== undefined && invoice === invoiceOfItem(row, draft, first))
    : item !== undefined
  return { invoice, disabled, target, error: item ? null : error }
}

function CarrierInput(props: {
  row: OrderListItem
  ctx: OrderTableContext
  item?: OrderItem
}) {
  const { row, ctx, item } = props
  const { invoice, disabled, target } = invoiceCellOf(row, ctx, item)
  if (item?.cancelled) return null
  return (
    <SelectSm
      aria-label={`${item?.productName ?? row.orderNumber} 택배사`}
      className="w-full"
      value={invoice?.carrier ?? ""}
      disabled={disabled}
      onClick={event => event.stopPropagation()}
      onChange={event =>
        ctx.onInvoiceChange(
          row,
          { carrier: event.target.value as DeliveryCarrier | "" },
          target
        )
      }
    >
      <option value="">선택</option>
      {CARRIERS.map(carrier => (
        <option key={carrier.value} value={carrier.value}>
          {carrier.label}
        </option>
      ))}
    </SelectSm>
  )
}

function TrackingInput(props: {
  row: OrderListItem
  ctx: OrderTableContext
  item?: OrderItem
}) {
  const { row, ctx, item } = props
  const { invoice, disabled, target, error } = invoiceCellOf(row, ctx, item)
  if (item?.cancelled) return null
  return (
    <input
      aria-label={`${item?.productName ?? row.orderNumber} 송장번호`}
      inputMode="numeric"
      placeholder="숫자만 10~14자리"
      value={invoice?.trackingNumber ?? ""}
      disabled={disabled}
      onClick={event => event.stopPropagation()}
      onChange={event =>
        ctx.onInvoiceChange(
          row,
          { trackingNumber: sanitizeTrackingNumber(event.target.value) },
          target
        )
      }
      onBlur={() => ctx.onInvoiceBlur(row)}
      className={cn(
        "h-8 w-full rounded-[6px] border px-[9px] text-[13px] tabular-nums outline-none placeholder:text-sz-n-400 focus:ring-[3px] focus:ring-sz-accent-50",
        disabled ? "bg-sz-n-100 text-sz-n-400" : "bg-white text-sz-n-900",
        error
          ? "border-sz-danger-text"
          : "border-sz-n-300 focus:border-sz-accent-500"
      )}
    />
  )
}

/** 송장 입력에 쓰는 열 — 취소 요청으로 잠긴 주문은 둘째 줄부터 비운다 */
const INVOICE_COLUMN_KEYS = [
  "shipDue",
  "carrierInput",
  "trackingInput",
  "manage",
]

const SHIP_DUE_TITLE =
  "송장을 등록한 시각으로 판정해요 · 공구 종료 + 브랜드 설정 N영업일"

/**
 * 탭마다 컬럼이 다르다(rev.5) — 한 표에 모든 상태를 담으면 그 탭에서 필요한 정보가 밀려난다.
 * 컬럼 폭은 시안 그대로이고, 남는 폭은 상품 열이 가져간다.
 */
function buildColumns(
  ctx: OrderTableContext,
  rows: Array<OrderListItem>
): Array<OrderColumn> {
  const { tab } = ctx
  const isCancelledTab = tab === "CANCELLED"

  const allSelected =
    rows.length > 0 &&
    rows.every(row => ctx.selectedIds.has(row.deliveryGroupId))

  const checkbox: OrderColumn = {
    key: "checkbox",
    header: (
      <Cb
        label="이 페이지 전체 선택"
        checked={allSelected}
        onChange={ctx.onToggleSelectAll}
      />
    ),
    width: 34,
    cellClassName: "pl-4 pr-0",
    render: row => (
      <Cb
        label={`${row.orderNumber} 선택`}
        checked={ctx.selectedIds.has(row.deliveryGroupId)}
        onChange={checked => ctx.onToggleSelect(row.deliveryGroupId, checked)}
      />
    ),
  }

  // 시안은 114px(ORD-24118)이지만 실제 주문번호는 「결제일-순번」 15자라 그 폭에 다 들어가게 넓혔다
  const orderNumber = (width = 150): OrderColumn => ({
    key: "orderNumber",
    header: "주문번호",
    width,
    render: row => (
      <span
        className={cn(
          "block truncate tabular-nums",
          (isCancelledTab || row.status === "CANCELLED") && "text-sz-n-400"
        )}
        title={row.orderNumber}
      >
        {row.orderNumber}
      </span>
    ),
  })

  const groupBuy: OrderColumn = {
    key: "groupBuy",
    header: "공구명",
    width: 126,
    render: row => (
      <span
        className={cn(
          "block truncate",
          isCancelledTab || row.status === "CANCELLED"
            ? "text-sz-n-400"
            : "text-sz-n-700"
        )}
        title={row.groupBuyName ?? undefined}
      >
        {row.groupBuyName ?? "—"}
      </span>
    ),
  }

  const recipient = (width = 70): OrderColumn => ({
    key: "recipient",
    header: "소비자",
    width,
    render: row => (
      <span
        className={cn(
          "block truncate",
          (isCancelledTab || row.status === "CANCELLED") && "text-sz-n-400"
        )}
        title={row.recipientName}
      >
        {row.recipientName}
      </span>
    ),
  })

  const isStruck = (row: OrderListItem, item?: OrderItem) =>
    isCancelledTab || row.status === "CANCELLED" || Boolean(item?.cancelled)

  const productName = (row: OrderListItem, item?: OrderItem) => {
    const name = item
      ? [item.productName, item.optionName].filter(Boolean).join(" · ")
      : (row.productSummary ?? "—")
    const struck = isStruck(row, item)
    return (
      <span
        className={cn(
          "block truncate font-medium group-hover:text-sz-accent-600",
          struck ? "text-sz-n-400 line-through" : "text-sz-n-900"
        )}
        title={name}
      >
        {name}
      </span>
    )
  }

  const product: OrderColumn = {
    key: "product",
    header: "상품",
    render: row => productName(row, linesOf(row)[0]),
    renderItem: productName,
  }

  const quantityText = (row: OrderListItem, item?: OrderItem) => (
    <span
      className={cn("tabular-nums", isStruck(row, item) && "text-sz-n-400")}
    >
      {item?.quantity ?? row.totalQuantity}
    </span>
  )

  const quantity: OrderColumn = {
    key: "quantity",
    header: "수량",
    width: 52,
    center: true,
    render: row => quantityText(row, linesOf(row)[0]),
    renderItem: quantityText,
  }

  const shipDue = (width: number): OrderColumn => ({
    key: "shipDue",
    header: (
      <span title={SHIP_DUE_TITLE}>
        발송 기한
        {hasShipDueSort(tab) ? (
          <button
            type="button"
            onClick={ctx.onToggleShipDueSort}
            aria-label="발송 기한 임박순으로 정렬"
            aria-pressed={ctx.shipDueSortActive}
            className="cursor-pointer"
          >
            <SortMark active={ctx.shipDueSortActive} />
          </button>
        ) : null}
      </span>
    ),
    width,
    center: true,
    render: row => <ShipDueCell row={row} tab={tab} />,
  })

  const orderedAt: OrderColumn = {
    key: "orderedAt",
    header: (
      <>
        주문 일시
        {tab === "ALL" && <SortMark active />}
      </>
    ),
    width: 134,
    center: true,
    render: row => (
      <span className="whitespace-nowrap tabular-nums text-sz-n-500">
        {formatDateTime(row.orderedAt)}
      </span>
    ),
  }

  const carrierText = (width: number): OrderColumn => ({
    key: "carrier",
    header: "택배사",
    width,
    render: row => (
      <span className="block truncate">{row.carrierLabel ?? "—"}</span>
    ),
  })

  const lastTracking: OrderColumn = {
    key: "lastTracking",
    header: "최종 갱신",
    width: 132,
    center: true,
    render: row => <LastTrackingCell row={row} />,
  }

  switch (tab) {
    case "NEW":
      return [
        checkbox,
        orderNumber(),
        groupBuy,
        recipient(),
        product,
        quantity,
        shipDue(134),
        orderedAt,
        {
          key: "manage",
          header: "관리",
          width: 100,
          center: true,
          render: row => (
            <ActBtn
              primary
              onClick={event => {
                event.stopPropagation()
                ctx.onPrepareStart(row)
              }}
            >
              준비 시작
            </ActBtn>
          ),
        },
      ]

    case "PREPARING":
      return [
        checkbox,
        orderNumber(),
        recipient(),
        product,
        quantity,
        {
          ...shipDue(124),
          renderItem: (row, item) => {
            if (item.cancelled) {
              return <span className="text-[11px] text-sz-n-400">취소</span>
            }
            const { draft } = ctx.invoiceOf(row)
            const invoice = invoiceOfItem(row, draft, item)
            if (!invoice) {
              return (
                <span className="text-[11px] text-sz-n-400">
                  파일에 없는 상품
                </span>
              )
            }
            const same =
              !draft?.lines ||
              invoice === invoiceOfItem(row, draft, linesOf(row)[0])
            return (
              // 목록에서 나누는 것은 아직 없다 — 나눈 송장은 일괄 업로드(상품주문번호)로 채운다
              <span
                className="inline-flex items-center gap-[7px] whitespace-nowrap text-[11px] text-sz-n-700"
                title={
                  same
                    ? "한 주문의 상품은 같은 송장으로 등록돼요"
                    : "엑셀에 적은 대로 다른 송장으로 등록돼요"
                }
              >
                <Cb
                  label={`${item.productName} 위와 같은 송장`}
                  checked={same}
                  disabled
                  onChange={() => undefined}
                />
                위와 같은 송장
              </span>
            )
          },
        },
        {
          key: "carrierInput",
          header: "택배사",
          width: 150,
          render: row => <CarrierInput row={row} ctx={ctx} />,
          renderItem: (row, item) => (
            <CarrierInput row={row} ctx={ctx} item={item} />
          ),
        },
        {
          key: "trackingInput",
          header: "송장번호",
          width: 172,
          render: row => {
            const { error } = ctx.invoiceOf(row)
            return (
              <>
                <TrackingInput row={row} ctx={ctx} />
                {error && (
                  <span
                    role="alert"
                    className="mt-1 block whitespace-normal text-[11px] leading-[1.5] text-sz-danger-text"
                  >
                    {error}
                  </span>
                )}
              </>
            )
          },
          renderItem: (row, item) => (
            <TrackingInput row={row} ctx={ctx} item={item} />
          ),
        },
        {
          key: "manage",
          header: "관리",
          width: 96,
          center: true,
          render: row => {
            const { filled, error } = ctx.invoiceOf(row)
            return (
              <ActBtn
                primary={filled && !error}
                disabled={
                  !filled ||
                  Boolean(error) ||
                  ctx.registeringIds.has(row.deliveryGroupId)
                }
                onClick={event => {
                  event.stopPropagation()
                  ctx.onRegisterRow(row)
                }}
              >
                송장 등록
              </ActBtn>
            )
          },
          renderItem: (_row, item) =>
            item.cancelled ? null : <ActBtn disabled>송장 등록</ActBtn>,
        },
      ]

    case "CANCEL_REQUESTED":
      return [
        orderNumber(),
        recipient(80),
        product,
        {
          key: "reason",
          header: "요청 사유",
          width: 150,
          render: row => (
            <>
              {/* 목록 셀은 한 줄 — 사유 상세는 호버(10d rev.8 A안) */}
              <span
                className="block truncate"
                title={row.cancelRequest?.reasonDetail ?? undefined}
              >
                {row.cancelRequest?.reasonLabel ?? "—"}
              </span>
            </>
          ),
          renderItem: (row, item) =>
            item.cancelRequested ? (
              <span className="block truncate">
                {row.cancelRequest?.reasonLabel ?? "—"}
              </span>
            ) : (
              <span className="text-sz-n-400">
                {item.cancelled ? "취소" : "요청 안 함"}
              </span>
            ),
        },
        {
          key: "requestedAt",
          header: "요청 일시",
          width: 140,
          center: true,
          render: row => (
            <span className="whitespace-nowrap tabular-nums text-sz-n-500">
              {formatDateTime(row.cancelRequest?.requestedAt ?? null)}
            </span>
          ),
        },
        {
          // 응답 기한 = 요청 + 2영업일의 끝(서버 계산) · 자동 승인 없음 · 당일이면 「오늘 마감」 칩(10d rev.9)
          key: "respondDue",
          header: "응답 기한",
          width: 150,
          center: true,
          render: row => {
            const due = row.cancelRequest?.respondDueAt ?? null
            const isToday =
              due !== null && parseServerDateTime(due).isSame(dayjs(), "day")
            return isToday ? (
              <span title={formatDateTime(due)}>
                <StatusBadge variant="warning">오늘 마감</StatusBadge>
              </span>
            ) : (
              <span className="whitespace-nowrap tabular-nums text-sz-n-500">
                {formatDateTime(due)}
              </span>
            )
          },
        },
        {
          key: "manage",
          header: "관리",
          width: 104,
          center: true,
          render: row => (
            <ActBtn
              primary
              onClick={event => {
                event.stopPropagation()
                ctx.onOpenDetail(row)
              }}
            >
              요청 확인
            </ActBtn>
          ),
        },
      ]

    case "SHIPPING":
    case "RETURNING":
      return [
        orderNumber(),
        recipient(),
        product,
        carrierText(124),
        {
          key: "tracking",
          header: "송장번호",
          width: 150,
          render: row => <TrackingCell row={row} ctx={ctx} />,
        },
        lastTracking,
        {
          key: "manage",
          header: "관리",
          width: 96,
          center: true,
          render: row => {
            if (row.status === "RETURNING") {
              // 반송 건은 송장 수정이 의미가 없다 — 번호가 맞아도 물건이 돌아오는 중이다
              return <ActBtn disabled>수정</ActBtn>
            }
            if (row.overlays.trackingAlert === "PICKUP_UNCONFIRMED") {
              const edit = ctx.shipEditOf(row)
              const unchanged =
                !edit.value || edit.value === (row.trackingNumber ?? "")
              return (
                <ActBtn
                  primary
                  disabled={
                    unchanged || ctx.updatingIds.has(row.deliveryGroupId)
                  }
                  onClick={event => {
                    event.stopPropagation()
                    ctx.onUpdateShipment(row)
                  }}
                >
                  수정
                </ActBtn>
              )
            }
            return <span className="text-sz-n-300">—</span>
          },
        },
      ]

    case "DELIVERED":
      return [
        orderNumber(),
        recipient(),
        product,
        carrierText(120),
        {
          key: "tracking",
          header: "송장번호",
          width: 144,
          render: row => (
            <span className="block truncate tabular-nums">
              {formatTrackingNumber(row.trackingNumber)}
            </span>
          ),
        },
        {
          key: "deliveredAt",
          header: "배송완료",
          width: 134,
          center: true,
          render: row => (
            <span
              className="whitespace-nowrap tabular-nums text-sz-n-500"
              title={
                isOperatorDelivered(row.deliveredSourceLabel)
                  ? "운영팀 처리"
                  : (row.deliveredSourceLabel ?? undefined)
              }
            >
              {formatDateTime(row.deliveredAt)}
            </span>
          ),
        },
        {
          key: "confirmDue",
          header: "구매확정 예정",
          width: 118,
          center: true,
          render: row =>
            row.confirmRemainingDays !== null ? (
              <DCount days={row.confirmRemainingDays} small />
            ) : row.overlays.openClaimCount > 0 ? (
              // 보류 중인 반품·교환이 있으면 구매확정 날짜를 약속하지 않는다
              <span className="block whitespace-normal break-keep text-[11px] leading-[1.4] text-sz-n-600">
                반품·교환 진행 중
              </span>
            ) : (
              <span className="text-sz-n-300">—</span>
            ),
        },
      ]

    case "CONFIRMED":
      return [
        orderNumber(),
        recipient(),
        product,
        {
          key: "paidAmount",
          header: "결제 금액",
          width: 104,
          center: true,
          render: row => (
            <span className="tabular-nums">{formatNumber(row.paidAmount)}</span>
          ),
        },
        {
          key: "confirmedAt",
          header: "구매확정",
          width: 134,
          center: true,
          render: row => (
            <span className="whitespace-nowrap tabular-nums text-sz-n-500">
              {formatDateTime(row.confirmedAt)}
            </span>
          ),
        },
        {
          key: "settlement",
          header: "정산",
          width: 168,
          render: row => <SettlementCell row={row} />,
        },
      ]

    case "CANCELLED":
      return [
        orderNumber(),
        groupBuy,
        recipient(),
        product,
        quantity,
        {
          key: "cancelledAt",
          header: "취소 일시",
          width: 134,
          center: true,
          render: row => (
            <span className="whitespace-nowrap tabular-nums text-sz-n-500">
              {formatDateTime(row.cancelledAt)}
            </span>
          ),
        },
        {
          key: "refund",
          header: "환불",
          width: 120,
          center: true,
          render: row => (
            <span className="text-sz-n-600">{refundText(row)}</span>
          ),
        },
        {
          key: "cancelType",
          header: "취소 사유",
          width: 168,
          render: row => {
            const { main, sub } = splitLabel(row.cancelTypeLabel)
            return (
              <>
                <span className="block truncate">{main}</span>
                {sub && <TNote>{sub}</TNote>}
              </>
            )
          },
        },
      ]

    case "ALL":
    default:
      return [
        orderNumber(),
        groupBuy,
        recipient(),
        product,
        quantity,
        shipDue(134),
        orderedAt,
        {
          key: "status",
          header: "상태",
          width: 104,
          center: true,
          render: row => <StatusCell row={row} />,
        },
        {
          key: "manage",
          header: "관리",
          width: 100,
          center: true,
          render: row => (
            <ActBtn
              onClick={event => {
                event.stopPropagation()
                ctx.onOpenDetail(row)
              }}
            >
              보기
            </ActBtn>
          ),
        },
      ]
  }
}

/** 취소 환불은 모두 PG 자동(준비 시작 전 소비자 취소 · 요청 승인 · 브랜드 취소 — 서버 SellerOrderControllerDocs E5 · E6) */
function refundText(row: OrderListItem) {
  return row.cancelTypeLabel?.startsWith("소비자 취소")
    ? "전액 · PG 자동"
    : "요청분 · PG 자동"
}

/**
 * 발송 기한 — 이미 발송된 건은 기한이 의미 없어 「—」로 비운다(rev.3).
 * 취소 요청이 걸린 건도 요청을 처리하기 전엔 발송할 수 없어 「—」다(10e A3) — 이때 서버는 기한을 멈춘다(`shipDuePaused`).
 * 상품준비중에서 넘긴 기한은 날짜 대신 「발송 기한 지남」(위험) 배지만 두고 날짜는 호버로 본다(A2a).
 */
function ShipDueCell(props: { row: OrderListItem; tab: OrderTab }) {
  const { row, tab } = props
  const workable = row.status === "NEW" || row.status === "PREPARING"
  if (
    !workable ||
    !row.shipDueAt ||
    row.overlays.cancelRequested ||
    row.shipDuePaused
  ) {
    return <span className="text-sz-n-300">—</span>
  }
  if (row.overlays.shipOverdue && tab === "PREPARING") {
    return (
      <span title={formatDateTime(row.shipDueAt)}>
        <StatusBadge variant="danger">발송 기한 지남</StatusBadge>
      </span>
    )
  }
  return (
    <span
      className={cn(
        "whitespace-nowrap tabular-nums",
        row.overlays.shipOverdue
          ? "font-medium text-sz-warning-text"
          : "text-sz-n-500"
      )}
    >
      {formatDateTime(row.shipDueAt)}
    </span>
  )
}

/** 배송중 「최종 갱신」 — 위치보다 갱신이 멈춘 것이 문제 신호다(rev.6). 배지가 곧 이상 표시다 */
function LastTrackingCell(props: { row: OrderListItem }) {
  const { row } = props
  const value = formatDateTime(row.lastTrackingAt)

  if (row.status === "RETURNING") {
    return (
      <span className="whitespace-nowrap font-medium tabular-nums text-sz-danger-text">
        {value}
        <span className="mt-1 block">
          <StatusBadge variant="danger">반송 중</StatusBadge>
        </span>
      </span>
    )
  }
  if (row.overlays.trackingAlert) {
    const danger = row.overlays.trackingAlert === "STALLED"
    return (
      <span title={`최종 갱신 ${value}`}>
        <StatusBadge variant={danger ? "danger" : "warning"}>
          {trackingAlertLabelOf(row.overlays)}
        </StatusBadge>
      </span>
    )
  }
  return (
    <span className="whitespace-nowrap tabular-nums text-sz-n-500">
      {value}
    </span>
  )
}

/**
 * 배송중 송장 셀 — 기본 읽기 전용이고 「택배 수거 확인 필요」 행만 편집이 열린다.
 * 경고 배지가 곧 편집 권한이다(rev.6). 배송 조회 멈춤은 고칠 번호가 아니라 스캔 문제라 목록에서 열지 않는다.
 */
function TrackingCell(props: { row: OrderListItem; ctx: OrderTableContext }) {
  const { row, ctx } = props
  if (
    row.status === "SHIPPING" &&
    row.overlays.trackingAlert === "PICKUP_UNCONFIRMED"
  ) {
    const edit = ctx.shipEditOf(row)
    return (
      <>
        <input
          aria-label={`${row.orderNumber} 송장번호 수정`}
          inputMode="numeric"
          value={edit.value}
          onClick={event => event.stopPropagation()}
          onChange={event =>
            ctx.onShipEditChange(
              row,
              sanitizeTrackingNumber(event.target.value)
            )
          }
          className={cn(
            "h-8 w-full rounded-[6px] border bg-white px-[9px] text-[13px] tabular-nums text-sz-n-900 outline-none focus:ring-[3px] focus:ring-sz-accent-50",
            edit.error
              ? "border-sz-danger-text"
              : "border-sz-n-300 focus:border-sz-accent-500"
          )}
        />
        {edit.error && (
          <span
            role="alert"
            className="mt-1 block whitespace-normal text-[11px] leading-[1.5] text-sz-danger-text"
          >
            {edit.error}
          </span>
        )}
      </>
    )
  }
  return (
    <span className="block truncate tabular-nums">
      {formatTrackingNumber(row.trackingNumber)}
    </span>
  )
}

/**
 * 구매확정 「정산」 — 구매확정 ≠ 정산 완료. 정산은 공구의 전 항목 종료 뒤 일괄 실행된다.
 * 반품·교환이 걸린 건은 **중립** 배지다 — 정산 전일 수 있는데 경고색을 쓰면 위험 신호가 무의미해진다.
 */
function SettlementCell(props: { row: OrderListItem }) {
  const { row } = props
  if (row.overlays.openClaimCount > 0) {
    return (
      <>
        <StatusBadge variant="neutral">클레임</StatusBadge>
        <TNote>클레임 종료 후 다시 계산</TNote>
      </>
    )
  }
  return (
    <>
      {/* 정산 모듈이 생기기 전까지 서버는 null을 준다 — 구매확정 건은 규칙상 정산 대상이다 */}
      {row.settlementLabel ?? "정산 대상"}
      <TNote>공구 종료 후 한 번에</TNote>
    </>
  )
}

/** 전체 탭 상태 열 — 이 탭만 상태 열을 유지한다. 오버레이는 배지 아래 보조 줄로 덧붙인다 */
function StatusCell(props: { row: OrderListItem }) {
  const { row } = props
  if (row.overlays.cancelRequested) {
    return <StatusBadge variant="warning">취소 요청</StatusBadge>
  }
  return (
    <>
      <OrderBadge tone={row.statusTone}>{statusLabelOf(row)}</OrderBadge>
      {row.overlays.trackingAlert && (
        <TNote
          className={cn(
            "font-medium",
            row.overlays.trackingAlert === "STALLED"
              ? "text-sz-danger-text"
              : "text-sz-warning-text"
          )}
        >
          {trackingAlertLabelOf(row.overlays)}
        </TNote>
      )}
      {row.status === "CONFIRMED" && row.overlays.openClaimCount > 0 && (
        <span className="mt-[3px] block">
          <StatusBadge variant="neutral">클레임</StatusBadge>
        </span>
      )}
    </>
  )
}

/** 너비 없는(남는 폭을 받는) 열이 좁은 창에서도 지키는 최소 폭 */
const FLEX_COL_MIN_WIDTH = 160

/**
 * 주문 목록 표. 공용 Table은 상품마다 한 줄·셀 입력을 담지 못해(머리글과 본문이 다른 table) 시안
 * `table{table-layout:fixed}`를 그대로 옮긴 단일 표로 그린다.
 */
export default function OrderTable(props: {
  ctx: OrderTableContext
  rows: Array<OrderListItem>
  /** 데이터 0건일 때 머리글 아래에 넣을 내용(A5) */
  emptyState?: ReactNode
  isLoading?: boolean
}) {
  const { ctx, rows, emptyState, isLoading = false } = props
  const columns = buildColumns(ctx, rows)
  // 시안 열 너비는 1440px 기준이다 — 좁은 창에서 너비 없는 열(상품 · 옵션)이 0으로 줄지 않게 한다
  const tableMinWidth = columns.reduce(
    (sum, column) => sum + (column.width ?? FLEX_COL_MIN_WIDTH),
    0
  )

  return (
    <div className="relative overflow-x-auto">
      <table
        style={{ minWidth: tableMinWidth }}
        className={cn(
          "w-full table-fixed border-collapse transition-opacity",
          isLoading && "opacity-60"
        )}
      >
        <colgroup>
          {columns.map(column => (
            <col
              key={column.key}
              style={column.width ? { width: column.width } : undefined}
            />
          ))}
        </colgroup>
        <thead>
          <tr>
            {columns.map(column => (
              <td
                key={column.key}
                className={cn(
                  "whitespace-nowrap border-b border-sz-n-200 bg-sz-n-100 px-4 py-[11px] text-[11px] font-semibold tracking-[.2px] text-sz-n-600",
                  column.center && "text-center",
                  column.cellClassName
                )}
              >
                {column.header}
              </td>
            ))}
          </tr>
        </thead>
        {rows.map((row, index) => {
          const locked = isInvoiceLocked(ctx.tab, row)
          // 잠긴 행은 입력이 없으니 채움 배경도 없다
          const invoice =
            ctx.tab === "PREPARING" && !locked ? ctx.invoiceOf(row) : undefined
          const selected = ctx.selectedIds.has(row.deliveryGroupId)
          const restItems = linesOf(row).slice(1)
          return (
            // 한 주문의 상품 줄은 한 묶음으로 움직인다(호버 · 선택 배경 · 구분선)
            <tbody
              key={row.deliveryGroupId}
              onClick={() => ctx.onOpenDetail(row)}
              className={cn(
                "group cursor-pointer hover:bg-sz-accent-50",
                invoice?.filled &&
                  (invoice.error ? "bg-[#FDF6F6]" : "bg-sz-accent-50"),
                !invoice?.filled && selected && "bg-sz-accent-50"
              )}
            >
              <tr>
                {columns.map(column => {
                  const cellClassName = cn(
                    "px-4 py-[13px] align-middle text-[12px] text-sz-n-900",
                    index > 0 && "border-t border-sz-n-200",
                    column.center && "text-center",
                    column.cellClassName
                  )
                  if (locked) {
                    // 택배사·송장번호 두 칸을 합쳐 잠금 사유를 적는다(10b) — 송장번호 칸은 건너뛴다
                    if (column.key === "carrierInput") {
                      return (
                        <td
                          key={column.key}
                          colSpan={2}
                          className={cn(
                            cellClassName,
                            "text-[11px] text-sz-warning-text"
                          )}
                        >
                          <StatusBadge variant="warning">취소 요청</StatusBadge>{" "}
                          취소 요청을 처리한 뒤 등록할 수 있어요(하위주문 전체)
                        </td>
                      )
                    }
                    if (column.key === "trackingInput") {
                      return null
                    }
                    if (column.key === "manage") {
                      return (
                        <td key={column.key} className={cellClassName}>
                          <ActBtn disabled>송장 등록</ActBtn>
                        </td>
                      )
                    }
                  }
                  return (
                    <td key={column.key} className={cellClassName}>
                      {column.render(row)}
                    </td>
                  )
                })}
              </tr>
              {restItems.map(item => (
                <tr key={item.orderProductId}>
                  {columns.map(column => (
                    <td
                      key={column.key}
                      className={cn(
                        "px-4 pb-[13px] pt-0.5 align-middle text-[12px] text-sz-n-900",
                        column.center && "text-center",
                        column.cellClassName
                      )}
                    >
                      {locked && INVOICE_COLUMN_KEYS.includes(column.key)
                        ? null
                        : column.renderItem?.(row, item)}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          )
        })}
      </table>
      {rows.length === 0 && (
        <div className="flex w-full justify-center">
          {isLoading ? (
            <div className="py-12 text-[12px] text-sz-n-500">불러오는 중…</div>
          ) : (
            emptyState
          )}
        </div>
      )}
    </div>
  )
}
