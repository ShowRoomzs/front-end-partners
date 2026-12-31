import type { BaseParams, PageInfo } from "@/common/types/page"

/*
  성과 관리(ui-partner-12 rev.15) — 백엔드 `SellerPerformanceDto`(origin/main · 48 설계서 3절) 그대로.
  비율은 % 값(소수 1자리 · 93.0 = 93.0%) · ROAS는 % 정수(578 = 578%) · 금액은 원.
  시각: `LocalDateTime`은 모두 UTC 순간 + "Z"(58 시간대 규약 · 기한도 같다). 날짜(`LocalDate`)는 KST 날짜.
*/

/**
 * [옛 필드] 성과 상태 6종 — 서버는 한 배포 동안만 남긴다(1220 61 계획 18절). 화면은 `stage`(3종)를 쓴다.
 */
export const PERFORMANCE_STATUSES = [
  "AGGREGATING",
  "REVIEWING",
  "ADJUSTING",
  "PAYOUT_SCHEDULED",
  "PAID",
  "PAYOUT_FAILED",
] as const

export type PerformanceStatus = (typeof PERFORMANCE_STATUSES)[number]

/** 성과 화면은 조치 화면이 아니라 정보색을 쓰지 않는다. 위험색은 분배 실패 하나(서버 톤 DANGER) */
export type PerformanceTone = "NEUTRAL" | "WARNING" | "SUCCESS" | "DANGER"

export const PERFORMANCE_SORTS = ["ENDED_DESC", "SALES_DESC"] as const

export type PerformanceSort = (typeof PERFORMANCE_SORTS)[number]

/**
 * 지표 값 하나의 상태 — 어느 값이 어느 상태인지는 서버가 정하고 화면은 태그 · 회색 · 「—」만 그린다.
 * FINAL 확정 · PROJECTED 예정 · PENDING_SETTLEMENT 정산 후 확정 · NEGOTIATING 협의 중 · NOT_AVAILABLE 집계 준비 중
 */
export type FigureState =
  | "FINAL"
  | "PROJECTED"
  | "PENDING_SETTLEMENT"
  | "NEGOTIATING"
  | "NOT_AVAILABLE"

/** `value = null`은 「—」(아직 없음) · 0은 측정된 0이다. `original`은 조정 협의 · 합의 반영의 원래 값 */
export interface PerformanceFigure<T = number> {
  value: T | null
  state: FigureState
  original?: T | null
  basis?: string | null
}

export interface PerformanceInfluencer {
  creatorId: number
  showroomName: string
}

// ── 목록(3-2) ──

/**
 * 화면 상태 3종(T-2 · 서버 `PerformanceStage` · 1220 4단계) — AGGREGATING 집계 중(주문 처리 · 정산 확인 기간) ·
 * ADJUSTING 조정 협의 · SETTLED 정산 완료(지급 예정 · 지급 완료 · 지급 실패 — 지급 여부는 정산 관리에서만)
 */
export const PERFORMANCE_STATUS_GROUPS = [
  "AGGREGATING",
  "ADJUSTING",
  "SETTLED",
] as const

export type PerformanceStatusGroup = (typeof PERFORMANCE_STATUS_GROUPS)[number]

export interface PerformanceListParams extends BaseParams {
  /** 화면 상태 3종 — 쿼리 `stage`로 보낸다 */
  status: Array<PerformanceStatusGroup>
  keyword: string
  sort: PerformanceSort
}

export interface PerformanceListItem {
  groupBuyId: number
  groupBuyTitle: string
  influencer: PerformanceInfluencer
  periodStart: string
  periodEnd: string
  /** 화면 상태 3종 */
  stage: PerformanceStatusGroup
  stageLabel: string
  stageTone: PerformanceTone
  /** [옛 필드] 6종 — 화면은 `stage`를 쓴다 */
  status: PerformanceStatus
  statusLabel: string
  statusTone: PerformanceTone
  visitors: PerformanceFigure
  conversionRate: PerformanceFigure
  confirmedSales: PerformanceFigure
  payout: PerformanceFigure
  confirmedQuantity: PerformanceFigure
  confirmRate: PerformanceFigure
  /** 집계 중 행도 상세(D2)가 열려 항상 true */
  detailAvailable: boolean
}

