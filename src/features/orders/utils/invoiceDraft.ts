import type {
  InvoiceDraft,
  InvoiceLine,
  OrderDetailResponse,
  OrderItem,
  OrderListItem,
  OrderShipment,
  ShipmentRow,
} from "@/features/orders/types"

/*
  송장 입력칸(10b A2p · A2q · A2b · C2d) — 상품마다 송장이 다를 수 있다.
  초안은 송장 줄(`InvoiceLine`)의 모음이고, 화면은 바로 윗줄과 같은 송장이면 한 묶음으로 보인다.
*/

export const EMPTY_INVOICE: InvoiceLine = {
  itemNos: null,
  carrier: "",
  trackingNumber: "",
  serverError: null,
}

/** 화면 순서의 상품 한 줄 — 먼저 보낸 상품은 `sent`에 그 송장이 있다 */
export interface InvoiceSlot {
  itemNo: number
  sent: OrderShipment | null
}

/** 같은 송장으로 나갈 상품 묶음 — 첫 줄에만 입력하고 나머지는 「위와 같은 송장」이다 */
export interface InvoiceSegment extends InvoiceLine {
  itemNos: Array<number>
  /** 바로 윗줄에 합칠 수 있다 — 첫 줄이거나 윗줄이 먼저 나간 상품이면 아니다 */
  canJoin: boolean
}

export const isInvoiceFilled = (line: InvoiceLine) =>
  Boolean(line.carrier && line.trackingNumber)

export const hasInvoiceValue = (line: InvoiceLine) =>
  Boolean(line.carrier || line.trackingNumber)

/**
 * 줄 순서 — 상품마다 한 줄(10a~10e · 1229 AK-33). 첫 줄에 버튼 · 입력 칸이 있어
 * 취소된 상품은 뒤로, 취소 요청 탭에서는 요청한 상품을 앞으로 보낸다.
 */
export function orderedItemsOf(
  row: Pick<OrderListItem, "items">
): Array<OrderItem> {
  const rank = (item: OrderItem) =>
    item.cancelled ? 2 : item.cancelRequested ? 0 : 1
  return [...row.items].sort((a, b) => rank(a) - rank(b))
}

/** 상품주문번호(하위주문번호-N)의 N — 서버가 항목을 내려준 순서다 */
export const itemNoOf = (row: Pick<OrderListItem, "items">, item: OrderItem) =>
  row.items.indexOf(item) + 1

export function slotsOf(
  row: Pick<OrderListItem, "items">,
  shipments: Array<OrderShipment>
): Array<InvoiceSlot> {
  return orderedItemsOf(row)
    .filter(item => !item.cancelled)
    .map(item => {
      const itemNo = itemNoOf(row, item)
      return {
        itemNo,
        sent:
          shipments.find(line =>
            line.items.some(shipped => shipped.itemNo === itemNo)
          ) ?? null,
      }
    })
}

/** 상세에서 아직 보내지 않은 상품 */
export function unsentItemsOf(
  detail: Pick<OrderDetailResponse, "items" | "shipments">
) {
  return slotsOf(detail, detail.shipments)
    .filter(slot => !slot.sent)
    .map(slot => detail.items[slot.itemNo - 1])
}

/** 남은 상품 취소 — 보낸 상품과 배송비는 그대로 두고 남은 상품 금액만 환불한다(서버 `cancelUnshipped`) */
export function unsentCancelSummary(
  detail: Pick<OrderDetailResponse, "items" | "shipments">
) {
  const items = unsentItemsOf(detail)
  return {
    productSummary:
      (items[0]?.productName ?? "—") +
      (items.length > 1 ? ` 외 ${items.length - 1}건` : ""),
    totalQuantity: items.reduce((sum, item) => sum + item.quantity, 0),
    refundAmount: items.reduce((sum, item) => sum + item.amount, 0),
    isRest: true,
  }
}

