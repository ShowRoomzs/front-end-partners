import {
  SETTLEMENT_STATUSES,
  type SettlementListParams,
  type SettlementPartySort,
  type SettlementStatus,
} from "@/features/settlement/types"

export const SETTLEMENT_LIST_PATH = "/settlement/history"

export const SETTLEMENT_QUERY_KEYS = {
  LIST: "sellerSettlementList",
  SUMMARY: "sellerSettlementSummary",
  DETAIL: "sellerSettlementDetail",
  ITEMS: "sellerSettlementItems",
  ADJUSTMENT_PREVIEW: "sellerSettlementAdjustmentPreview",
  COMPANY_INFO: "commonCompanyInfo",
  WITHHOLDING_MONTHS: "sellerWithholdingReportMonths",
  WITHHOLDING_REPORT: "sellerWithholdingReport",
  VAT_REPORT: "sellerVatReport",
} as const

/**
 * 세금계산서 공급자(기-35 · 시안 13 rev.9) — 서버 `GET /v1/common/company-info`를 못 받았을 때 쓰는 값.
 * 서버 값이 우선한다(설정값 `company.*` · 빈 값은 null). 「(주)」는 붙이지 않는다.
 */
export const TAX_INVOICE_SUPPLIER_FALLBACK = {
  name: "쇼룸즈",
  representative: "소병서",
  registrationNumber: "791-12-03353",
  address:
    "경기도 용인시 수지구 죽전로 152, 글로컬산학협력단 B211-3호(죽전동, 단국대학교)",
} as const

/**
 * 상태 칩 이름 — 칩은 요약이 오기 전에도 그려야 해서 화면이 이름을 든다(서버 `SettlementStatus` 라벨과 같다).
 * 행·상세의 배지 색은 utils/status.ts가 고른다(Y-17).
 */
export const SETTLEMENT_STATUS_CHIP_LABEL: Record<SettlementStatus, string> = {
  REVIEWING: "정산 확인 중",
  ADJUSTING: "조정 협의",
  PAYOUT_SCHEDULED: "지급 예정",
  PAID: "지급 완료",
  /** 브랜드 몫이 실패한 건(Y-14 · 서버 파트너 라벨도 「지급 실패」) */
  PAYOUT_FAILED: "지급 실패",
}

export const SETTLEMENT_SORT_OPTIONS: Array<{
  value: SettlementPartySort
  label: string
}> = [
  { value: "CREATED_DESC", label: "정산 생성일 최신순" },
  { value: "PAYOUT_DESC", label: "수취액 높은순" },
]

export const SETTLEMENT_PAGE_SIZES = [20, 50] as const

export const SETTLEMENT_INITIAL_PARAMS: SettlementListParams = {
  status: [...SETTLEMENT_STATUSES],
  keyword: "",
  sort: "CREATED_DESC",
  page: 1,
  size: 20,
}

/** 전체 명세 펼침의 한 페이지 */
export const STATEMENT_PAGE_SIZE = 20

/** 성과 관리 · 기본정보 관리(정산 계좌) · 공구 관리 */
export const PERFORMANCE_PATH = "/performance"
/** 연결·소통 — 이슈 스레드는 `?threadId=`로 연다 */
export const CONNECTIONS_PATH = "/connections"
export const SETTLEMENT_ACCOUNT_PATH = "/store/basic?tab=settlement"
