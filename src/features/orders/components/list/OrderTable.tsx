import StatusBadge from "@/common/components/StatusBadge/StatusBadge"
import { parseServerDateTime } from "@/common/utils/formatDate"
import dayjs from "dayjs"
import {
  ActBtn,
  Cb,
  DCount,
  OrderBadge,
  GridSelect,
  SortMark,
} from "@/features/orders/components/shared/OrderParts"
import InvoiceInput from "@/features/orders/components/shared/InvoiceInput"
import {
  CARRIERS,
  hasShipDueSort,
  isOperatorDelivered,
} from "@/features/orders/constants/params"
import type {
  DeliveryCarrier,
  InvoiceLine,
  OrderItem,
  OrderListItem,
  OrderShipment,
  OrderTab,
} from "@/features/orders/types"
import {
  cancelTypeLabelOf,
  formatDateTime,
  formatNumber,
  isInvoiceLocked,
  statusLabelOf,
  formatTrackingNumber,
  trackingAlertLabelOf,
} from "@/features/orders/utils/view"
import {
  isInvoiceFilled,
  itemNoOf,
  orderedItemsOf,
  type InvoiceSegment,
  type InvoiceSlot,
} from "@/features/orders/utils/invoiceDraft"
import { cn } from "@/lib/utils"
import type { ReactNode } from "react"

type InvoicePatch = Partial<Pick<InvoiceLine, "carrier" | "trackingNumber">>

export interface InvoiceRowState {
  slots: Array<InvoiceSlot>
  segments: Array<InvoiceSegment & { error: string | null }>
  /** 먼저 보낸 상품을 확인했다 — 그 전에는 상품별로 나눌 수 없다 */
  ready: boolean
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
    itemNo: number,
    patch: InvoicePatch
  ) => void
  /** 「위와 같은 송장」 — 풀면 그 상품부터 다른 송장을 적는다 */
  onToggleSameInvoice: (
    row: OrderListItem,
    itemNo: number,
    same: boolean
  ) => void
  onInvoiceBlur: (row: OrderListItem) => void
  /** 그 상품이 든 송장 하나만 등록한다 */
  onRegisterRow: (row: OrderListItem, itemNo: number) => void
  registeringIds: Set<number>
  /** 배송중 — 상품마다 다른 송장으로 보낸 주문의 송장들(한 장이면 빈 배열) */
  splitShipmentsOf: (row: OrderListItem) => Array<OrderShipment>
  // 배송중 — 「택배 수거 확인 필요」 행만 송장 셀이 열린다
  shipEditOf: (row: OrderListItem) => {
    value: string
    /** 지금 등록된 번호 */
    current: string
    error: string | null
  }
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

/** 상품 한 줄의 송장 칸 — 취소된 상품은 null, 먼저 보낸 상품은 `sent`만 있다 */
function invoiceCellOf(
  row: OrderListItem,
  ctx: OrderTableContext,
  item: OrderItem = orderedItemsOf(row)[0]
) {
  if (!item || item.cancelled) return null
  const itemNo = itemNoOf(row, item)
  const { slots, segments, ready } = ctx.invoiceOf(row)
  const segment = segments.find(line => line.itemNos.includes(itemNo))
  return {
    item,
    itemNo,
    ready,
    sent: slots.find(slot => slot.itemNo === itemNo)?.sent ?? null,
    segment,
    // 윗줄과 같은 송장이면 윗줄 값을 비춰만 준다
    isHead: segment?.itemNos[0] === itemNo,
  }
}

interface InvoiceCellProps {
  row: OrderListItem
  ctx: OrderTableContext
  item?: OrderItem
}

/** 둘째 줄부터 「위와 같은 송장」 — 먼저 보낸 상품 바로 아래에는 없다(10b A2q) */
function SameInvoiceCell({ row, ctx, item }: InvoiceCellProps) {
  const cell = invoiceCellOf(row, ctx, item)
  if (!cell?.segment || (cell.isHead && !cell.segment.canJoin)) return null
  const { itemNo, isHead, ready } = cell
  return (
    <label
      onClick={event => event.stopPropagation()}
      className={cn(
        "inline-flex items-center gap-[7px] whitespace-nowrap text-[12px] leading-none text-sz-n-700",
        ready ? "cursor-pointer" : "cursor-not-allowed"
      )}
    >
      <Cb
        label={`${cell.item.productName} 위와 같은 송장`}
        checked={!isHead}
        disabled={!ready}
        onChange={same => ctx.onToggleSameInvoice(row, itemNo, same)}
      />
      위와 같은 송장
    </label>
  )
}

