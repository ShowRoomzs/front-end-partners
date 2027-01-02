import type { BaseParams } from "@/common/types/page"

/*
  파트너센터 주문 관리(§34 · 시안 ui-partner-10a~10e). 타입은 백엔드
  `api/seller/order/dto`·`domain/order/type`을 그대로 옮긴다 — 라벨·배지 색은 서버가 정하고
  화면은 받은 값을 그린다(OrderBadgeTone 주석 「FE가 매핑표를 들지 않는다」).
*/

/** 목록 탭 9종 — 작업 큐 3(신규·상품준비중·취소 요청) · 조회 6. 탭이 기본 기간·정렬을 소유한다 */
export type OrderTab =
  | "ALL"
  | "NEW"
  | "PREPARING"
  | "CANCEL_REQUESTED"
  | "SHIPPING"
  | "RETURNING"
  | "DELIVERED"
  | "CONFIRMED"
  | "CANCELLED"

/** 조회 기준 5종 — 결제일 · 발주확인일 · 발송처리일 · 배송완료일 · 구매확정일 */
export type OrderDateBasis =
  | "PAID"
  | "PREPARE_STARTED"
  | "SHIPPED"
  | "DELIVERED"
  | "CONFIRMED"

export type OrderSearchType =
  | "ORDER_NUMBER"
  | "RECIPIENT_NAME"
  | "TRACKING_NUMBER"
  | "PRODUCT_NAME"

/** 정렬 — 기준 시각은 결제일. 발송기한 정렬은 신규·상품준비중 탭의 열 정렬용 */
export type OrderSortType = "OLDEST_FIRST" | "LATEST_FIRST" | "SHIP_DUE_ASC"

/** 이행 상태 — 취소 요청·배송 이상·발송기한 경과는 상태가 아니라 오버레이다 */
export type FulfillmentStatus =
  | "NEW"
  | "PREPARING"
  | "SHIPPING"
  | "RETURNING"
  | "DELIVERED"
  | "CONFIRMED"
  | "CANCELLED"

export type OrderBadgeTone =
  | "NEUTRAL"
  | "INFO"
  | "WARNING"
  | "SUCCESS"
  | "DANGER"

/** 배송 이상 2단 — 집화 확인 필요(경고) · 추적 정지(위험) */
export type TrackingAlert = "PICKUP_UNCONFIRMED" | "STALLED"

/** 택배사 11종 · 사용 빈도순 — 자유 입력·「미지원 택배사」 없음 */
export type DeliveryCarrier =
  | "CJ"
  | "LOTTE"
  | "HANJIN"
  | "EPOST"
  | "KYUNGDONG"
  | "DAESIN"
  | "LOGEN"
  | "HAPDONG"
  | "COUPANG"
  | "WOORI"
  | "CU"
  | "GS25"
  | "ILYANG"

/**
 * 발주서 컬럼(서버 PurchaseOrderColumn 17종 · enum 선언 순서). 화면 문구는 코드로 정하지 않고
 * 템플릿 응답의 `available[].header`를 쓴다 — ADDRESS 머리말이 「주소」→「전체주소」로 바뀐 것처럼
 * 서버가 이름을 바꿀 수 있다.
 */
export type PurchaseOrderColumn =
  | "ORDER_NUMBER"
  | "RECIPIENT"
  | "PHONE"
  | "ZIP_CODE"
  /** 전체주소(주소 + 상세주소 한 칸) */
  | "ADDRESS"
  /** 주소(기본주소만) */
  | "BASE_ADDRESS"
  /** 상세주소 */
  | "DETAIL_ADDRESS"
  | "PRODUCT_NAME"
  | "OPTION"
  | "QUANTITY"
  /** 상품정보 — 같은 하위주문 항목을 「상품명 [옵션] - 수량개」로 이어 쓴 칸 */
  | "PRODUCT_SUMMARY"
  | "DELIVERY_MEMO"
  | "GROUP_BUY_NAME"
  | "ORDERED_AT"
  | "PAID_AMOUNT"
  | "SUB_ORDER_NUMBER"
  /** 상품주문번호 */
  | "PRODUCT_ORDER_NUMBER"

/** 직권 취소 사유(E5) — 기타는 설명 입력이 필수 */
export type SellerCancelReason =
  | "SOLD_OUT"
  | "DEFECT"
  | "UNDELIVERABLE_AREA"
  | "ETC"

// ── 목록 ─────────────────────────────────────────────

