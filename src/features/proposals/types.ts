import type { RewardOption } from "@/common/utils/unitRewardInput"

/**
 * 03a 제안(ui-partner-05c rev.9) · 요청서 AB절 「제안서」 · 1220 백엔드용 3장.
 *
 * 화면(P2 작성 카드 순서 = 문서 섹션 순서) 모양이다. 서버 모양(main 5fe54620 · `serverTypes.ts`)과는
 * `utils/serverMap.ts`가 오간다 — 칸 이름 · enum 값이 서버와 다른 곳은 거기서만 바꾼다.
 */

/** 회신 기한 — 보낸 날부터 7 · 14 · 30일(「없음」은 12.19에 지움 · 기한이 지나면 자동 마감) */
export type ProposalReplyDays = 7 | 14 | 30

/** 공구 기간 — 날짜 지정 / 일수만(날짜는 협의). 미리 골라져 있지 않다(null) */
export type ProposalPeriodType = "DATES" | "DAYS"

/** 샘플 — 먼저 보내 드려요 · 공구 확정 뒤 보내요 · 없음 */
export type ProposalSampleType = "BEFORE" | "AFTER_CONFIRM" | "NONE"

/** 게시 시점 — 오픈 당일 · 오픈 하루 전 · 공구 기간 안에 자유롭게 */
export type ProposalPostTiming = "OPEN_DAY" | "DAY_BEFORE_OPEN" | "ANYTIME"

/** 예고 스토리(선택) — 오픈 2일 전 · 오픈 하루 전 */
export type ProposalTeaserTiming = "TWO_DAYS_BEFORE" | "DAY_BEFORE"

/** 가격 공개 — 게시물에 적어도 돼요 · 링크에서만 보여 주세요 */
export type ProposalPricePublic = "ALLOWED" | "LINK_ONLY"

/** 상품 옵션 한 줄 — 상품 관리의 옵션 목록 그대로(옵션 공구가 = 공구가 + 옵션가) */
export interface ProposalItemOption extends RewardOption {
  /** 지워진 상품 · 옵션이면 null(서버에 보내지 않는다) */
  variantId: number | null
  /** 상품 관리에 등록한 이름 — 옵션 없는 상품은 이름 없는 한 줄(「」) */
  optionName: string
  /** 옵션가(대표 옵션은 0) */
  extraPrice: number
  representative: boolean
}

/** 제안 상품 한 개(최대 10개 · 계약 상품 한도와 같음) */
export interface ProposalItem {
  productId: number
  productName: string
  imageUrl: string | null
  /** 정가 — 상품 관리 값 */
  regularPrice: number
  /** 공구가 — 정가 이하 · 10원 단위 */
  groupBuyPrice: number | null
  /** 상품 소개 특장점 — 최대 3줄 · 30자 */
  highlights: Array<string>
  /** 옵션마다 1개당 리워드를 적는다 — 옵션 없는 상품도 한 줄이 있다 */
  options: Array<ProposalItemOption>
}

/** 진행 일정 간격 — 바꾸지 않았으면 null(자동 간격) */
export interface ProposalScheduleOverrides {
  /** 샘플 발송 = 회신 뒤 N일(샘플 「공구 확정 뒤」면 계약 뒤 N일) · 자동 3 */
  sampleDays: number | null
  /** 콘텐츠 초안 공유 = 오픈 N일 전 · 자동 4 */
  draftDaysBeforeOpen: number | null
  /** 계약 = 오픈 N일 전 · 자동 3 · 3 미만 불가(서명 기한) */
  contractDaysBeforeOpen: number | null
}

/** 콘텐츠 가이드(6) */
export interface ProposalContentGuide {
  feedCount: number
  reelsCount: number
  storyCount: number
  postTiming: ProposalPostTiming
  teaserTiming: ProposalTeaserTiming | null
  /** 게시 유지(공구 종료 후) — null = 정하지 않음 */
  retentionDays: 30 | 60 | 90 | null
  emphasis: string | null
  mustInclude: string | null
  /** 사전 검수 */
  preReview: boolean
  /** 초안 수정 요청 횟수 — null = 정하지 않음 */
  revisionCount: 1 | 2 | null
  avoidExpressions: string | null
  pricePublic: ProposalPricePublic
  secondaryUse: boolean
  secondaryUseMonths: number | null
}

