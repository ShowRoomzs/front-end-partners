/*
  파트너센터 홈 — 백엔드 main `api/seller/home/dto/SellerHomeDto.java`(1017 설계서 4절)와
  알림함 `api/common/notification/dto/NotificationItem.java` · `NotificationSummary.java`를 그대로 옮겼다.

  시각: `LocalDateTime`은 모두 UTC 순간 + "Z"(58 시간대 규약) — `dayjs(v)` · `parseServerDateTime` 둘 다 로컬로 바꾼다.
  날짜(`LocalDate` — 달력 날짜 · 지급 예정일)는 KST 날짜 그대로다.
*/
import type { ContractStatus } from "@/features/contracts/types"
import type { GroupBuyStatus } from "@/features/groupBuy/types"
import type {
  MemberAccountStatusResponse,
  SanctionHoldView,
} from "@/features/suspension/types"

// ─────────────────────────────────────────── GET /v1/seller/home

/** 첫 공구 가이드 5단계(X-1) — 서버 `SellerHomeDto.Guide.steps`도 이 다섯 개뿐이다(`ORDERS` 없음) */
export type GuideStepKey =
  | "BRAND_INFO"
  | "PRODUCT"
  | "CONNECTION"
  | "CONTRACT"
  | "OPEN"

export interface HomeGuideStep {
  key: GuideStepKey | (string & {})
  done: boolean
}

/**
 * 지금 단계의 안쪽 상태(X-2 · 서버 `SellerHomeDto.GuideCurrent`) — 단계에 맞는 한 칸만 온다.
 * CONNECTION · CONTRACT · OPEN이 아니면 `current` 자체가 null이다.
 */
export interface HomeGuideCurrent {
  connection: {
    /** 보낸 요청 중 회신 대기 수 — 0이면 「연결 요청」 할 일 */
    pendingRequestCount: number
  } | null
  contract: {
    /** 계약이 없으면 null(작성 전) */
    contractId: number | null
    /** 가장 앞선 계약 — 공구 생성 대기 · 서명 진행중 · 검토 대기 · 검토 반려 · 작성중. 계약이 없으면 null */
    status:
      | "DRAFT"
      | "REVIEW_PENDING"
      | "REVIEW_REJECTED"
      | "SIGNING"
      | "CONCLUSION_PENDING"
      | (string & {})
      | null
    /** [서명 진행중]만 — 그 밖은 null */
    brandSigned: boolean | null
    /** [서명 진행중] 서명 기한(UTC 순간 + "Z") */
    signatureDeadlineAt: string | null
  } | null
  open: {
    /** 오픈을 기다리는 공구가 없으면 null */
    groupBuyId: number | null
    /** 오픈 예정 일시(UTC 순간 + "Z") */
    startAt: string | null
    postStatus: HomePostStatus | (string & {}) | null
    postStatusLabel: string | null
  } | null
}

/** 첫 공구 가이드(H3 ~ H3g) — 단계 판정은 서버, 단계 문구는 FE */
export interface HomeGuide {
  /** 숨기지 않음 ∧ 오픈된 공구가 아직 없음 */
  visible: boolean
  hidden: boolean
  /** 완료 단계 수(0 ~ 5) */
  completed: number
  /** 첫 미완 단계 — 모두 끝났으면 null */
  currentStep: GuideStepKey | (string & {}) | null
  steps: Array<HomeGuideStep>
  connectedCreatorCount: number
  connectedCreatorName: string | null
  shippingLeadDays: number | null
  /** X-2 지금 단계의 안쪽 상태 */
  current: HomeGuideCurrent | null
}

export interface HomeSalesTasks {
  prepareStart: number
  invoiceRegister: number
  /** 발송 기한 경과(경고) — 이미 다른 칸에 든 건이라 합계에 더하지 않는다 */
  shipOverdue: number
  cancelRequests: number
  deliveryIssue: number
}

export interface HomeClaimTasks {
  collectWait: number
  inspection: number
  /** 검수 기한 경과(경고) */
  inspectOverdue: number
  reship: number
}