export interface PerformanceListPage {
  content: Array<PerformanceListItem>
  pageInfo: PageInfo
  /** 「조회기간 2026.07.18~08.07」 — 결과가 없으면 null */
  listPeriod: { from: string; to: string } | null
}

// ── 요약(3-3) ──

export type PerformanceStatusCounts = Record<PerformanceStatus, number>

export interface PerformanceSummary {
  /** KPI 모집단 = 지급 예정 + 지급 완료. count 0이면 빈 상태(L2) */
  population: {
    count: number
    statuses: Array<PerformanceStatus>
    breakdown: Partial<Record<PerformanceStatus, number>>
  }
  confirmedSales: PerformanceFigure
  visitors: PerformanceFigure
  avgAov: PerformanceFigure
  avgConversionRate: PerformanceFigure
  avgRoas: PerformanceFigure
  /** 정수 % — 아는 성별이 없으면 null · 큰 쪽을 앞에 두는 것은 화면 */
  genderRatio: {
    female: number | null
    male: number | null
    basis: string | null
  }
  avgConfirmRate: PerformanceFigure
  avgRepurchaseRate: PerformanceFigure
  /** [옛 필드] 상태 6종 숫자 */
  statusCounts: PerformanceStatusCounts
  /** 화면 상태 3종 숫자 — 세 키가 항상 있다(0 포함) */
  stageCounts: Record<PerformanceStatusGroup, number>
}

// ── 상세(3-4) ──

/** 미종결 하위주문의 이행 단계 한 줄(D2 배너) */
export interface PerformanceUnclosedStage {
  stage: string
  label: string
  count: number
}

export interface PerformanceAggregating {
  unclosedCount: number
  /** 미처리 반품(건) — D2 배너 「미처리 반품 N건이 남아 있습니다」 */
  openReturnCount: number
  unclosedStages: Array<PerformanceUnclosedStage>
}

export interface PerformanceContractBar {
  contractId: number
  fixedFeeAmount: number | null
  fixedFeeTriggerLabel: string | null
  /** 「원고료(고정 지급) 400,000원 · 지급 시점: 공구 게시물 등록 후 · 브랜드 직접 지급」 */
  fixedFeeText: string | null
  /** 상품마다 같으면 「10%」 · 다르면 「상품별」 */
  rewardRateLabel: string | null
  reward: PerformanceFigure
  /** 원고료(고정 지급) + 리워드(리워드 부가세 제외) */
  totalSpend: PerformanceFigure
  /** 시작일 · 종료일 포함 */
  periodDays: number
}

export interface PerformanceKpi {
  confirmedSales: PerformanceFigure
  /** 이 공구의 브랜드 수취액(이전 정산 차감 전 · 10-24 수정) — 차감 후 「이번 지급액」은 정산 연결 분해 */
  payout: PerformanceFigure
  conversionRate: PerformanceFigure
  confirmRate: PerformanceFigure
  confirmedQuantity: PerformanceFigure
  orderedQuantity: number
  aov: PerformanceFigure
  roas: PerformanceFigure
  repurchaseRate: PerformanceFigure
}

export type PerformanceSourceKey =
  | "INTERNAL"
  | "PROFILE_LINK"
  | "POST_LINK"
  | "PRODUCT_LINK"

export interface PerformanceSource {
  source: PerformanceSourceKey
  label: string
  count: number
  ratio: number | null
}

export interface PerformancePost {
  postId: number
  impressionCount: number
  uniqueViewerCount: number
  productViewCount: PerformanceFigure
  orderCount: PerformanceFigure
  likeCount: number
  /** 원천 로그가 없어 항상 NOT_AVAILABLE(「집계 준비 중」) */
  shareCount: PerformanceFigure
  /** 제목 · 등록 시각 · 노출 기간(AD-C · `PerformanceDailyDto.PostInfo`) */
  info: PerformancePostInfo | null
}

/** `PerformanceDailyDto.PostInfo` — 시각은 UTC 순간 */
export interface PerformancePostInfo {
  title: string
  /** 등록 시각 */
  publishedAt: string | null
  /** 노출 시작 — 공구 시작과 등록 중 늦은 쪽 */
  exposedFrom: string
  /** 노출 끝 — 공구 종료 */
  exposedTo: string
}

