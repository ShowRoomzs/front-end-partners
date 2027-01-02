/**
 * 03a 제안(ui-partner-05c rev.9) · 요청서 AB절 「제안서」 · 1230 프론트엔드용 2 ~ 4장.
 *
 * 화면(P2 작성 카드 순서 = 문서 섹션 순서) 모양이다. 서버 모양(main 83b9d196 · `serverTypes.ts`)과는
 * `utils/serverMap.ts`가 오간다 — 칸 이름 · enum 값이 서버와 다른 곳은 거기서만 바꾼다.
 */

/**
 * 회신 기한 — 보낸 날부터 7 · 14 · 30일(지나면 자동 마감) · 「링크를 닫을 때까지」(AK-89 · 공용 링크를 닫으면 함께 마감)
 */
export type ProposalReplyDays = 7 | 14 | 30 | "UNTIL_CLOSED"

/** 샘플 제공(AK-90) — 제안 수락 후 · 계약 후 · 없음 */
export type ProposalSampleType = "BEFORE" | "AFTER_CONFIRM" | "NONE"

/** 판매 방식(AK-80) — 쇼룸에서 판매 · 공구 전용 링크로 판매(수락까지만 · 계약이 없다) */
export type ProposalSaleMethod = "SHOWROOM" | "EXTERNAL_LINK"

/** 상품 옵션 한 줄 — 상품 관리의 옵션 목록 그대로(옵션 공구가 = 공구가 + 옵션가) */
export interface ProposalItemOption {
  /** 지워진 상품 · 옵션이면 null(서버에 보내지 않는다) */
  variantId: number | null
  /** 상품 관리에 등록한 이름 — 옵션 없는 상품은 이름 없는 한 줄(「」) */
  optionName: string
  /** 옵션가(대표 옵션은 0) */
  extraPrice: number
  representative: boolean
  /** 1개당 리워드(원) — 10원 단위 · 옵션 판매가의 90%까지. 아직 적지 않았으면 null */
  unitReward: number | null
  /** 직접 적었거나 저장된 금액 — 기본 옵션을 적어도 다시 채우지 않는다(작성 화면에서만 쓴다) */
  rewardManual: boolean
}

/** 제안 상품 한 개(최대 10개 · 계약 상품 한도와 같음) */
export interface ProposalItem {
  /** 아직 상품을 고르지 않은 줄이면 null */
  productId: number | null
  productName: string
  imageUrl: string | null
  /** 정가 — 상품 관리 값 */
  regularPrice: number
  /** 공구가 — 정가 이하 · 10원 단위 */
  groupBuyPrice: number | null
  /** 상품 소개(선택 · 100자 · 줄바꿈 가능) */
  introduction: string
  /** 옵션 없는 상품도 이름 없는 한 줄이 있다 */
  options: Array<ProposalItemOption>
}

/** 배송(4) — 기본정보 관리 배송 설정에서 가져온 읽기 전용 값 */
export interface ProposalShipping {
  /** 「무료 · 제주 · 도서산간 3,000원 추가」 */
  feeLabel: string
  /** 공구 종료 후 N영업일 이내 — 배송 설정에 없으면 null(줄째 빠짐) */
  dispatchBusinessDays: number | null
}

/** 브랜드 소개(1) — 이름 · 사진 · 채널은 브랜드 프로필 값, 소개는 제안서마다 따로 저장한다(AK-79) */
export interface ProposalBrand {
  brandName: string
  imageUrl: string | null
  siteUrl: string | null
  /** 공식 채널을 누르면 열 주소 — 웹 주소가 아니면 null */
  siteHref: string | null
  /** 소개 — 300자. 새 제안서를 열 때만 프로필에서 가져온다 */
  description: string
}

/**
 * 제안서 내용 — 작성 화면(P2)의 카드 6개. 보낸 제안서는 이 값의 **보낸 때 사본**이다.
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
  /** 2 상품 · 공구가 */
  items: Array<ProposalItem>
  /** 공구가 · 리워드는 협의할 수 있어요 */
  negotiable: boolean
  /** 소비자 혜택(선택 · 60자) */
  consumerBenefit: string | null
  /** 3 진행 조건 — 원고료(고정 지급). 0 = 「없음」 · null = 아직 안 적음(AK-113) */
  fixedFee: number | null
  /** 희망 공구 기간 — 직접 적는 글(30자 · AK-69) */
  periodText: string
  periodNegotiable: boolean
  sampleType: ProposalSampleType | null
  /** 샘플 구성(선택 · 40자) */
  sampleComposition: string | null
  /** 샘플 비용(배송비 포함) — 0 = 무료 · null = 유료인데 아직 안 적음(AK-90) */
  sampleFee: number | null
  saleMethod: ProposalSaleMethod
  /** 4 배송 */
  shipping: ProposalShipping
  /** 준비 수량(선택) */
  preparedQuantity: number | null
  /** 5 비고 — 500자 */
  memo: string | null
}