export function segmentsOf(
  slots: Array<InvoiceSlot>,
  lines: Array<InvoiceLine> = []
): Array<InvoiceSegment> {
  const segments: Array<InvoiceSegment> = []
  // null = 바로 위에 아직 보내지 않은 줄이 없다
  let above: InvoiceLine | undefined | null = null
  slots.forEach(({ itemNo, sent }) => {
    if (sent) {
      above = null
      return
    }
    const line =
      lines.find(item => item.itemNos?.includes(itemNo)) ??
      lines.find(item => item.itemNos === null)
    if (above !== null && above === line) {
      segments[segments.length - 1].itemNos.push(itemNo)
    } else {
      segments.push({
        ...(line ?? EMPTY_INVOICE),
        itemNos: [itemNo],
        canJoin: above !== null,
      })
    }
    above = line
  })
  return segments
}

/** 나누지 않았으면 항목 번호 없이 둔다 — 서버가 보내지 않은 상품 전부로 읽는다 */
export function toLines(segments: Array<InvoiceSegment>): Array<InvoiceLine> {
  return segments.map(({ itemNos, carrier, trackingNumber, serverError }) => ({
    itemNos: segments.length === 1 ? null : itemNos,
    carrier,
    trackingNumber,
    serverError,
  }))
}

export function patchInvoice(
  segments: Array<InvoiceSegment>,
  itemNo: number,
  patch: Partial<Pick<InvoiceLine, "carrier" | "trackingNumber">>
) {
  return toLines(
    segments.map(segment =>
      segment.itemNos.includes(itemNo)
        ? { ...segment, ...patch, serverError: null }
        : segment
    )
  )
}

/** 「위와 같은 송장」 — 풀면 그 줄부터 빈칸, 다시 체크하면 입력한 값을 지우고 윗줄과 같은 송장이 된다 */
export function toggleSameInvoice(
  segments: Array<InvoiceSegment>,
  itemNo: number,
  same: boolean
) {
  const index = segments.findIndex(item => item.itemNos.includes(itemNo))
  const target = segments[index]
  const next = [...segments]
  if (same) {
    const above = segments[index - 1]
    next.splice(index - 1, 2, {
      ...above,
      itemNos: [...above.itemNos, ...target.itemNos],
    })
  } else {
    const at = target.itemNos.indexOf(itemNo)
    next.splice(
      index,
      1,
      { ...target, itemNos: target.itemNos.slice(0, at) },
      {
        ...EMPTY_INVOICE,
        itemNos: target.itemNos.slice(at),
        canJoin: true,
      }
    )
  }
  return toLines(next)
}

/** 채운 송장만 보낸다 — 비어 있는 상품은 상품준비중에 남는다 */
export function toShipmentRows(
  deliveryGroupId: number,
  lines: Array<InvoiceLine>
): Array<ShipmentRow> {
  return lines.filter(isInvoiceFilled).map(line => ({
    deliveryGroupId,
    carrier: line.carrier as ShipmentRow["carrier"],
    trackingNumber: line.trackingNumber,
    ...(line.itemNos && { itemNos: line.itemNos }),
  }))
}

const isSameShipment = (row: ShipmentRow, line: InvoiceLine) =>
  row.carrier === line.carrier &&
  row.trackingNumber === line.trackingNumber &&
  String(row.itemNos ?? "") === String(line.itemNos ?? "")

/** 등록 뒤 — 나간 송장은 지우고, 못 나간 송장에는 사유를 붙인다 */
export function linesAfterRegister(
  lines: Array<InvoiceLine>,
  sent: Array<ShipmentRow>,
  failures: Array<{ row: ShipmentRow; message: string }>
) {
  return lines.flatMap(line => {
    const failure = failures.find(item => isSameShipment(item.row, line))
    if (failure) return [{ ...line, serverError: failure.message }]
    return sent.some(row => isSameShipment(row, line)) ? [] : [line]
  })
}

export const isDraftEmpty = (draft: InvoiceDraft) =>
  draft.lines.length < 2 && !draft.lines.some(hasInvoiceValue)