/** 배송(7) — 기본정보 관리 배송 설정에서 가져온 읽기 전용 값 */
export interface ProposalShipping {
  /** 「무료 · 제주 · 도서산간 3,000원 추가」 */
  feeLabel: string
  /** 공구 종료 후 N영업일 이내 — 배송 설정에 없으면 null(줄째 빠짐) */
  dispatchBusinessDays: number | null
}

/** 브랜드 소개(1) — 기본정보 관리 > 계정의 브랜드 프로필과 같은 값(`Market.marketDescription`) */
export interface ProposalBrand {
  brandName: string
  imageUrl: string | null
  siteUrl: string | null
  /** 소개 — 1,000자 · 문서에는 앞 300자 · 고치면 프로필도 바뀜 */
  description: string
}

/**
 * 제안서 내용 — 작성 화면(P2)의 카드 9개. 보낸 제안서는 이 값의 **보낸 때 사본**이다.
 */
export interface ProposalContent {
  /** 제안서 정보 */
  title: string
  replyDays: ProposalReplyDays
  managerName: string
  managerEmail: string
  managerPhone: string | null
  showManagerPhone: boolean
  /** 1 브랜드 소개 */
  brand: ProposalBrand
  /** 대표 실적(선택 · 60자) */
  achievement: string | null
  /** 2 · 3 상품 소개 · 상품 · 공구가 */
  items: Array<ProposalItem>
  /** 공구가 · 리워드는 협의할 수 있어요 */
  negotiable: boolean
  /** 소비자 혜택(선택 · 60자) */
  consumerBenefit: string | null
  /** 4 진행 조건 — 원고료(고정 지급). 0 = 「없음」 · null = 아직 안 적음(AK-113) */
  fixedFee: number | null
  periodType: ProposalPeriodType | null
  /** 날짜 지정일 때 — yyyy-MM-dd */
  startDate: string | null
  endDate: string | null
  /** 일수만일 때 */
  periodDays: number | null
  periodNegotiable: boolean
  sampleType: ProposalSampleType | null
  /** 샘플 구성(선택 · 40자) */
  sampleComposition: string | null
  /** 5 진행 일정 */
  schedule: ProposalScheduleOverrides
  /** 6 콘텐츠 가이드 */
  contentGuide: ProposalContentGuide
  /** 7 배송 */
  shipping: ProposalShipping
  /** 준비 수량(선택) */
  preparedQuantity: number | null
  /** 8 메모(비고) — 500자 · PDF에는 들어가지 않음(1220 프론트엔드용 2장) */
  memo: string | null
}

/** 사람별 상태 7종(AB절) — 수락 뒤로는 바꾸지 않는다 */
export type ProposalRecipientStatus =
  | "WAITING"
  | "LINK_OPENED"
  | "APPLIED"
  | "ACCEPTED"
  | "REJECTED"
  | "EXPIRED"
  | "CANCELED"

/** 보낸 방법 — 연결 요청 / 스레드(이미 연결된 사람) / PDF / 링크 / 안내문 / 공용 링크 */
export type ProposalSendMethod =
  | "CONNECTION_REQUEST"
  | "THREAD"
  | "PDF"
  | "LINK"
  | "GUIDE_TEXT"
  | "PUBLIC_LINK"

/** P1 목록 한 줄 · 연결 요청 창의 제안서 고르기 한 줄 */
export interface ProposalListItem {
  proposalId: number
  title: string
  productCount: number
  /** 제안 상품 썸네일(앞에서부터) */
  productThumbnails: Array<string | null>
  acceptedCount: number
  rejectedCount: number
  /** 「기간 지남」 — 서버 `sendability.code`가 OK가 아닌 제안서(오늘 보낼 수 없음) */
  periodExpired: boolean
  updatedAt: string
}