export interface OrderOverlays {
  /** 검토 중 취소 요청 있음 — 취소 요청 탭으로 간다 */
  cancelRequested: boolean
  trackingAlert: TrackingAlert | null
  trackingAlertLabel: string | null
  /** 발송기한 경과 — 브랜드 귀책(위험). 신규·상품준비중에서만 판정 */
  shipOverdue: boolean
  /** 진행 중인 반품·교환 건수 — 배송완료 탭에서 D-N이 왜 비었는지 설명한다 */
  openClaimCount: number
}

export interface OrderCancelRequestSummary {
  cancelRequestId: number
  reasonLabel: string
  reasonDetail: string | null
  requestedAt: string
  /** 경과 열 — 요청 후 경과 시간(시간 단위 내림) */
  elapsedHours: number
  /** 응답 기한 — 요청 + 2영업일의 끝. 자동 승인은 없다(10d rev.9 「응답 기한」 열) */
  respondDueAt: string
  /** 「3건 중 1건 요청 · 남은 2건 발송 대기」 */
  summary: string
}

export interface OrderItem {
  orderProductId: number
  productName: string
  /** 단일 상품이면 null */
  optionName: string | null
  quantity: number
  /** 공구가(판매 단가) */
  price: number
  amount: number
  /** 취소 / 반품 / 구매확정 / 그 외는 하위주문 상태 문구 */
  itemStatusLabel: string
  cancelled: boolean
  /** 검토 중 취소 요청의 대상 항목 — C11 경고 톤 */
  cancelRequested: boolean
}

export interface OrderListItem {
  /** 보낸 송장들 — 상세와 같은 모양 · 옛 서버는 없다(undefined) */
  shipments?: Array<OrderShipment>
  /** 하위주문 id — 상세·액션 API의 키 */
  deliveryGroupId: number
  orderNumber: string
  subOrderNumber: string
  groupBuyName: string | null
  /** 소비자명 — 전체 표기(rev.6) */
  recipientName: string
  /** 「상품명 외 N건」 */
  productSummary: string | null
  totalQuantity: number
  status: FulfillmentStatus
  statusLabel: string
  statusTone: OrderBadgeTone
  overlays: OrderOverlays
  orderedAt: string
  shipDueAt: string | null
  /**
   * 발송기한 멈춤 — 취소 요청을 검토하는 동안(서버 5fe54620 · 61 계획 3-1). 멈춘 동안 `shipDueAt`은 멈추기 전 값이고
   * 기한 경과 집계 · 필터에서 빠진다(서버가 판정).
   */
  shipDuePaused: boolean
  /** 멈춘 발송기한의 남은 영업 시간(분 · 주말 · 공휴일 제외) — 「남은 20시간 45분」 · 멈춤이 아니거나 공구 진행 중이면 null */
  shipDueRemainingMinutes: number | null
  carrier: DeliveryCarrier | null
  carrierLabel: string | null
  trackingNumber: string | null
  /** 배송중 열 「최종 갱신」 — 갱신이 멈춘 것이 문제 신호다 */
  lastTrackingAt: string | null
  deliveredAt: string | null
  /** 자동 확인 / 운영자 처리 */
  deliveredSourceLabel: string | null
  /** 구매확정 예정 D-N — 배송완료가 아니거나 보류 클레임이 있으면 null */
  confirmRemainingDays: number | null
  confirmedAt: string | null
  /** 판매가 합 + 배송비 — 구매확정 탭 「결제금액」 */
  paidAmount: number
  /** 정산 — 정산 모듈 전이라 null(0이 아니다) */
  settlementLabel: string | null
  cancelledAt: string | null
  /** 취소 탭 「취소 사유」 — 소비자 취소 · 준비 시작 전 / 취소 요청 승인 · 브랜드 승인 / 브랜드 직권 취소 */
  cancelTypeLabel: string | null
  cancelRequest: OrderCancelRequestSummary | null
  items: Array<OrderItem>
}

export interface OrderSummaryResponse {
  actionBar: {
    prepareStart: number
    invoiceRegister: number
    /** 집화 확인 필요 + 추적 정지 + 반송중 */
    deliveryIssue: number
    /** 반품·교환의 검수 단계 건수 */
    incomingCheck: number
    /** 재발송 대기 건수 */
    reshipExchange: number
  }
  tabCounts: Record<OrderTab, number>
}

