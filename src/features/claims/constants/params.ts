import { operatorThreadPath } from "@/features/connections/utils/operatorRequest"
import type {
  ClaimListParams,
  ClaimPeriodPreset,
  ClaimReason,
  ClaimRejectLegalBasis,
  ClaimRejectReason,
  ClaimTab,
  ClaimType,
  DeliveryCarrier,
} from "@/features/claims/types"
import { CARRIERS } from "@/features/orders/constants/params"
import dayjs from "dayjs"

export const CLAIM_LIST_PATH = "/sales/claims"

export const CLAIM_QUERY_KEYS = {
  LIST: "sellerClaimList",
  /** 주문 관리 화면(features/orders)과 같은 키 — 같은 엔드포인트·같은 응답이라 캐시를 나눠 쓴다 */
  SUMMARY: "sellerClaimSummary",
  DETAIL: "sellerClaimDetail",
  RESHIP_TEMPLATE: "sellerClaimReshipTemplate",
} as const

/** 시안 상태 탭 7종 — 순서가 화면 순서다 */
export const CLAIM_TAB_OPTIONS: Array<{ value: ClaimTab; label: string }> = [
  { value: "ALL", label: "전체" },
  { value: "COLLECT_WAIT", label: "회수 대기" },
  { value: "COLLECTING", label: "회수 중" },
  { value: "INSPECTION", label: "입고·검수" },
  { value: "RESHIP", label: "재발송" },
  { value: "REJECT_HOLD", label: "반려 보류" },
  { value: "DONE", label: "완료" },
]

export const CLAIM_TAB_LABEL = Object.fromEntries(
  CLAIM_TAB_OPTIONS.map(option => [option.value, option.label])
) as Record<ClaimTab, string>

export const CLAIM_TYPE_OPTIONS: Array<{ value: ClaimType; label: string }> = [
  { value: "RETURN", label: "반품" },
  { value: "EXCHANGE", label: "교환" },
]

/**
 * 사유 필터 5종 — 소비자가 고를 수 있는 값(서버 ClaimReason). 「사이즈가 맞지 않음」은 새로 고를 수 없어 뺐고
 * 옛 신청의 이름은 서버 `reasonLabel`로 그대로 보인다.
 */
export const CLAIM_REASON_OPTIONS: Array<{
  value: ClaimReason
  label: string
}> = [
  { value: "CHANGE_OF_MIND", label: "단순 변심" },
  { value: "ORDER_MISTAKE", label: "주문 실수" },
  { value: "DAMAGED_OR_DEFECTIVE", label: "배송 상품 파손 및 불량" },
  { value: "WRONG_OR_LATE_DELIVERY", label: "오배송 및 배송 지연" },
  { value: "OTHER", label: "기타" },
]

/** 서버 ClaimReason.feeBearer · detailRequired — 브랜드 부담 사유는 상세 내용이 필수다 */
export const SELLER_BORNE_REASONS: ReadonlyArray<ClaimReason> = [
  "DAMAGED_OR_DEFECTIVE",
  "WRONG_OR_LATE_DELIVERY",
]

/**
 * 검수 반려 사유 4종 — 「포장 훼손」(PACKAGE_DAMAGED)은 뺐다: 서버가 400으로 막는다(ClaimRejectReason.selectable · 요청서 M-3 ·
 * 제17조②1호 단서: 내용 확인용 포장 훼손은 반품 제한 사유가 아님)
 */
export const REJECT_REASON_OPTIONS: Array<{
  value: ClaimRejectReason
  label: string
}> = [
  { value: "USED", label: "개봉·사용 흔적" },
  { value: "PRODUCT_MISMATCH", label: "상품 불일치" },
  { value: "PERIOD_EXPIRED", label: "기간 경과" },
  { value: "ETC", label: "기타" },
]