export interface PerformanceFunnel {
  visitors: number
  orders: number
  notOrdered: number
  orderRate: number | null
  shipped: number
  delivered: number
  confirmed: PerformanceFigure
  shippedRate: number | null
  deliveredRate: number | null
  confirmedRate: number | null
  cancelled: number
  returned: number
  deliveryException: number
  conversionRate: PerformanceFigure
}

export interface PerformanceTraffic {
  visitorCount: number
  visitCount: number
  /** 항상 4행 · 합 = visitorCount */
  sources: Array<PerformanceSource>
  post: PerformancePost | null
  funnel: PerformanceFunnel
  /** 커버리지 한계 고지(서버 문장 그대로 · 순서대로) */
  limits: Array<string>
}

export interface PerformanceProductRow {
  contractItemId: number | null
  productId: number | null
  productName: string
  rewardRate: number | null
  detailViews: number
  viewers: number
  orderCount: number
  conversionRate: PerformanceFigure
  confirmedQuantity: PerformanceFigure
  confirmedSales: PerformanceFigure
  returnRate: PerformanceFigure
  /** 정가(원) — 계약 때 값 · 합계 행은 null */
  regularPrice?: number | null
  /** 공구가(원) — 합계 행은 null */
  groupBuyPrice?: number | null
  /** 할인율(% 정수) — 합계 행은 null */
  discountRate?: number | null
  /** 수량 비중(%) = 확정 수량 ÷ 전체 확정 수량 */
  quantityRatio?: number | null
  /** 옵션별(AD-J) — 옵션이 하나뿐인 상품 · 합계 행은 [] */
  options: Array<PerformanceOptionRow>
}

/** 옵션 한 줄 — 조회 · 조회자 · 전환율은 상품 단위로만 집계해 없다(「–」) */
export interface PerformanceOptionRow {
  /** 지워진 옵션은 null */
  variantId: number | null
  optionName: string
  /** 공구가에 더해지는 금액 — 모르면 null */
  extraPrice: number | null
  /** 한 주문에 두 옵션이 들면 둘 다 센다 */
  orderCount: number
  confirmedQuantity: PerformanceFigure
  confirmedSales: PerformanceFigure
  returnRate: PerformanceFigure
  /** 상품 안 비중(%) = 확정 수량 ÷ 그 상품 확정 수량 */
  ratioInProduct: number | null
  /** 수량 비중(%) = 확정 수량 ÷ 전체 확정 수량 */
  quantityRatio: number | null
}

export interface PerformanceHighlight {
  productName: string
  basis: string
}

export interface PerformanceSales {
  products: Array<PerformanceProductRow>
  /** 합계 행 — 조회자는 중복 제거 · returnRate.basis에 공구 전체 반품률 */
  total: PerformanceProductRow
  highlights: {
    mostViewed: PerformanceHighlight | null
    bestConversion: PerformanceHighlight | null
    highestReturn: PerformanceHighlight | null
  }
}

export interface PerformanceDelivery {
  shipOnTimeRate: PerformanceFigure
  avgShipDays: PerformanceFigure
  claimRate: PerformanceFigure
  avgInquiryHours: PerformanceFigure
}

export interface PerformanceBreakdownLine {
  key: string
  label: string
  quantity: number
  amount: number
  count: number
}

export interface PerformanceBreakdownGroup {
  count: number
  amount: number
  lines: Array<PerformanceBreakdownLine>
}

export interface PerformanceBreakdown {
  totalCount: number
  deductionTotal: PerformanceFigure
  cancel: PerformanceBreakdownGroup
  returned: PerformanceBreakdownGroup
  deliveryException: PerformanceBreakdownGroup
  /** 집계 중일 때만 */
  pendingReturnCount: number | null
}

export interface PerformanceAgeBand {
  band:
    | "TEENS"
    | "TWENTIES"
    | "THIRTIES"
    | "FORTIES"
    | "FIFTIES_PLUS"
    | "OTHER"
    | "UNKNOWN"
  label: string
  female: number
  male: number
  total: number
  ratio: number | null
  /** 5명 미만 구간을 합친 「기타」 행 */
  merged: boolean
}