function CarrierInput({ row, ctx, item }: InvoiceCellProps) {
  const cell = invoiceCellOf(row, ctx, item)
  if (!cell) return null
  if (cell.sent) {
    return <span className="block truncate">{cell.sent.carrierLabel}</span>
  }
  return (
    <GridSelect
      aria-label={`${item?.productName ?? row.orderNumber} 택배사`}
      value={cell.segment?.carrier ?? ""}
      disabled={!cell.isHead}
      onClick={event => event.stopPropagation()}
      onChange={event =>
        ctx.onInvoiceChange(row, cell.itemNo, {
          carrier: event.target.value as DeliveryCarrier | "",
        })
      }
    >
      <option value="">선택</option>
      {CARRIERS.map(carrier => (
        <option key={carrier.value} value={carrier.value}>
          {carrier.label}
        </option>
      ))}
    </GridSelect>
  )
}

function TrackingInput({ row, ctx, item }: InvoiceCellProps) {
  const cell = invoiceCellOf(row, ctx, item)
  if (!cell) return null
  if (cell.sent) {
    return (
      <span className="block truncate tabular-nums">
        {formatTrackingNumber(cell.sent.trackingNumber)}
      </span>
    )
  }
  return (
    <InvoiceInput
      label={`${item?.productName ?? row.orderNumber} 송장번호`}
      placeholder="숫자만 10~14자리"
      value={cell.segment?.trackingNumber ?? ""}
      error={cell.isHead ? cell.segment?.error : null}
      disabled={!cell.isHead}
      onChange={trackingNumber =>
        ctx.onInvoiceChange(row, cell.itemNo, { trackingNumber })
      }
      onBlur={() => ctx.onInvoiceBlur(row)}
    />
  )
}

function RegisterCell({ row, ctx, item }: InvoiceCellProps) {
  const cell = invoiceCellOf(row, ctx, item)
  if (!cell) return null
  if (cell.sent) {
    return (
      <StatusBadge variant="info">
        {cell.sent.status === "DELIVERED" ? cell.sent.statusLabel : "배송중"}
      </StatusBadge>
    )
  }
  const canRegister =
    cell.isHead &&
    cell.segment !== undefined &&
    isInvoiceFilled(cell.segment) &&
    !cell.segment.error
  return (
    <ActBtn
      primary={canRegister}
      disabled={!canRegister || ctx.registeringIds.has(row.deliveryGroupId)}
      onClick={event => {
        event.stopPropagation()
        ctx.onRegisterRow(row, cell.itemNo)
      }}
    >
      송장 등록
    </ActBtn>
  )
}

/**
 * 배송중 한 줄의 송장 — 상품마다 다른 송장이면 그 상품의 송장(10c A2d). 윗줄과 같은 송장이면 null.
 */
