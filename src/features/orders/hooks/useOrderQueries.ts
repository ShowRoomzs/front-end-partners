import {
  ORDER_QUERY_KEYS,
  ORDER_SUMMARY_POLL_INTERVAL,
} from "@/features/orders/constants/params"
import { orderService } from "@/features/orders/services/orderService"
import type {
  OrderListItem,
  OrderQueryParams,
  OrderShipment,
} from "@/features/orders/types"
import { keepPreviousData, useQueries, useQuery } from "@tanstack/react-query"

export function useGetOrderList(params: OrderQueryParams) {
  return useQuery({
    queryKey: [ORDER_QUERY_KEYS.LIST, params],
    queryFn: () => orderService.getList(params),
    // 페이지·정렬을 바꿀 때 표가 비었다 다시 차는 깜빡임을 없앤다
    placeholderData: keepPreviousData,
    // 기간 역전·1년 초과 같은 입력 오류는 다시 보내도 같다
    retry: false,
  })
}

/**
 * 요약 바 · 탭 카운트 · GNB 배지. 셸(MainLayout)과 목록이 같은 키를 쓰므로 요청은 한 번만 나간다.
 * 브랜드(SELLER) 전용 API라 크리에이터 계정에서는 호출하지 않는다.
 */
export function useGetOrderSummary(enabled: boolean) {
  return useQuery({
    queryKey: [ORDER_QUERY_KEYS.SUMMARY],
    queryFn: orderService.getSummary,
    enabled,
    refetchInterval: ORDER_SUMMARY_POLL_INTERVAL,
    staleTime: 10_000,
  })
}

export function useGetOrderDetail(deliveryGroupId: number | null) {
  return useQuery({
    queryKey: [ORDER_QUERY_KEYS.DETAIL, deliveryGroupId],
    queryFn: () => orderService.getDetail(deliveryGroupId as number),
    enabled: deliveryGroupId !== null,
    retry: false,
  })
}

/**
 * 상품마다 보낸 송장 — 옛 서버 목록 응답에는 없어, 그때만 상품이 2개 이상인 주문만 상세를 읽는다(10b A2q · 10c A2d).
 * 아직 못 읽은 주문은 결과에 없다. 읽지 못했으면 보낸 상품이 없는 것으로 두고 서버 검사에 맡긴다.
 */
export function useGetSentShipments(
  rows: Array<OrderListItem>
): Map<number, Array<OrderShipment>> {
  const ids = rows
    .filter(
      row =>
        !row.shipments && row.items.filter(item => !item.cancelled).length > 1
    )
    .map(row => row.deliveryGroupId)
  return useQueries({
    queries: ids.map(id => ({
      queryKey: [ORDER_QUERY_KEYS.DETAIL, id],
      queryFn: () => orderService.getDetail(id, true),
      retry: false,
      staleTime: 30_000,
    })),
    combine: results =>
      new Map([
        ...rows.flatMap(row =>
          row.shipments ? [[row.deliveryGroupId, row.shipments] as const] : []
        ),
        ...results.flatMap((result, index) =>
          result.isPending
            ? []
            : [[ids[index], result.data?.shipments ?? []] as const]
        ),
      ]),
  })
}

export function useGetShipmentTemplateCount() {
  return useQuery({
    queryKey: [ORDER_QUERY_KEYS.SHIPMENT_TEMPLATE_COUNT],
    queryFn: orderService.getShipmentTemplateCount,
    // 창을 열 때마다 지금 보낼 상품 수를 적는다
    staleTime: 0,
    gcTime: 0,
  })
}

export function useGetPurchaseOrderTemplate(enabled: boolean) {
  return useQuery({
    queryKey: [ORDER_QUERY_KEYS.PURCHASE_ORDER_TEMPLATE],
    queryFn: orderService.getPurchaseOrderTemplate,
    enabled,
  })
}