export interface HomePendingTasks {
  sales: HomeSalesTasks
  claims: HomeClaimTasks
  inquiry: { unansweredProductInquiries: number }
  contract: { mySignatureNeeded: number; reviewRejected: number }
  settlement: { adjustmentMyTurn: number }
  /** 0이면 H2 「처리할 일 없음」 */
  total: number
}

export interface HomeContractRow {
  contractId: number
  groupBuyName: string
  creatorId: number
  creatorName: string
  status: ContractStatus | "TERMINATED" | (string & {})
  statusLabel: string
  groupBuyStartAt: string | null
  /** 체결 보류 · 검토 보류 — 정지가 아니면 null */
  hold: SanctionHoldView | null
}

/** 서버는 HIDDEN → EXPOSURE_SUSPENDED로 바뀌었다 — 옛 값도 받는다 */
export type HomePostStatus =
  | "NOT_WRITTEN"
  | "WRITING"
  | "PENDING_APPROVAL"
  | "REJECTED"
  | "SCHEDULED"
  | "EXPOSED"
  | "EXPOSURE_SUSPENDED"
  | "HIDDEN"
  | "CLOSED"

export interface HomeUpcomingRow {
  groupBuyId: number
  name: string
  creatorId: number
  creatorName: string
  startAt: string
  status: GroupBuyStatus | (string & {})
  statusLabel: string
  postStatus: HomePostStatus | (string & {})
  postStatusLabel: string
  /** 막힌 이유 — 없으면 null */
  blockedReason: string | null
  /** 승인 보류 — 정지가 아니면 null */
  hold: SanctionHoldView | null
}

export interface HomeSettlement {
  /** 지급 예정이 없으면 null */
  nextPayoutAmount: number | null
  nextPayoutDate: string | null
  reviewingCount: number
  adjustmentMyTurn: number
}

export interface SellerHome {
  account: MemberAccountStatusResponse
  guide: HomeGuide
  pendingTasks: HomePendingTasks
  /** 진행 중 공구 실시간 첫 그리기 — 이후 1분 갱신은 `/home/live` */
  live: HomeLive
  contractsInProgress: { count: number; items: Array<HomeContractRow> }
  upcomingGroupBuys: { count: number; items: Array<HomeUpcomingRow> }
  settlement: HomeSettlement
  /** 「급한 일」 중 기한이 지난 건 — 앞으로 다가오는 기한은 달력의 `deadlines` */
  urgent: HomeUrgent
}

/** 기한이 지난 송장 · 검수(AK-28) — 각각 오래된 순 최대 20줄 */
export interface HomeUrgent {
  /** 공구 · 발송 기한별 한 줄 */
  overdueShipments: Array<{
    /** 공구 주문이 아니면 null */
    groupBuyId: number | null
    groupBuyName: string | null
    shipDueAt: string
    /** 송장을 등록하지 않은 주문 수 */
    count: number
  }>
  /** 신청 1건에 한 줄 */
  overdueInspections: Array<{
    claimId: number
    claimNumber: string
    inspectDueAt: string
  }>
}

// ─────────────────────────────────────────── GET /v1/seller/home/live

export interface HomeLiveHour {
  hour: number
  orders: number
  amount: number
  /** 지금 시각의 칸 — 「집계 중」 */
  collecting: boolean
}

export interface HomeLiveItem {
  groupBuyId: number
  name: string
  creatorId: number
  creatorName: string
  startAt: string
  endAt: string
  /** 기간 진행률 0 ~ 1 */
  progressRatio: number
  visitorsToday: number
  visitorsCumulative: number
  ordersToday: number
  ordersYesterdaySameTime: number
  paidToday: number
  paidCumulative: number
  ordersCumulative: number
  soldQuantity: number
  stock: {
    remaining: number
    /** 계약 최소 준비 물량 합 — 비어 있으면 null */
    minQuantity: number | null
    /** [상품 재고 수정] 대상 */
    productId: number | null
  }
  /** 오늘 시간대별 24칸 */
  hourly: Array<HomeLiveHour>
}

export interface HomeLive {
  asOf: string
  items: Array<HomeLiveItem>
}

// ─────────────────────────────────────────── GET /v1/seller/home/calendar

export interface HomeHoliday {
  date: string
  name: string
}

export type CalendarGroupBuyStatus = "IN_PROGRESS" | "UPCOMING" | "ENDED"