/** 사람별 상태(AB절) — 수락 뒤로는 바꾸지 않는다 */
export type ProposalRecipientStatus =
  | "WAITING"
  | "ACCEPTED"
  | "REJECTED"
  | "EXPIRED"
  | "CANCELED"

/** 보낸 방법 — PDF · 링크 · 안내문은 예전에 받는 사람을 넣어 보낸 기록에만 있다(AK-72 · AK-86) */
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
  updatedAt: string
}

/** 보낸 사람 한 줄(P4 · P4a) — 한 사람 = 한 줄 */
export interface ProposalRecipient {
  /** 목록 키 — 보낸 건 · 연락처는 번호가 겹칠 수 있어 글자로 가른다 */
  key: string
  /** 공용 링크에서 수락하며 연락처를 남긴 사람 — [연락처 보기] */
  contactId: number | null
  /** 쇼룸이 있는 사람 — 연락처만 남긴 사람은 null */
  creatorId: number | null
  showroomName: string | null
  instagramHandle: string | null
  /** 연락처를 남긴 사람만 — 「010-1234-5678」 */
  phone: string | null
  profileImageUrl: string | null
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
}

/** 공용 링크에서 수락하며 남긴 연락처(「공구 전용 링크로 판매」) — 창을 열 때만 읽는다 */
export interface ProposalContact {
  /** 적은 이름 */
  name: string
  phone: string
  instagramHandle: string | null
  acceptedAt: string
  /** 보관 기한 — 남긴 날부터 6개월 뒤 자동으로 지운다 */
  purgeAt: string
}

/** 공용 링크 — 제안서마다 하나. 숫자는 닫은 링크와 새 링크를 합친 수(AK-86) */
export interface ProposalPublicLink {
  open: boolean
  /** 연 사람 · 가입 신청 · 거절 */
  openedCount: number
  appliedCount: number
  declinedCount: number
  /** 지금 닫으면 함께 마감되는 사람 수 — 「링크를 닫을 때까지」로 보내 기다리는 사람(AK-88) */
  closingCount: number
  /** 닫은 때 — 「MM.DD에 닫았어요」 */
  closedAt: string | null
  /** 회신 마감(AK-125) — 아직 복사하지 않았거나 「링크를 닫을 때까지」면 null */
  replyDeadlineAt: string | null
  /** 마감이 지났다 — [링크 복사]를 누르면 같은 링크가 새 날짜로 다시 열린다 */
  expired: boolean
}

/** 보낼 수 없는 까닭 — 서버 `ProposalItemRules` */
export type ProposalInvalidReason =
  | "NOT_DISPLAYED"
  | "PRICE_ABOVE_REGULAR"
  | "PRODUCT_NOT_FOUND"
  | "REWARD_REQUIRED"
  | "REWARD_UNIT"
  | "REWARD_OUT_OF_RANGE"

/** 오늘 보낼 수 있는가 — 서버 판정(`ProposalSendability`) */
export interface ProposalSendability {
  /** 상품이 내려갔거나 정가 · 옵션이 바뀌어 공구가 · 리워드가 맞지 않으면 못 보낸다(공구 기간 검사는 없앰 · AK-70) */
  code: "OK" | "ITEMS_INVALID"
  invalidItems: Array<{
    productId: number
    name: string
    reason: ProposalInvalidReason
  }>
}

/** P2 · P4 작성 화면이 읽는 제안서 하나 */
export interface ProposalDetail {
  proposalId: number
  /** 고칠 때 그대로 보낸다(다르면 409 PROPOSAL_VERSION_CONFLICT) */
  version: number
  content: ProposalContent
  createdAt: string
  updatedAt: string
  /** 최근 보낸 순(오른쪽 칸은 앞 5명) */
  recipients: Array<ProposalRecipient>
  /** 보낸 사람 전체 수 */
  recipientCount: number
  /** 수락 · 거절(사람 기준) */
  stats: { accepted: number; rejected: number }
  /** 답을 기다리는 사람 — 수정해 저장하면 이 사람들이 받은 내용도 바뀐다(P4i) */
  waitingCount: number
  /** 열린 공용 링크가 있다 — 수정해 저장하면 링크 내용도 바뀐다(P4i) */
  hasOpenPublicLink: boolean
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

/** 작성 재료 — 진열 상품 · 새 제안서의 처음 값 */
export interface ProposalFormSources {
  products: Array<ProposalProductOption>
  /** 새 제안서의 처음 값 — 담당자 · 브랜드 소개 · 배송만 채워져 있다(AK-73) */
  draft: ProposalContent
  /** 지금 살아 있는 제안서 수 · 한도 */
  liveCount: number
  limit: number
  /** 「공구 전용 링크로 판매」를 고를 수 있다 */
  externalLinkAvailable: boolean
}

/** 미가입 탭에서 복사하는 것 */
export type ProposalExternalMethod = "LINK" | "GUIDE_TEXT"