/** 보낸 사람 한 줄(P4 · P4a) — 한 사람 = 한 줄 */
export interface ProposalRecipient {
  recipientId: number
  /** 입점 인플루언서 — 미가입이면 null(링크로 가입한 뒤엔 채워짐) */
  creatorId: number | null
  showroomName: string | null
  /** 미가입 = 인스타그램 아이디(@ · 대문자 · 앞뒤 빈칸 정리한 값) */
  instagramHandle: string | null
  profileImageUrl: string | null
  registered: boolean
  method: ProposalSendMethod
  /** 처음 보낸 날 */
  sentAt: string
  status: ProposalRecipientStatus
  /** 수락 · 거절 · 기한 지남 · 취소한 날 */
  decidedAt: string | null
  /** 수락한 사람의 스레드 — [스레드 열기] */
  threadId: number | null
  /** 탈퇴한 쇼룸 */
  withdrawn: boolean
  /** 공용 링크에서 수락하며 남긴 연락처(「공구 전용 링크로 판매」) — 없으면 null */
  contact: ProposalRecipientContact | null
}

export interface ProposalRecipientContact {
  /** 적은 이름 */
  name: string
  phone: string
  instagramHandle: string | null
}

/** 공용 링크(미가입 · 받는 사람을 비우고 보낸 링크) — [공용 링크 닫기] */
export interface ProposalPublicLink {
  open: boolean
  /** 공용 링크로 들어온 가입 신청 */
  appliedCount: number
  /** 닫은 때 — 「MM.DD에 닫았어요」 */
  closedAt: string | null
  /** 회신 마감(AK-125) — 아직 복사하지 않았거나 「링크를 닫을 때까지」면 null */
  replyDeadlineAt: string | null
  /** 마감이 지났다 — [링크 복사]를 누르면 같은 링크가 새 날짜로 다시 열린다 */
  expired: boolean
}

/** 오늘 보낼 수 있는가 — 서버 판정(`ProposalSendability`) */
export interface ProposalSendability {
  code: "OK" | "PERIOD_PASSED" | "DEADLINE_AFTER_START" | "ITEMS_INVALID"
  /** 오늘 보내면 회신 기한 날짜(KST · yyyy-MM-dd) */
  replyDeadlineDate: string | null
  invalidItems: Array<{ productId: number; name: string; reason: string }>
}

/** P2 · P4 작성 화면이 읽는 제안서 하나 */
export interface ProposalDetail {
  proposalId: number
  /** 고칠 때 그대로 보낸다(다르면 409 PROPOSAL_VERSION_CONFLICT) */
  version: number
  content: ProposalContent
  /** 읽은 때의 브랜드 소개 해시 — 소개를 고쳐 저장할 때 함께 보낸다 */
  brandIntroHash: string
  createdAt: string
  updatedAt: string
  /** 최근 보낸 순 앞 8명 */
  recipients: Array<ProposalRecipient>
  /** 보낸 사람 전체 수 */
  recipientCount: number
  /** 수락 · 거절(사람 기준) */
  stats: { accepted: number; rejected: number }
  /** 답을 기다리는 사람 수 — 수정하면 이 사람들의 제안서도 함께 바뀐다(AK-121) */
  waitingCount: number
  sendability: ProposalSendability
  publicLink: ProposalPublicLink | null
}

/** 제안 상품으로 고를 수 있는 진열 상품(상품 관리) */
export interface ProposalProductOption {
  productId: number
  productName: string
  imageUrl: string | null
  regularPrice: number
  options: Array<ProposalItemOption>
}

/** 새 제안서 초안 재료 — 계정 · 브랜드 프로필 · 배송 설정 · 진열 상품 */
export interface ProposalFormSources {
  brand: ProposalBrand
  /** 지금 브랜드 소개 해시 */
  brandIntroHash: string
  managerName: string
  managerEmail: string
  managerPhone: string | null
  shipping: ProposalShipping
  products: Array<ProposalProductOption>
  /** 「초안을 채워 드려요」(P1a) — 서버가 만든 초안(진열 상위 3개 상품 · 기본값) */
  draft: ProposalContent
  /** 지금 살아 있는 제안서 수 · 한도 */
  liveCount: number
  limit: number
}

/** 미가입 탭 보내는 방법 */
export type ProposalExternalMethod = "PDF" | "LINK" | "GUIDE_TEXT"
