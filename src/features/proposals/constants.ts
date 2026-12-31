import type {
  ProposalRecipientStatus,
  ProposalReplyDays,
  ProposalSalesMethod,
  ProposalSampleType,
  ProposalSendMethod,
} from "@/features/proposals/types"

/** 03a 제안 경로 */
export const PROPOSAL_LIST_PATH = "/proposals"
export const PROPOSAL_NEW_PATH = "/proposals/new"
export const proposalDetailPath = (proposalId: number) =>
  `/proposals/${proposalId}`

/** 브랜드당 제안서 최대 10개(P1c) */
export const PROPOSAL_MAX_COUNT = 10
/** 제안 상품 최대 10개(계약 상품 한도와 같음) */
export const PROPOSAL_ITEM_MAX = 10

/** 글자 수 제한 — 시안 칸 아래 「N / M」 */
export const PROPOSAL_LIMITS = {
  title: 30,
  titleMin: 2,
  brandDescription: 300,
  achievement: 60,
  introduction: 100,
  consumerBenefit: 60,
  periodText: 30,
  sampleComposition: 40,
  memo: 500,
  /** 보내기 창 메시지 */
  message: 200,
} as const

export const REPLY_DAYS_OPTIONS: Array<{
  value: `${ProposalReplyDays}`
  label: string
}> = [
  { value: "7", label: "7일" },
  { value: "14", label: "14일" },
  { value: "30", label: "30일" },
  { value: "UNTIL_CLOSED", label: "링크를 닫을 때까지" },
]

export const SAMPLE_LABEL: Record<ProposalSampleType, string> = {
  BEFORE: "제안 수락 후",
  AFTER_CONFIRM: "계약 후",
  NONE: "없음",
}

/** 판매 방식 — 링크 · 문서에는 고른 이름만 적는다(AK-80 · AK-99) */
export const SALES_METHOD_LABEL: Record<ProposalSalesMethod, string> = {
  SHOWROOM: "쇼룸에서 판매",
  EXTERNAL_LINK: "공구 전용 링크로 판매",
}

/** 보낸 사람 상태 글자(P4 · P4a) */
export const RECIPIENT_STATUS_LABEL: Record<ProposalRecipientStatus, string> = {
  WAITING: "기다리는 중",
  ACCEPTED: "수락",
  REJECTED: "거절",
  EXPIRED: "기한 지남",
  CANCELED: "취소함",
}

/** 보낸 방법 글자(P4a) */
export const SEND_METHOD_LABEL: Record<ProposalSendMethod, string> = {
  CONNECTION_REQUEST: "연결 요청",
  THREAD: "스레드",
  PDF: "PDF",
  LINK: "링크",
  GUIDE_TEXT: "안내문",
  PUBLIC_LINK: "공용 링크",
}

/** 공구 기간 최저가 — 끌 수 없는 고정 줄(12.20 대표 · 계약서 제10조) */
export const LOWEST_PRICE_LINE = "공구 기간 최저가 보장"

/** 제안 링크 주소 — 서버 ProposalInviteUrls 기본값과 같다(미리보기 표시용) */
export const PROPOSAL_LINK_BASE = "studio.showroomz.co.kr/invite/"