/** 시안 프리셋 — 오늘 · 7일 · 1개월 · 3개월 · 직접 입력(rev.6) */
export type PeriodPreset = "TODAY" | "WEEK" | "MONTH" | "QUARTER" | "CUSTOM"

/** 목록 조건 — URL과 동기화된다. 기간은 프리셋으로 들고 다니고 요청 직전에 날짜로 푼다 */
export interface OrderListParams extends BaseParams {
  tab: OrderTab
  dateBasis: OrderDateBasis
  /** 빈 값이면 탭 기본 기간 — 작업 큐 7일 · 조회 탭 1개월 */
  period: PeriodPreset | ""
  /** 직접 입력일 때만 쓴다 — YYYY-MM-DD */
  from: string
  to: string
  searchType: OrderSearchType
  keyword: string
  /** 빈 값이면 탭 기본 정렬(작업 큐 오래된순 · 조회 탭 최신순) */
  sort: OrderSortType | ""
  /** 「배송 이상만 보기」(10c A2k) — 배송중 탭에서만 켠다 */
  deliveryIssue: "" | "true"
}

/** 서버로 보내는 조건 — 프리셋을 날짜로 푼 뒤 */
export interface OrderQueryParams {
  tab: OrderTab
  dateBasis: OrderDateBasis
  from: string
  to: string
  searchType?: OrderSearchType
  keyword?: string
  sort?: OrderSortType
  /** 택배 수거 확인 필요 · 배송 조회 멈춤 · 반송 중만 */
  deliveryIssue?: boolean
  page: number
  size: number
}

// ── 상세 ─────────────────────────────────────────────

export interface OrderRecipient {
  name: string
  phone: string
  zipCode: string
  address: string
  detailAddress: string | null
  deliveryMemo: string | null
}

export interface OrderAmounts {
  /** 상품 합계 — 취소 항목 포함 */
  productTotal: number
  deliveryFee: number
  totalAmount: number
  /** 검토 중 취소 요청분 — 없으면 null */
  cancelRequestedAmount: number | null
  /** 확정된 취소분(항목 합) */
  cancelledAmount: number
}

export interface OrderTimeline {
  shipDueAt: string | null
  /**
   * 발송기한 멈춤 — 취소 요청을 검토하는 동안(서버 5fe54620 · 61 계획 3-1). 멈춘 동안 `shipDueAt`은 멈추기 전 값이고
   * 기한 경과 집계 · 필터에서 빠진다(서버가 판정).
   */
  shipDuePaused: boolean
  /** 멈춘 발송기한의 남은 영업 시간(분 · 주말 · 공휴일 제외) — 「남은 20시간 45분」 · 멈춤이 아니거나 공구 진행 중이면 null */
  shipDueRemainingMinutes: number | null
  prepareStartedAt: string | null
  shippedAt: string | null
  carrier: DeliveryCarrier | null
  carrierLabel: string | null
  trackingNumber: string | null
  lastTrackingAt: string | null
  /** 마지막 스캔 위치 — 택배사 원문(「대전 허브」) · 스캔 기록이 없으면 null */
  lastTrackingLocation?: string | null
  /** 마지막 스캔 문구 — 택배사 원문(「출발」) */
  lastTrackingDescription?: string | null
  returnDetectedAt: string | null
  deliveredAt: string | null
  deliveredSourceLabel: string | null
  /** 구매확정 예정 — 보류 클레임이 있으면 null */
  confirmDueAt: string | null
  confirmedAt: string | null
  cancelledAt: string | null
  cancelTypeLabel: string | null
  cancelReasonLabel: string | null
  cancelReasonDetail: string | null
}

export interface OrderCancelRequestBlock {
  cancelRequestId: number
  /** 요청자 — 주문한 소비자. 실명, 없으면 닉네임 */
  requesterName?: string | null
  /** 요청자 = 수취인 — 「(수취인과 동일)」 */
  requesterIsRecipient?: boolean
  reasonLabel: string
  reasonDetail: string | null
  requestedAt: string
  /** 응답 기한 — 요청 + 2영업일(주말·공휴일 제외)의 끝. 자동 승인 없음 · 지나면 운영팀이 확인 뒤 취소할 수 있다 */
  respondDueAt: string
  statusAtRequestLabel: string
  /** 준비 시작 후 경과(시간) — 준비 시작 전 요청이면 null */
  hoursSincePrepareStart: number | null
  items: Array<{
    orderProductId: number
    productName: string
    optionName: string | null
    quantity: number
    refundAmount: number
  }>
  /** 요청 항목 환불 예정 합계 — 배송비 제외 */
  totalRefundAmount: number
  /** 남은(미요청·미취소) 항목 수 */
  remainingItemCount: number
  /** 승인하면 뺄 최초 배송비 — 일부 취소로 남는 상품이 무료배송 기준보다 적어질 때만. 승인할 때 서버가 다시 계산한다 */
  deductedShippingFee: number
  /** 환불 예정 = 요청 항목 합계 − 뺄 배송비(전부 취소면 + 결제한 배송비) */
  expectedRefundAmount: number
}