/**
 * 반려 사유별 법적 근거 — **서버가 사유로 정한다**(입력 칸 없음 · 요청에 보내지 않는다 · 1220 계획 4-1 · 요청서 M-1).
 * 서버 정본: back-end `domain/order/type/ClaimRejectReason.java`(각 사유의 legalBasis) ·
 * 문구는 시안 B1r의 짧은 표기다(서버 `ClaimRejectLegalBasis` label과 뜻이 같다). 서버 매핑이 바뀌면 여기도 맞춘다 — 반려 뒤에는 상세 `rejection.legalBasisLabel`을 쓴다.
 * null = 청약철회 제한 사유가 아니라 근거 없음(상품 불일치 · 기타).
 */
export const REJECT_LEGAL_BASIS_BY_REASON: Partial<
  Record<
    ClaimRejectReason,
    { code: ClaimRejectLegalBasis; label: string } | null
  >
> = {
  USED: {
    code: "ART17_2_2",
    label: "전자상거래법 제17조②2호(사용으로 가치 감소)",
  },
  PRODUCT_MISMATCH: null,
  PERIOD_EXPIRED: {
    code: "ART17_1",
    label: "전자상거래법 제17조①(청약철회 기간 경과)",
  },
  ETC: null,
}

/** 소비자에게 보낼 메시지 최대 길이 */
export const REJECT_CONSUMER_MESSAGE_MAX = 1000

/** 택배사 12곳 — 주문 관리와 같은 목록(이름 · 순서) */
export const CARRIER_OPTIONS: Array<{ value: DeliveryCarrier; label: string }> =
  CARRIERS

export const PERIOD_OPTIONS: Array<{
  value: ClaimPeriodPreset
  label: string
}> = [
  { value: "TODAY", label: "오늘" },
  { value: "7D", label: "7일" },
  { value: "1M", label: "1개월" },
  { value: "3M", label: "3개월" },
  { value: "CUSTOM", label: "직접 입력" },
]

export const DATE_PARAM_FORMAT = "YYYY-MM-DD"

/** 프리셋 → 신청일시 기간(양끝 포함). 직접 입력은 호출부가 정한다 */
export function periodRange(preset: Exclude<ClaimPeriodPreset, "CUSTOM">) {
  const today = dayjs()
  const from = {
    TODAY: today,
    "7D": today.subtract(6, "day"),
    "1M": today.subtract(1, "month"),
    "3M": today.subtract(3, "month"),
  }[preset]
  return {
    from: from.format(DATE_PARAM_FORMAT),
    to: today.format(DATE_PARAM_FORMAT),
  }
}

export const CLAIM_PAGE_SIZES = [20, 50]

/** 서버 기본 탭이 회수 대기다 — 브랜드가 매일 처음 보는 작업 큐 */
export const CLAIM_INITIAL_PARAMS: ClaimListParams = {
  tab: "COLLECT_WAIT",
  types: ["RETURN", "EXCHANGE"],
  reason: "",
  period: "1M",
  ...periodRange("1M"),
  keyword: "",
  page: 1,
  size: 20,
}

/** 조회 기간 상한 — 서버가 1년 초과를 400으로 막는다 */
export const MAX_PERIOD_DAYS = 365

/** 반려 증빙 — 1~5장 · PNG·JPG · 10MB(시안 B1r) */
export const EVIDENCE_MAX_COUNT = 5
export const EVIDENCE_MAX_BYTES = 10 * 1024 * 1024
export const EVIDENCE_FILE_TYPES = ["image/png", "image/jpeg"]

export const CLAIM_SUMMARY_POLL_INTERVAL = 30_000

/** 착불 신청 사유의 접수 이름 — B2 「불량 접수라 착불 회수」 */
export const SELLER_BORNE_INTAKE_LABEL: Partial<Record<ClaimReason, string>> = {
  DAMAGED_OR_DEFECTIVE: "불량",
  WRONG_OR_LATE_DELIVERY: "오배송",
}

/** 「운영자 문의」 — 연결·소통의 운영팀 채널 */
export const OPERATOR_THREAD_PATH = operatorThreadPath("반품 검수 문의")