function shipmentLineOf(
  row: OrderListItem,
  ctx: OrderTableContext,
  item?: OrderItem
): OrderShipment | null {
  const shipments = ctx.splitShipmentsOf(row)
  const items = orderedItemsOf(row)
  const index = item ? items.indexOf(item) : 0
  const lineAt = (at: number) => {
    const target = items[at]
    return (
      target &&
      shipments.find(line =>
        line.items.some(
          shipped => shipped.orderProductId === target.orderProductId
        )
      )
    )
  }
  const line = lineAt(index) ?? null
  return index > 0 && line === (lineAt(index - 1) ?? null) ? null : line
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
    render: row => productName(row, orderedItemsOf(row)[0]),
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
    render: row => quantityText(row, orderedItemsOf(row)[0]),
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

  // 반송 중 탭은 전부 반송 건이라 날짜가 곧 반송 시작이다(10c A2j)
  const lastTracking: OrderColumn = {
    key: "lastTracking",
    header: tab === "RETURNING" ? "반송 시작" : "최종 갱신",
    width: 132,
    center: true,
    render: () => null,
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
          renderItem: (row, item) =>
            item.cancelled ? (
              <span className="text-[11px] text-sz-n-400">취소</span>
            ) : (
              <SameInvoiceCell row={row} ctx={ctx} item={item} />
            ),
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
          render: row => <TrackingInput row={row} ctx={ctx} />,
          renderItem: (row, item) => (
            <TrackingInput row={row} ctx={ctx} item={item} />
          ),
        },
        {
          key: "manage",
          header: "관리",
          width: 96,
          center: true,
          render: row => <RegisterCell row={row} ctx={ctx} />,
          renderItem: (row, item) => (
            <RegisterCell row={row} ctx={ctx} item={item} />
          ),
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
        {
          ...carrierText(124),
          render: row => (
            <span className="block truncate">
              {shipmentLineOf(row, ctx)?.carrierLabel ??
                row.carrierLabel ??
                "—"}
            </span>
          ),
          renderItem: (row, item) => (
            <span className="block truncate">
              {shipmentLineOf(row, ctx, item)?.carrierLabel}
            </span>
          ),
        },
        {
          key: "tracking",
          header: "송장번호",
          width: 150,
          render: row => (
            <TrackingCell row={row} ctx={ctx} line={shipmentLineOf(row, ctx)} />
          ),
          renderItem: (row, item) => {
            const line = shipmentLineOf(row, ctx, item)
            return line && <TrackingCell row={row} ctx={ctx} line={line} />
          },
        },
        {
          ...lastTracking,
          render: row => (
            <LastTrackingCell
              row={row}
              ctx={ctx}
              line={shipmentLineOf(row, ctx)}
            />
          ),
          renderItem: (row, item) => {
            const line = shipmentLineOf(row, ctx, item)
            return line && <LastTrackingCell row={row} ctx={ctx} line={line} />
          },
        },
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
              const unchanged = !edit.value || edit.value === edit.current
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
          center: true,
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
          // 취소 환불은 모두 PG가 자동으로 처리한다(서버 SellerOrderControllerDocs E5 · E6)
          render: () => <span className="text-sz-n-600">전액 · PG 자동</span>,
        },
        {
          key: "cancelType",
          header: "취소 사유",
          width: 168,
          render: row => {
            const [reason, ...rest] = (
              cancelTypeLabelOf(row.cancelTypeLabel) ?? "—"
            ).split(" · ")
            return (
              <span
                className="block truncate"
                title={rest.join(" · ") || undefined}
              >
                {reason}
              </span>
            )
          },
        },
      ]

    case "ALL":
    default:
      return [
        orderNumber(),
        { ...groupBuy, width: 114 },
        recipient(),
        product,
        quantity,
        shipDue(134),
        orderedAt,
        {
          key: "status",
          header: "상태",
          width: 134,
          center: true,
          render: row => <StatusCell row={row} />,
        },
        {
          key: "manage",
          header: "관리",
          width: 76,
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

const SHIPMENT_ALERT_BADGE: Partial<
  Record<
    OrderShipment["status"],
    { variant: "warning" | "danger"; label: string }
  >
> = {
  PICKUP_UNCONFIRMED: { variant: "warning", label: "택배 수거 확인 필요" },
  STALLED: { variant: "danger", label: "배송 조회 멈춤" },
  RETURNING: { variant: "danger", label: "반송 중" },
}

/** 배송중 「최종 갱신」 — 위치보다 갱신이 멈춘 것이 문제 신호다(rev.6). 배지가 곧 이상 표시다 */
function LastTrackingCell(props: {
  row: OrderListItem
  ctx: OrderTableContext
  line: OrderShipment | null
}) {
  const { row, ctx, line } = props
  const value = formatDateTime(row.lastTrackingAt)

  if (line) {
    if (line.status === "DELIVERED") {
      return (
        <span title={formatDateTime(line.deliveredAt)}>
          <StatusBadge variant="success">배송완료</StatusBadge>
        </span>
      )
    }
    const badge = SHIPMENT_ALERT_BADGE[line.status]
    if (badge) {
      return <StatusBadge variant={badge.variant}>{badge.label}</StatusBadge>
    }
    // 송장별 갱신 시각은 서버에 없다 — 움직이는 송장이 하나뿐일 때만 주문의 시각이 그 송장의 것이다
    const moving = ctx
      .splitShipmentsOf(row)
      .filter(item => item.status === "IN_TRANSIT")
    if (line.status !== "IN_TRANSIT" || moving.length > 1) {
      return <span className="text-sz-n-500">{line.statusLabel}</span>
    }
  } else if (ctx.tab === "SHIPPING" && row.status === "RETURNING") {
    // 「배송 이상만 보기」에 함께 나오는 반송 건(10c A2k)
    return (
      <span title={`최종 갱신 ${value}`}>
        <StatusBadge variant="danger">반송 중</StatusBadge>
      </span>
    )
  } else if (row.overlays.trackingAlert) {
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
function TrackingCell(props: {
  row: OrderListItem
  ctx: OrderTableContext
  line: OrderShipment | null
}) {
  const { row, ctx, line } = props
  const edit = ctx.shipEditOf(row)
  if (
    row.status === "SHIPPING" &&
    row.overlays.trackingAlert === "PICKUP_UNCONFIRMED" &&
    (!line || line.trackingNumber === edit.current)
  ) {
    return (
      <InvoiceInput
        label={`${row.orderNumber} 송장번호 수정`}
        value={edit.value}
        error={edit.error}
        className="h-7"
        onChange={value => ctx.onShipEditChange(row, value)}
      />
    )
  }
  return (
    <span className="block truncate tabular-nums">
      {formatTrackingNumber(line?.trackingNumber ?? row.trackingNumber)}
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
      <span title="구매확정 후 클레임 접수 · 종료 후 정산 재계산">
        <StatusBadge variant="neutral">클레임</StatusBadge>
      </span>
    )
  }
  if (row.settlementLabel === "정산 완료") {
    return <StatusBadge variant="success">정산 완료</StatusBadge>
  }
  // 정산 모듈이 생기기 전까지 서버는 null을 준다 — 구매확정 건은 규칙상 정산 대상이다
  return (
    <span title="공구 종료 후 일괄">{row.settlementLabel ?? "정산 대상"}</span>
  )
}

/** 전체 탭 상태 열 — 한 줄에 배지 하나. 배송 이상 · 클레임이 있으면 그 배지가 대신하고 원래 상태는 호버로 본다(10e A3) */
function StatusCell(props: { row: OrderListItem }) {
  const { row } = props
  if (row.overlays.cancelRequested) {
    return <StatusBadge variant="warning">취소 요청</StatusBadge>
  }
  if (row.overlays.trackingAlert) {
    return (
      <span title={statusLabelOf(row)}>
        <StatusBadge
          variant={
            row.overlays.trackingAlert === "STALLED" ? "danger" : "warning"
          }
        >
          {trackingAlertLabelOf(row.overlays)}
        </StatusBadge>
      </span>
    )
  }
  if (row.status === "CONFIRMED" && row.overlays.openClaimCount > 0) {
    return (
      <span
        title={`구매확정 ${formatDateTime(row.confirmedAt)} 이후 접수 · 종료 후 정산 재계산`}
      >
        <StatusBadge variant="neutral">클레임</StatusBadge>
      </span>
    )
  }
  return <OrderBadge tone={row.statusTone}>{statusLabelOf(row)}</OrderBadge>
}

/** 너비 없는(남는 폭을 받는) 열이 좁은 창에서도 지키는 최소 폭 */
const FLEX_COL_MIN_WIDTH = 120

/**
 * 주문 목록 표. 공용 Table은 상품마다 한 줄·셀 입력을 담지 못해(머리글과 본문이 다른 table) 시안
 * `table{table-layout:fixed}`를 그대로 옮긴 단일 표로 그린다.
 */
export default function OrderTable(props: {
  ctx: OrderTableContext
  rows: Array<OrderListItem>
  isLoading?: boolean
}) {
  const { ctx, rows, isLoading = false } = props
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
          const isFilled =
            ctx.tab === "PREPARING" &&
            !locked &&
            ctx.invoiceOf(row).segments.some(isInvoiceFilled)
          const selected = ctx.selectedIds.has(row.deliveryGroupId)
          const restItems = orderedItemsOf(row).slice(1)
          return (
            // 한 주문의 상품 줄은 한 묶음으로 움직인다(호버 · 선택 배경 · 구분선)
            <tbody
              key={row.deliveryGroupId}
              onClick={() => ctx.onOpenDetail(row)}
              className={cn(
                "group cursor-pointer hover:bg-sz-accent-50",
                (isFilled || selected) && "bg-sz-accent-50"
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
        <div className="py-12 text-center text-[12px] text-sz-n-500">
          불러오는 중…
        </div>
      )}
    </div>
  )
}