/** 버튼 노출 규칙의 정본 — 서버가 소유한다 */
export interface OrderActions {
  canPrepareStart: boolean
  canRegisterInvoice: boolean
  canUpdateInvoice: boolean
  canCancelDirectly: boolean
  canDecideCancelRequest: boolean
}

export interface OrderHistoryItem {
  eventType: string
  label: string
  /** SYSTEM · SELLER · ADMIN · CONSUMER · TRACKER */
  actorType: string
  actorLabel: string
  detail: string | null
  occurredAt: string
}

export interface OrderDetailResponse {
  deliveryGroupId: number
  orderNumber: string
  subOrderNumber: string
  orderedAt: string
  groupBuyId: number | null
  groupBuyName: string | null
  paymentMethod: string | null
  status: FulfillmentStatus
  statusLabel: string
  statusTone: OrderBadgeTone
  overlays: OrderOverlays
  recipient: OrderRecipient
  items: Array<OrderItem>
  amounts: OrderAmounts
  timeline: OrderTimeline
  cancelRequest: OrderCancelRequestBlock | null
  actions: OrderActions
  history: Array<OrderHistoryItem>
  /**
   * 추적 정지 · 소비자 선택(10c C7b · 1021 기-15 【잠정】) — 추적 정지가 아니고 선택도 없으면 null.
   * 값이 없으면(undefined) 「선택 전」 안내만 그린다.
   */
  stallChoice?: OrderStallChoice | null
  /** 이 하위주문에 접수된 반품 · 교환(끝난 것 포함) — 옛 서버는 없다(undefined) */
  claims?: Array<{ claimId: number }>
  /** 전체 항목 수 — 취소된 항목은 뺀다 */
  itemCount: number
  /** 송장을 등록한 항목 수 */
  shippedItemCount: number
  /** 송장 목록(등록 순) — 상품마다 다른 송장으로 보낸 주문은 2장 이상이다 */
  shipments: Array<OrderShipment>
}

/** 송장 한 장(서버 `OrderShipmentService.ShipmentLine`) */
export interface OrderShipment {
  shipmentId: number
  carrier: DeliveryCarrier
  carrierLabel: string
  trackingNumber: string
  /** CLOSED = 이 송장의 상품이 모두 취소 · 환불됐다 */
  status:
    | "REGISTERED"
    | "IN_TRANSIT"
    | "PICKUP_UNCONFIRMED"
    | "STALLED"
    | "RETURNING"
    | "DELIVERED"
    | "CLOSED"
  statusLabel: string
  lastLocation: string | null
  shippedAt: string | null
  deliveredAt: string | null
  items: Array<{
    /** 상품주문번호(하위주문번호-N)의 N */
    itemNo: number
    orderProductId: number
    productOrderNumber: string | null
    productName: string
    optionName: string | null
    quantity: number
  }>
  /** 이 송장의 소비자 선택 — 송장이 여러 장이면 송장마다 고른다 */
  stall: Omit<OrderStallChoice, "canRefund"> | null
}

/** WAITING 선택 개방 전 · OPEN 소비자 선택 대기 · CHOSEN 소비자가 골랐다 */
export type OrderStallChoiceState = "WAITING" | "OPEN" | "CHOSEN"

export interface OrderStallChoice {
  state: OrderStallChoiceState
  /** 선택 개방 시각(이벤트 시각 — UTC 벽시계) */
  opensAt: string | null
  /** 개방까지 남은 일수 — 「N일 뒤 열림」 */
  daysUntilOpen: number | null
  daysStalled: number | null
  /** RESHIP = 새 송장 등록([송장 수정])으로 처리 · REFUND = [소비자 환불 처리] */
  choice: "RESHIP" | "REFUND" | null
  choiceLabel: string | null
  chosenAt: string | null
  /** 소비자가 환불을 골랐고 아직 배송중 */
  canRefund: boolean
}

