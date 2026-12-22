import type { HistoryDotTone } from "@/common/components/HistoryList/HistoryList"
import { SHOW_CONTRACT_1220_FIELDS } from "@/features/contracts/constants/serverGaps"
import type {
  ContractActorType,
  ContractEventType,
  FixedFeeTrigger,
  SecondaryUsePeriodType,
} from "@/features/contracts/types"

/**
 * 파트너센터 호칭 — 운영자는 「운영팀」(익명 · 1220 공통 규칙), 시스템 이벤트는 「시스템」(§25-10).
 * 브랜드·인플루언서는 서버가 준 표시명(스냅샷)을 쓴다.
 */
export const ACTOR_LABEL: Record<ContractActorType, string> = {
  SELLER: "브랜드",
  CREATOR: "인플루언서",
  ADMIN: "운영팀",
  SYSTEM: "시스템",
}

/** 이력 문구 — 시안 B3c~B8 `.htxt`. 모르는 이벤트는 코드를 그대로 보여준다 */
export const EVENT_LABEL: Record<ContractEventType, string> = {
  CREATED: "계약 작성 시작",
  REVIEW_REQUESTED: "운영팀 검토 요청 · 편집 잠금",
  REVIEW_REQUEST_CANCELED: "검토 요청 취소 · 작성중 복귀",
  REVIEW_APPROVED: "운영팀 검토 통과 · 계약서 생성",
  REVIEW_REJECTED: "운영팀 검토 반려 · 편집 재개",
  SIGNATURE_SENT: "양측에 전자서명 요청 발송 · 메일·문자",
  BRAND_SIGNED: "브랜드 서명 완료",
  CREATOR_SIGNED: "인플루언서 서명 완료",
  SIGNATURE_UPDATED: "서명 현황 갱신 · 운영팀 확인",
  BOTH_SIGNED_CONFIRMED: "양측 서명 완료 확인",
  ESTABLISHED: "계약 성립 · 양측 서명 완료",
  RESEND_REQUESTED: "서명 안내 재발송 요청 · 운영팀 대화방 자동 등록",
  RESEND_HANDLED: "서명 안내 재발송 · 대화방 답글",
  CONTRACT_PDF_GENERATED: "계약서 생성본 발급",
  DOCUMENT_UPLOADED: "체결 문서 업로드",
  DOCUMENT_DELETED: "체결 문서 삭제",
  CONCLUDED: "체결완료 · PDF·인증서 발급",
  DECLINED: "인플루언서 거절",
  EXPIRED: "서명 기한 초과 확인 · 만료 처리",
  CANCELED: "계약 취소",
  FIXED_FEE_PAID: "고정 지급비 지급 완료 기록 · 브랜드 직접 지급",
  GROUP_BUY_CREATED: "공구 자동 생성",
  TERMINATION_REQUESTED: "해지 요청",
  TERMINATION_REQUEST_WITHDRAWN: "해지 요청 철회",
  TERMINATED: "해지 처리",
  DRAFT_APPROVAL_RECORDED: "초안 승인 기록",
  DELETED: "계약 삭제",
}

/**
 * 이력 점 색(시안 `.hdot`) — 정상 진행은 정보, 서명·체결·지급은 성공, 반려·만료·취소는 경고,
 * 거절만 위험(부정 결과 확정). 목록에 없는 이벤트는 무채색.
 */
export const HISTORY_TONE: Partial<Record<ContractEventType, HistoryDotTone>> =
  {
    REVIEW_REQUESTED: "accent",
    REVIEW_APPROVED: "accent",
    SIGNATURE_SENT: "accent",
    SIGNATURE_UPDATED: "accent",
    RESEND_REQUESTED: "accent",
    RESEND_HANDLED: "accent",
    CONTRACT_PDF_GENERATED: "accent",
    DOCUMENT_UPLOADED: "accent",
    GROUP_BUY_CREATED: "accent",
    TERMINATION_REQUESTED: "accent",
    BRAND_SIGNED: "success",
    CREATOR_SIGNED: "success",
    BOTH_SIGNED_CONFIRMED: "success",
    ESTABLISHED: "success",
    CONCLUDED: "success",
    FIXED_FEE_PAID: "success",
    REVIEW_REJECTED: "warn",
    EXPIRED: "warn",
    CANCELED: "warn",
    DECLINED: "danger",
  }

