import { ORDER_QUERY_KEYS } from "@/features/orders/constants/params"
import {
  orderService,
  ShipmentChangedError,
} from "@/features/orders/services/orderService"
import type {
  BatchActionResponse,
  DeliveryCarrier,
  DirectCancelBody,
  OrderDetailResponse,
  PurchaseOrderBody,
  ShipmentRegisterResult,
  ShipmentRow,
} from "@/features/orders/types"
import { useMutation, useQueryClient } from "@tanstack/react-query"

/**
 * 주문 쓰기 — 낙관적 업데이트를 쓰지 않는다. 처리 후 목록·요약(탭 카운트·요약 바·GNB 배지)을
 * 다시 읽어 한 화면의 숫자가 함께 바뀌게 한다(§34-2 동시 갱신).
 */
function useInvalidateOrders() {
  const queryClient = useQueryClient()

  return () => {
    queryClient.invalidateQueries({ queryKey: [ORDER_QUERY_KEYS.LIST] })
    queryClient.invalidateQueries({ queryKey: [ORDER_QUERY_KEYS.SUMMARY] })
    queryClient.invalidateQueries({ queryKey: [ORDER_QUERY_KEYS.DETAIL] })
  }
}

/** 상세를 돌려주는 API — 그 값으로 상세 캐시를 바꾸고 목록·요약만 다시 읽는다 */
function useApplyDetail() {
  const queryClient = useQueryClient()

  return (detail: OrderDetailResponse) => {
    queryClient.setQueryData(
      [ORDER_QUERY_KEYS.DETAIL, detail.deliveryGroupId],
      detail
    )
    queryClient.invalidateQueries({ queryKey: [ORDER_QUERY_KEYS.LIST] })
    queryClient.invalidateQueries({ queryKey: [ORDER_QUERY_KEYS.SUMMARY] })
  }
}

export function usePrepareStart() {
  const invalidate = useInvalidateOrders()

  return useMutation({
    mutationFn: (deliveryGroupIds: Array<number>) =>
      orderService.prepareStart(deliveryGroupIds),
    onSuccess: invalidate,
  })
}

export function useDownloadPurchaseOrder() {
  const queryClient = useQueryClient()
  const invalidate = useInvalidateOrders()

  return useMutation({
    mutationFn: (body: PurchaseOrderBody) =>
      orderService.downloadPurchaseOrder(body),
    onSuccess: (_file, body) => {
      invalidate()
      if (body.saveAsDefault) {
        queryClient.invalidateQueries({
          queryKey: [ORDER_QUERY_KEYS.PURCHASE_ORDER_TEMPLATE],
        })
      }
    },
  })
}

/** 등록 뒤 상세를 다시 읽는 주문 수 상한 — 엑셀은 최대 1,000행이라 모두 읽지 않는다 */
const SPLIT_CHECK_MAX = 30

/**
 * 상품마다 송장을 나눈 주문의 결과 — 나눈 주문만 상세를 다시 읽어 남은 상품이 있는지 확인한다.
 * 어느 송장이 빠졌는지는 서버가 돌려준 항목 번호로 알고, 옛 서버는 주문과 사유만 줘(요청 순서 그대로) 상세로 짚는다.
 */
async function resultOf(
  rows: Array<ShipmentRow>,
  result: BatchActionResponse
): Promise<ShipmentRegisterResult> {
  const splitIds = new Set(
    rows.filter(row => row.itemNos).map(row => row.deliveryGroupId)
  )
  const isChecked = splitIds.size <= SPLIT_CHECK_MAX
  const skippedIds = new Set(result.skipped.map(item => item.deliveryGroupId))
  const details = new Map(
    await Promise.all(
      [...splitIds]
        .filter(id => isChecked || skippedIds.has(id))
        .map(
          async id =>
            [
              id,
              await orderService.getDetail(id, true).catch(() => null),
            ] as const
        )
    )
  )

  const failures = [...skippedIds].flatMap(id => {
    const messages = result.skipped
      .filter(item => item.deliveryGroupId === id)
      .map(item => item.message)
    const requested = rows.filter(row => row.deliveryGroupId === id)
    const exact = requested.flatMap(row => {
      const skip = result.skipped.find(
        item =>
          item.deliveryGroupId === id &&
          item.itemNos?.join() === (row.itemNos ?? []).join()
      )
      return skip ? [{ row, message: skip.message }] : []
    })
    if (exact.length > 0) return exact
    const shipped = details
      .get(id)
      ?.shipments.flatMap(line => line.items.map(item => item.itemNo))
    const failed =
      messages.length >= requested.length
        ? requested
        : shipped
          ? requested.filter(row =>
              row.itemNos?.some(itemNo => !shipped.includes(itemNo))
            )
          : requested.slice(-messages.length)
    return failed.map((row, index) => ({
      row,
      message: messages[Math.min(index, messages.length - 1)],
    }))
  })

  return {
    ...result,
    failures,
    partialIds: !isChecked
      ? null
      : [...details]
          .filter(
            ([id, detail]) =>
              detail?.status === "PREPARING" &&
              rows.some(
                row =>
                  row.deliveryGroupId === id &&
                  !failures.some(failure => failure.row === row)
              )
          )
          .map(([id]) => id),
  }
}