export interface PerformanceConsumers {
  /** 판매 · 소비자 블록이 예정값인가(집계 중) */
  estimated: boolean
  confirmedOrderCount: number
  confirmedBuyerCount: number
  newBuyerCount: PerformanceFigure
  repurchaseBuyerCount: PerformanceFigure
  followerShare: PerformanceFigure
  /** 쇼룸 팔로워 구매 소비자(명) */
  followerBuyerCount?: number
  acquisitionCost: PerformanceFigure
  gender: {
    female: number
    male: number
    unknown: number
    femaleRatio: number | null
    maleRatio: number | null
  }
  ageBands: Array<PerformanceAgeBand>
}

export interface PerformanceCostItem {
  contractItemId: number
  productName: string
  confirmedQuantity: PerformanceFigure
  unitCost: number | null
  subtotal: number | null
}

/** 원가 · 수익 — 브랜드 전용. 개당 원가가 하나라도 비면 totalCost.value = null(D1-C) */
export interface PerformanceCost {
  editable: boolean
  /** 집계 중이면 "AGGREGATING" */
  lockedReason: string | null
  items: Array<PerformanceCostItem>
  packagingCost: number | null
  shippingCost: number | null
  returnDisposalCost: number | null
  etcCost: number | null
  totalCost: PerformanceFigure
  profit: PerformanceFigure
  profitRate: PerformanceFigure
  updatedAt: string | null
}

export interface PerformanceAmountCount {
  amount: number
  count: number
}

/**
 * 정산 분해 — 파트너 정산 관리(13) 상세의 `SellerSettlementDto.Breakdown` 그대로.
 * 1021에 생긴 줄(`returnDeductionFee` · `freightAdjustment`)은 서버가 늘 내리지만, 옛 응답에 대비해 선택으로 둔다.
 */
export interface PerformanceSettlementBreakdown {
  grossOrderAmount: number
  cancel: PerformanceAmountCount
  return: PerformanceAmountCount
  deliveryException: PerformanceAmountCount
  confirmedSalesAmount: number
  pgFee: { rate: number; amount: number }
  platformFee: { rate: number; amount: number; normalRate: number }
  originalRewardAmount: number
  rewardAmount: number
  rewardVat: { rate: number; amount: number }
  reshipFee: PerformanceAmountCount
  consumerDeliveryFee: number
  returnDeductionFee?: PerformanceAmountCount | null
  /** 부호 있음(소비자 부담 +, 환급 −) */
  freightAdjustment?: PerformanceAmountCount | null
  brandPayoutBeforeClawback: number
  clawbacks: Array<{ amount: number }>
  brandClawbackAmount: number
  /** 이번 지급액 */
  brandPayoutAmount: number
}

export type PerformanceAdjustmentParty = "SELLER" | "CREATOR"

export interface PerformanceAdjustmentProposal {
  seq: number
  proposerType: PerformanceAdjustmentParty
  mine: boolean
  rewardAmount: number
  reason: string | null
  status: "PENDING" | "ACCEPTED" | "REJECTED" | "COUNTERED" | "CLOSED"
  proposedAt: string
  respondedAt: string | null
}

/** `SettlementPartyDto.AdjustmentBlock` — 응답 버튼 · 권한은 없다(협의는 이슈 스레드에서만) */
export interface PerformanceAdjustment {
  adjustmentId: number
  threadId: number
  status: "OPEN" | "AGREED" | "EXPIRED" | "WITHDRAWN"
  statusLabel: string
  requesterType: PerformanceAdjustmentParty
  openedAt: string
  /** 합의 기한 — 개설 + 10영업일 23:59:59 */
  deadlineAt: string
  remainingBusinessDays: number | null
  originalRewardAmount: number
  maxRewardAmount: number
  agreedRewardAmount: number | null
  finalRewardAmount: number | null
  myLatestAmount: number | null
  counterpartLatestAmount: number | null
  counterpartLatestAt: string | null
  turn: "MY_TURN" | "THEIR_TURN" | "OPEN_FLOOR" | "CLOSED"
  turnLabel: string
  turnTone: string
  proposals?: Array<PerformanceAdjustmentProposal>
}