/**
 * 지급 시점 4택(12.10 · 요청서 J-3) — 「계약 체결 후」가 맨 앞. 서버가 그 값을 받기 전에는
 * 배포본에서 빼고 3택 그대로 둔다(`serverGaps.ts`).
 */
export const FIXED_FEE_TRIGGER_OPTIONS: Array<{
  value: FixedFeeTrigger
  label: string
}> = [
  ...(SHOW_CONTRACT_1220_FIELDS
    ? [{ value: "CONTRACT_SIGNED" as const, label: "계약 체결 후" }]
    : []),
  { value: "POST_REGISTERED", label: "공구 게시물 등록 후" },
  { value: "GROUP_BUY_ENDED", label: "공구 종료 후" },
  { value: "SETTLEMENT_COMPLETED", label: "정산 완료 후" },
]

/**
 * 지급 시점 정의(기-28) — 시안 B1 `.seg-i`의 title 툴팁. 작성 폼은 고르기 전 선택지까지 보여야 해서
 * 서버 `fixedFee.triggerDescription`(고른 값 하나만 온다) 대신 이 표를 쓴다.
 */
export const FIXED_FEE_TRIGGER_TOOLTIP: Record<FixedFeeTrigger, string> = {
  CONTRACT_SIGNED: "양측 서명이 끝나 계약이 성립한 날",
  POST_REGISTERED: "오픈 승인 후 쇼룸에 노출된 때",
  GROUP_BUY_ENDED: "중단으로 끝난 경우 포함",
  SETTLEMENT_COMPLETED: "정산 지급 완료 시점",
}

/**
 * 고정 지급비 지급 기한 — 계약서 제7조② 「지급 시점부터 7영업일」(시안 08 rev.12~). 서버 설정값
 * (`fixedFee.paymentBusinessDays`)이 오면 그 값, 없으면(지금 null) 계약서 값 7.
 */
export const FIXED_FEE_PAYMENT_DAYS_DEFAULT = 7

export function paymentDaysText(days: number | null | undefined) {
  return `${typeof days === "number" ? days : FIXED_FEE_PAYMENT_DAYS_DEFAULT}영업일`
}

export const FIXED_FEE_TRIGGER_LABEL: Record<FixedFeeTrigger, string> = {
  CONTRACT_SIGNED: "계약 체결 후",
  POST_REGISTERED: "공구 게시물 등록 후",
  GROUP_BUY_ENDED: "공구 종료 후",
  SETTLEMENT_COMPLETED: "정산 완료 후",
}

export const SECONDARY_USE_PERIOD_LABEL: Record<
  SecondaryUsePeriodType,
  string
> = {
  FIXED: "기간 지정",
  UNLIMITED: "무기한",
}

/**
 * 서버 위반 `field` 접두사 → 폼 카드 anchor id. 첫 규칙 위반 카드로 스크롤할 때 쓴다.
 * 접두사가 긴 것부터 검사한다.
 */
export const VIOLATION_FIELD_CARD: Array<{ prefix: string; cardId: string }> = [
  { prefix: "items", cardId: "contract-card-items" },
  { prefix: "groupBuy", cardId: "contract-card-period" },
  { prefix: "fixedFee", cardId: "contract-card-fixed-fee" },
  { prefix: "content", cardId: "contract-card-content" },
  { prefix: "secondaryUse", cardId: "contract-card-content" },
  { prefix: "title", cardId: "contract-card-identity" },
  { prefix: "creatorId", cardId: "contract-card-identity" },
  { prefix: "note", cardId: "contract-card-note" },
]

/**
 * 어드민 검토 반려 사유(`ContractReviewRejectReason`) 화면 문구 — 서버는 코드만 내려준다.
 * 문구는 어드민 설계서 §6-1 표 그대로다.
 */
export const REVIEW_REJECT_REASON_LABEL: Record<string, string> = {
  AGREEMENT_MISMATCH: "계약 조건이 인플루언서 합의 내용과 달라요",
  INFO_MISMATCH: "계약 조건과 상품 정보가 일치하지 않아요",
  OBLIGATION_UNVERIFIABLE:
    "콘텐츠 의무가 이행을 판정할 수 있는 형태가 아니에요",
  TYPO_OR_OMISSION: "계약 내용에 오기·누락이 있어요",
  ACCOUNT_STATUS: "당사자 계정 상태 문제",
  ETC: "기타",
}

export function reviewRejectReasonLabel(code: string | null | undefined) {
  if (!code) {
    return "—"
  }
  return REVIEW_REJECT_REASON_LABEL[code] ?? code
}
