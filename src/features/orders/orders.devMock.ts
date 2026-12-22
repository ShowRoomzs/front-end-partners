import type { OrderDetailResponse } from "@/features/orders/types"

/*
  판매 관리 DEV 목업 — 서버에 아직 없는 값만 채운다(배포본에는 들어가지 않는다:
  orderService가 `import.meta.env.DEV` 분기 안에서 동적으로 불러온다).

  - 취소 요청 중 발송기한 멈춤(요청서 L-1 ~ L-4 · 61 계획 3-1 `shipDuePaused` · `shipDueRemainingMinutes`)
    서버가 값을 주기 시작하면(undefined가 아니면) 손대지 않는다.
*/

/** 10d C11 예시 「남은 20시간 45분」 */
const MOCK_REMAINING_MINUTES = 20 * 60 + 45

export function withOrderDetailDevMock(
  detail: OrderDetailResponse
): OrderDetailResponse {
  const request = detail.cancelRequest
  if (!request || request.shipDuePaused !== undefined) {
    return detail
  }
  return {
    ...detail,
    cancelRequest: {
      ...request,
      shipDuePaused: true,
      shipDueRemainingMinutes: MOCK_REMAINING_MINUTES,
    },
  }
}