export interface PerformanceSettlementLink {
  settlementId: number
  status: PerformanceStatus
  statusLabel: string
  statusTone: PerformanceTone
  breakdown: PerformanceSettlementBreakdown | null
  payout: PerformanceFigure
  reviewDueAt: string | null
  payoutDueDate: string | null
  paidAt: string | null
  adjustment: PerformanceAdjustment | null
}

export interface PerformanceDetail {
  groupBuyId: number
  groupBuyTitle: string
  influencer: PerformanceInfluencer
  /** [이 인플루언서와 재협업 제안] — 연결이 없으면 null */
  connectionId: number | null
  periodStart: string
  periodEnd: string
  /** 화면 상태 3종 */
  stage: PerformanceStatusGroup
  stageLabel: string
  stageTone: PerformanceTone
  /** [옛 필드] 6종 — 화면은 `stage`를 쓴다 */
  status: PerformanceStatus
  statusLabel: string
  statusTone: PerformanceTone
  /** D2 배너 — 집계 중일 때만 */
  aggregating: PerformanceAggregating | null
  contract: PerformanceContractBar
  kpi: PerformanceKpi
  traffic: PerformanceTraffic
  sales: PerformanceSales
  delivery: PerformanceDelivery
  breakdown: PerformanceBreakdown
  consumers: PerformanceConsumers
  cost: PerformanceCost
  /** 집계 중(주문 처리)이면 null — 정산 확인 기간부터 있다 */
  settlement: PerformanceSettlementLink | null
  /** 콘텐츠 성과 — 날짜별 · 시간대별 조회와 주문(AD-A · B) */
  daily: PerformanceDaily
  /** 주문이 전부 종결된 시각 — 집계 중이면 null */
  ordersClosedAt: string | null
  /** 정산 확정 시각 — 확정 전이면 null */
  settlementConfirmedAt: string | null
  /** [성과 보고서 다운로드](설계서 63) */
  report: PerformanceReport
}

/** `SellerPerformanceDto.Report` */
export interface PerformanceReport {
  /** 받을 수 있는가 — 정산 완료(stage SETTLED)에서만 */
  available: boolean
  /** 「원가 · 수익 쪽 넣기」를 보일까 — 계약 상품의 개당 원가를 모두 입력했을 때만(기본 선택은 꺼짐) */
  profitabilityAvailable: boolean
}

/** `PerformanceDailyDto.Daily` — 날짜 · 시는 KST · 주문과 거래액은 주문일(결제 시각) 기준 */
export interface PerformanceDaily {
  /** 확정 거래액이 예정값인가(집계 중) */
  estimated: boolean
  /** 게시물 조회를 날짜별로 낼 수 있는가 — false면 조회 칸이 null */
  postViewsAvailable: boolean
  /** 공구 기간 하루 1줄 */
  days: Array<PerformanceDay>
}

export interface PerformanceDay {
  /** KST 날짜 2026-08-01 */
  date: string
  /** 게시물 조회(회) */
  postImpressions: number | null
  /** 주문(건) — 결제 완료 하위주문 전체(보고서 표) */
  orders: number
  /** 그중 게시물에서 이어진 주문(건) — 화면의 날짜별 · 시간대별 막대 */
  postOrders: number
  /** 확정 거래액(원) */
  confirmedSales: number
  /** 확정 거래액 비중(%) */
  salesRatio: number | null
  /** 게시물 조회가 가장 많았던 시(0 ~ 23) — 조회가 없으면 null */
  peakViewHour: number | null
  /** 주문이 가장 많았던 시 — 주문이 없으면 null */
  peakOrderHour: number | null
  /** 0 ~ 23시 24칸 */
  hours: Array<{
    hour: number
    postImpressions: number | null
    orders: number
    postOrders: number
  }>
}

// ── 원가 저장(4-1) — 전체 교체 · 계약 상품 전부 · 미입력은 null ──

export interface PerformanceCostRequest {
  items: Array<{ contractItemId: number; unitCost: number | null }>
  packagingCost: number | null
  shippingCost: number | null
  returnDisposalCost: number | null
  etcCost: number | null
}