export function useRegisterShipments() {
  const invalidate = useInvalidateOrders()

  return useMutation({
    mutationFn: async (rows: Array<ShipmentRow>) =>
      resultOf(rows, await orderService.registerShipments(rows)),
    onSuccess: invalidate,
  })
}

export function useParseShipments() {
  return useMutation({
    mutationFn: (file: File) => orderService.parseShipments(file),
  })
}

export function useUpdateShipment() {
  const apply = useApplyDetail()

  return useMutation({
    mutationFn: (variables: {
      deliveryGroupId: number
      carrier: DeliveryCarrier
      trackingNumber: string
      shipmentId?: number
      itemNos?: Array<number>
    }) =>
      orderService.updateShipment(variables.deliveryGroupId, {
        carrier: variables.carrier,
        trackingNumber: variables.trackingNumber,
        shipmentId: variables.shipmentId,
        itemNos: variables.itemNos,
      }),
    onSuccess: apply,
  })
}

export function useUnshipItems() {
  const apply = useApplyDetail()

  return useMutation({
    mutationFn: (variables: {
      deliveryGroupId: number
      shipmentId: number
      itemNos: Array<number>
    }) =>
      orderService.unshipItems(
        variables.deliveryGroupId,
        variables.shipmentId,
        variables.itemNos
      ),
    onSuccess: apply,
  })
}

/**
 * 목록 셀에서 송장 수정 — 목록에는 송장이 한 장만 보이므로(대표 송장), 여러 장인 주문이면 상세에서
 * 그 번호의 송장을 찾아 `shipmentId`를 함께 보낸다.
 */
export function useUpdateListShipment() {
  const apply = useApplyDetail()

  return useMutation({
    mutationFn: async (variables: {
      deliveryGroupId: number
      carrier: DeliveryCarrier
      /** 지금 번호 — 고칠 송장을 찾는 값 */
      currentTrackingNumber: string | null
      trackingNumber: string
    }) => {
      const { shipments } = await orderService.getDetail(
        variables.deliveryGroupId
      )
      let shipmentId: number | undefined
      if (shipments.length > 1) {
        shipmentId = shipments.find(
          line =>
            line.carrier === variables.carrier &&
            line.trackingNumber === variables.currentTrackingNumber
        )?.shipmentId
        // 어느 송장인지 모른 채 보내면 다른 송장이 바뀔 수 있다
        if (shipmentId === undefined) {
          throw new ShipmentChangedError()
        }
      }
      return orderService.updateShipment(variables.deliveryGroupId, {
        carrier: variables.carrier,
        trackingNumber: variables.trackingNumber,
        shipmentId,
      })
    },
    onSuccess: apply,
  })
}

export function useRefundStallChoice() {
  const apply = useApplyDetail()

  return useMutation({
    mutationFn: (variables: { deliveryGroupId: number; shipmentId?: number }) =>
      orderService.refundStallChoice(
        variables.deliveryGroupId,
        variables.shipmentId
      ),
    onSuccess: apply,
  })
}

export function useDirectCancel() {
  const invalidate = useInvalidateOrders()

  return useMutation({
    mutationFn: (body: DirectCancelBody) => orderService.directCancel(body),
    onSuccess: invalidate,
  })
}

export function useApproveCancelRequest() {
  const apply = useApplyDetail()

  return useMutation({
    mutationFn: (cancelRequestId: number) =>
      orderService.approveCancelRequest(cancelRequestId),
    onSuccess: apply,
  })
}

export function useRejectCancelRequest() {
  const apply = useApplyDetail()

  return useMutation({
    mutationFn: (variables: { cancelRequestId: number; reason: string }) =>
      orderService.rejectCancelRequest(
        variables.cancelRequestId,
        variables.reason
      ),
    onSuccess: apply,
  })
}