export interface HomeCalendarGroupBuy {
  groupBuyId: number
  name: string
  startAt: string
  /** 조기 마감 · 중단이면 실제 종료 시각 */
  endAt: string
  status: CalendarGroupBuyStatus | (string & {})
  hold: SanctionHoldView | null
}

export interface HomeCalendarDeadline {
  date: string
  /** 발송 기한 · 서명 기한 · 취소 요청 응답 기한 · 현금영수증 확인 기한(지나면 자동 확인) */
  kind:
    | "SHIP_DUE"
    | "SIGN_DUE"
    | "CANCEL_RESPOND_DUE"
    | "CASH_RECEIPT_CONFIRM_DUE"
    | (string & {})
  /** 예: 「발송 기한 · 밤 리페어 크림 공구」 */
  label: string
  targetType: "GROUP_BUY" | "CONTRACT" | "SETTLEMENT" | (string & {})
  /** 공구 주문이 아닌 취소 요청이면 null */
  targetId: number | null
  groupBuyName: string | null
  /** 상대 쇼룸명 — 서명 기한 · 현금영수증 확인 기한만 */
  counterpartyName: string | null
  /** 취소 요청 응답 기한만 — 같은 공구 · 같은 날의 요청 수 */
  count: number | null
  /** 서명 기한만 — 이미 서명했으면 false(「급한 일」에 넣지 않는다) */
  mySignatureRequired: boolean | null
}

export interface HomeCalendar {
  /** yyyy-MM */
  month: string
  /** 요청 월 1일 − 7일 */
  from: string
  /** 요청 월 말일 + 7일(포함) */
  to: string
  holidays: Array<HomeHoliday>
  groupBuys: Array<HomeCalendarGroupBuy>
  deadlines: Array<HomeCalendarDeadline>
}

// ─────────────────────────────────────────── GET /v1/seller/badges

/** GNB 배지 — 홈 처리 대기와 같은 계산(0이면 숨김) */
export interface SellerBadges {
  connections: number
  contracts: number
  groupBuys: number
  sales: number
  /** 반품 · 교환 할 일(입고·검수 + 재발송) — 있으면 `sales`에는 반품 · 교환이 없다 · 옛 서버는 없다 */
  claims?: number
  settlements: number
  inquiries: number
}

// ─────────────────────────────────────────── /v1/seller/notifications

export type NotificationTargetType =
  | "ORDER_GROUP"
  | "CLAIM"
  | "INQUIRY"
  | "POST"
  | "SHOWROOM"
  | "GROUP_BUY"
  | "CONTRACT"
  | "SETTLEMENT"
  | "ADJUSTMENT"
  | "THREAD"
  | "PRODUCT"
  | "BASIC_INFO_TAB"
  | "CONNECTION_REQUESTS"
  /** 제안서 상세 — 스레드 없는 제안의 수락 · 거절(서버 5fe54620) */
  | "PROPOSAL"
  | "TERMS"
  | "SETTINGS"
  | "ACCOUNT_STATUS"

export interface NotificationItem {
  notificationId: number
  type: string
  /** 파트너는 메뉴명(「계약」 · 「공구」 …) */
  category: string
  actorType: "OPERATOR" | "BRAND" | "CREATOR" | "SYSTEM" | "PLATFORM" | string
  /** 줄 머리 — 「운영팀」 · 상대 이름 · 「시스템」 */
  actorLabel: string
  title: string
  body: string | null
  emphasis: string | null
  target: {
    type: NotificationTargetType | (string & {}) | null
    id: number | null
    /** 문의 종류 · 기본정보 탭 · 스레드 메시지 id */
    sub: string | null
    /** 주문 id — ORDER_GROUP일 때만. 파트너는 id(하위주문)로 상세를 연다 */
    orderId?: number | null
  } | null
  imageKind: string | null
  imageUrl: string | null
  liveGroupBuy: boolean
  advertising: boolean
  todoDueAt: string | null
  read: boolean
  createdAt: string
}

export interface NotificationPage {
  content: Array<NotificationItem>
  pageInfo: {
    currentPage?: number
    totalPages?: number
    totalResults?: number
    limit?: number
    hasNext?: boolean
  }
}

export interface NotificationSummary {
  unreadCount: number
}