// ── 액션 ─────────────────────────────────────────────

/** 다건 액션의 부분 성공 응답 — 제외 행은 사유와 함께 돌아온다 */
export interface BatchActionResponse {
  succeeded: number
  skipped: Array<{
    deliveryGroupId: number
    /** ORDER_STATE_CHANGED · CANCEL_REQUEST_PENDING_EXISTS · INVOICE_DUPLICATE · INVOICE_FORMAT_INVALID · ORDER_GROUP_NOT_FOUND */
    code: string
    message: string
    /** 요청에 넣은 그 줄의 항목 번호(없이 보냈으면 []) — 송장 등록만 · 옛 서버는 없다 */
    itemNos?: Array<number> | null
  }>
}

export interface ShipmentRow {
  deliveryGroupId: number
  carrier: DeliveryCarrier
  trackingNumber: string
  /** 보낼 항목 번호 — 비우면 아직 보내지 않은 항목 전부가 이 송장으로 나간다 */
  itemNos?: Array<number>
}

/** 송장 등록 결과 — 여러 송장으로 나눈 주문도 어느 송장이 왜 빠졌는지 짚는다 */
export interface ShipmentRegisterResult extends BatchActionResponse {
  failures: Array<{ row: ShipmentRow; message: string }>
  /** 상품 일부만 보내 상품준비중에 남은 주문 — 나눈 주문이 많아 확인하지 않았으면 null */
  partialIds: Array<number> | null
}

/** 상품준비중 탭 셀 입력 — 저장되지 않은 클라이언트 임시값(확정은 [N건 송장 등록]) */
export interface InvoiceDraft {
  orderNumber: string
  /** 포커스 아웃 뒤에만 화면 내 중복을 알린다 — 다 치기 전에 빨간불을 켜지 않는다(검사 ②) */
  touched: boolean
  /** 이 주문으로 나갈 송장들 — 나누지 않았으면 하나다 */
  lines: Array<InvoiceLine>
}

export interface InvoiceLine {
  /** 항목 번호(상품주문번호의 N) — null은 아직 보내지 않은 상품 전부 */
  itemNos: Array<number> | null
  carrier: DeliveryCarrier | ""
  trackingNumber: string
  /** 확정 시 서버가 제외한 사유 — 값을 고치면 지운다(검사 ③) */
  serverError: string | null
}

export interface PurchaseOrderTemplate {
  /** 저장된(없으면 기본 8종) 구성 — 순서가 곧 열 순서 */
  columns: Array<PurchaseOrderColumn>
  /** 선택 가능한 전체 컬럼 17종(enum 선언 순서) — header가 엑셀 머리말이자 화면 이름이다 */
  available: Array<{
    code: PurchaseOrderColumn
    header: string
    basic: boolean
  }>
}

export interface PurchaseOrderBody {
  /** 비어 있으면 아래 필터(현재 탭 전체)로 대상을 정한다 */
  deliveryGroupIds?: Array<number>
  columns: Array<PurchaseOrderColumn>
  saveAsDefault?: boolean
  tab?: OrderTab
  dateBasis?: OrderDateBasis
  from?: string
  to?: string
  searchType?: OrderSearchType
  keyword?: string
}

export interface ShipmentParseResponse {
  totalRows: number
  /** 「N건 목록에 채우기」의 N */
  validRows: number
  /** 택배사와 송장번호가 모두 빈 줄 — 오류가 아니라 건너뛴 상품이다 */
  skippedBlankRows: number
  rows: Array<{
    rowNumber: number
    orderNumber: string
    subOrderNumber: string | null
    deliveryGroupId: number | null
    /** 칸이 비었으면 null — 목록 셀에서 고른 뒤 확정한다 */
    carrier: DeliveryCarrier | null
    trackingNumber: string
    valid: boolean
    errorCode: string | null
    message: string | null
    /** 상품주문번호로 적은 줄만 — 등록할 때 그대로 돌려보낸다. 주문번호로 적은 줄은 null(보내지 않은 항목 전부) */
    itemNos: Array<number> | null
    /** 상품주문번호 — 상품주문번호로 적은 줄만 */
    productOrderNumber: string | null
  }>
}

export interface DirectCancelBody {
  deliveryGroupIds: Array<number>
  reasonCode: SellerCancelReason
  consumerMessage: string
}
