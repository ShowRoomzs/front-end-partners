import type {
  ProposalPostTiming,
  ProposalPricePublic,
  ProposalRecipientStatus,
  ProposalReplyDays,
  ProposalSampleType,
  ProposalSendMethod,
  ProposalTeaserTiming,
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
  brandDescription: 1000,
  /** 문서에는 앞 300자까지 */
  brandDescriptionInDocument: 300,
  achievement: 60,
  highlight: 30,
  highlightLines: 3,
  consumerBenefit: 60,
  sampleComposition: 40,
  emphasis: 100,
  mustInclude: 100,
  avoidExpressions: 100,
  memo: 500,
  /** 보내기 창 메시지 */
  message: 200,
  /** 공구 기간 3 ~ 30일 */
  periodMinDays: 3,
  periodMaxDays: 30,
  /** 시작일은 회신 기한 7일 뒤부터 */
  startAfterReplyDays: 7,
  rewardRateMax: 90,
  /** 계약은 공구 오픈 3일 전보다 늦게 잡을 수 없다(서명 기한) */
  contractMinDaysBeforeOpen: 3,
} as const

/** 진행 일정 자동 간격 */
export const SCHEDULE_DEFAULTS = {
  sampleDays: 3,
  draftDaysBeforeOpen: 4,
  contractDaysBeforeOpen: 3,
} as const

/** 예상 리워드 예시 판매 수(AA-6 「100개 팔면」) */
export const EXPECTED_REWARD_UNITS = 100

export const REPLY_DAYS_OPTIONS: Array<{
  value: `${ProposalReplyDays}`
  label: string
}> = [
  { value: "7", label: "7일" },
  { value: "14", label: "14일" },
  { value: "30", label: "30일" },
]

export const SAMPLE_LABEL: Record<ProposalSampleType, string> = {
  BEFORE: "먼저 보내 드려요",
  AFTER_CONFIRM: "공구 확정 뒤 보내요",
  NONE: "없음",
}

export const POST_TIMING_LABEL: Record<ProposalPostTiming, string> = {
  OPEN_DAY: "오픈 당일",
  DAY_BEFORE_OPEN: "오픈 하루 전",
  ANYTIME: "공구 기간 안에 자유롭게",
}

export const TEASER_LABEL: Record<ProposalTeaserTiming, string> = {
  TWO_DAYS_BEFORE: "오픈 2일 전",
  DAY_BEFORE: "오픈 하루 전",
}

export const PRICE_PUBLIC_LABEL: Record<ProposalPricePublic, string> = {
  ALLOWED: "게시물에 적어도 돼요",
  LINK_ONLY: "링크에서만 보여 주세요",
}

/** 문서 · 링크의 가격 공개 문장 */
export const PRICE_PUBLIC_DOC: Record<ProposalPricePublic, string> = {
  ALLOWED: "게시물에 공구가를 적어도 돼요",
  LINK_ONLY: "공구가는 링크에서만 보여 주세요",
}

/** 보낸 사람 상태 글자(P4 · P4a) */
export const RECIPIENT_STATUS_LABEL: Record<ProposalRecipientStatus, string> = {
  WAITING: "기다리는 중",
  LINK_OPENED: "링크 열림",
  APPLIED: "가입 신청함",
  ACCEPTED: "수락",
  REJECTED: "거절",
  EXPIRED: "기한 지남",
  CANCELED: "취소함",
}

/** 보낸 방법 글자(P4a) */
export const SEND_METHOD_LABEL: Record<ProposalSendMethod, string> = {
  CONNECTION_REQUEST: "연결 요청",
  THREAD: "대화방",
  PDF: "PDF",
  LINK: "링크",
  GUIDE_TEXT: "안내문",
  PUBLIC_LINK: "공용 링크",
}

/** 「기다리는 중」 탭에 드는 상태 — 링크 열림 · 가입 신청함 포함 */
export const WAITING_STATUSES: ReadonlyArray<ProposalRecipientStatus> = [
  "WAITING",
  "LINK_OPENED",
  "APPLIED",
]

/** 판매 방식 — 고정 문장 */
export const SALES_METHOD = {
  title: "쇼룸 링크로 판매",
  detail: "결제 · 주문 수집 · 교환 · 반품 응대는 브랜드가 해요",
} as const

/** 공구 기간 최저가 — 끌 수 없는 고정 줄(12.20 대표 · 계약서 제10조) */
export const LOWEST_PRICE_LINE = "공구 기간에는 이 가격이 가장 낮아요"

/** 제안 링크 · 문서 QR 주소 — 서버 ProposalInviteUrls 기본값과 같다(미리보기 표시용) */
export const PROPOSAL_LINK_BASE = "studio.showroomz.co.kr/invite/"
