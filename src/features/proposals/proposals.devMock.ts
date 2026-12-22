/**
 * 03a 제안 DEV 목업 — 서버 제안서 API가 없어(main 835c5a2e · feat/add e5b3b2c5) 개발 서버에서만 쓴다.
 * 모듈 수준 저장소라 새로고침 전까지 유지된다. 배포 번들에는 들어가지 않는다
 * (`proposalService`가 `import.meta.env.DEV`일 때만 동적 import · 라우트도 DEV에서만 lazy).
 * 예시 값은 시안 ui-partner-05c rev.9 그대로.
 */
import {
  PROPOSAL_MAX_COUNT,
  WAITING_STATUSES,
} from "@/features/proposals/constants"
import { sendBlockReason } from "@/features/proposals/utils/period"
import type {
  ProposalContent,
  ProposalDetail,
  ProposalFormSources,
  ProposalListItem,
  ProposalProductOption,
  ProposalRecipient,
  ProposalRecipientStatus,
  ProposalSendMethod,
} from "@/features/proposals/types"
import dayjs from "dayjs"

const iso = (date: string) => dayjs(date).toISOString()

const PRODUCTS: Array<ProposalProductOption> = [
  {
    productId: 101,
    productName: "수분 크림 60ml",
    imageUrl: null,
    regularPrice: 28000,
    options: [
      { optionName: "단품", extraPrice: 0, representative: true },
      { optionName: "2개 세트", extraPrice: 26000, representative: false },
      { optionName: "3개 세트", extraPrice: 51000, representative: false },
      { optionName: "기획 세트", extraPrice: 8000, representative: false },
      { optionName: "대용량 100ml", extraPrice: 12000, representative: false },
    ],
  },
  {
    productId: 102,
    productName: "글로우 세럼 50ml",
    imageUrl: null,
    regularPrice: 32000,
    options: [{ optionName: "단품", extraPrice: 0, representative: true }],
  },
  {
    productId: 103,
    productName: "클렌징 폼 150ml",
    imageUrl: null,
    regularPrice: 16000,
    options: [],
  },
  ...[
    ["수분 토너 200ml", 24000],
    ["선 에센스 50ml", 22000],
    ["립 밤 10g", 9000],
    ["핸드 크림 50ml", 12000],
    ["바디 로션 300ml", 26000],
    ["아이 크림 15ml", 34000],
    ["미스트 100ml", 15000],
    ["클렌징 오일 150ml", 21000],
  ].map(([name, price], index) => ({
    productId: 104 + index,
    productName: name as string,
    imageUrl: null,
    regularPrice: price as number,
    options: [],
  })),
]

const SOURCES: ProposalFormSources = {
  brand: {
    brandName: "○○ 브랜드",
    imageUrl: null,
    siteUrl: "oobrand.co.kr",
    description:
      "건성·민감 피부를 위한 보습 스킨케어 브랜드예요. 피부 장벽 성분을 중심으로 순한 제품을 만들고, 전 제품 피부 자극 테스트를 마쳤어요.",
  },
  managerName: "김○○",
  managerEmail: "md@oobrand.co.kr",
  managerPhone: "010-0000-0000",
  shipping: {
    feeLabel: "무료 · 제주 · 도서산간 3,000원 추가",
    dispatchBusinessDays: 3,
  },
  products: PRODUCTS,
}

const product = (id: number) => PRODUCTS.find(p => p.productId === id)!

function itemOf(
  id: number,
  groupBuyPrice: number,
  rewardRate: number,
  highlights: Array<string>
) {
  const p = product(id)
  return {
    productId: p.productId,
    productName: p.productName,
    imageUrl: p.imageUrl,
    regularPrice: p.regularPrice,
    groupBuyPrice,
    rewardRate,
    highlights,
    options: p.options.map(option => ({ ...option })),
  }
}

/** 시안 P4 · 문서 견본 v0.7의 「겨울 보습 라인 공구 제안」 */
function winterContent(): ProposalContent {
  return {
    title: "겨울 보습 라인 공구 제안",
    replyDays: 14,
    managerName: SOURCES.managerName,
    managerEmail: SOURCES.managerEmail,
    managerPhone: SOURCES.managerPhone,
    showManagerPhone: true,
    brand: { ...SOURCES.brand },
    achievement: "누적 판매 12만 개 · 재구매율 38%",
    items: [
      itemOf(101, 22400, 15, [
        "세라마이드 5종 보습 크림",
        "하루 종일 당김 없는 사용감",
        "피부 자극 테스트 완료",
      ]),
      itemOf(102, 25600, 15, [
        "세안 직후 한 방울로 끝나는 광채 세럼",
        "끈적임 없이 빠르게 흡수",
      ]),
      itemOf(103, 13600, 12, ["약산성 · 세안 뒤 당김 없음"]),
    ],
    negotiable: true,
    consumerBenefit: "2만원 이상 구매 시 미니 토너 증정",
    fixedFee: 300000,
    periodType: "DATES",
    startDate: "2027-01-12",
    endDate: "2027-01-18",
    periodDays: null,
    periodNegotiable: true,
    sampleType: "BEFORE",
    sampleComposition: "수분 크림 60ml 본품 1개",
    schedule: {
      sampleDays: null,
      draftDaysBeforeOpen: null,
      contractDaysBeforeOpen: null,
    },
    contentGuide: {
      feedCount: 0,
      reelsCount: 1,
      storyCount: 2,
      postTiming: "OPEN_DAY",
      teaserTiming: "TWO_DAYS_BEFORE",
      retentionDays: 30,
      emphasis: "세안 직후 바르는 루틴, 건조한 날 전후 비교",
      mustInclude: "@oobrand 계정 태그 · #○○브랜드 #겨울보습",
      preReview: true,
      revisionCount: 1,
      avoidExpressions: "「아토피 개선」 「여드름 치료」",
      pricePublic: "ALLOWED",
      secondaryUse: true,
      secondaryUseMonths: 6,
    },
    shipping: { ...SOURCES.shipping },
    preparedQuantity: 500,
    memo: "수량이 더 필요하면 말씀해 주세요. 추가 입고 일정을 맞춰 드릴게요.",
  }
}

function withChanges(
  base: ProposalContent,
  changes: Partial<ProposalContent>
): ProposalContent {
  return { ...base, ...changes }
}

let seq = 1
const recipient = (
  partial: Omit<ProposalRecipient, "recipientId" | "decidedAt" | "threadId"> &
    Partial<Pick<ProposalRecipient, "decidedAt" | "threadId">>
): ProposalRecipient => ({
  recipientId: seq++,
  decidedAt: null,
  threadId: null,
  ...partial,
})

const WINTER_RECIPIENTS: Array<ProposalRecipient> = [
  recipient({
    creatorId: null,
    showroomName: null,
    instagramHandle: "daily.yuna",
    profileImageUrl: null,
    registered: false,
    method: "LINK",
    sentAt: iso("2026-12-12T10:00:00"),
    status: "APPLIED",
  }),
  recipient({
    creatorId: 9001,
    showroomName: "코스메 라온",
    instagramHandle: null,
    profileImageUrl: null,
    registered: true,
    method: "CONNECTION_REQUEST",
    sentAt: iso("2026-12-11T10:00:00"),
    status: "WAITING",
  }),
  recipient({
    creatorId: 9002,
    showroomName: "글로우 지민",
    instagramHandle: null,
    profileImageUrl: null,
    registered: true,
    method: "THREAD",
    sentAt: iso("2026-12-10T10:00:00"),
    status: "ACCEPTED",
    decidedAt: iso("2026-12-11T10:00:00"),
    threadId: 1,
  }),
  recipient({
    creatorId: 9003,
    showroomName: "뷰티 소연",
    instagramHandle: null,
    profileImageUrl: null,
    registered: true,
    method: "CONNECTION_REQUEST",
    sentAt: iso("2026-12-09T10:00:00"),
    status: "WAITING",
  }),
  recipient({
    creatorId: null,
    showroomName: null,
    instagramHandle: "mint.haru",
    profileImageUrl: null,
    registered: false,
    method: "GUIDE_TEXT",
    sentAt: iso("2026-12-08T10:00:00"),
    status: "LINK_OPENED",
  }),
  recipient({
    creatorId: 9004,
    showroomName: "민트하루",
    instagramHandle: null,
    profileImageUrl: null,
    registered: true,
    method: "CONNECTION_REQUEST",
    sentAt: iso("2026-12-07T10:00:00"),
    status: "REJECTED",
    decidedAt: iso("2026-12-08T10:00:00"),
  }),
  recipient({
    creatorId: 9005,
    showroomName: "데일리 하린",
    instagramHandle: null,
    profileImageUrl: null,
    registered: true,
    method: "CONNECTION_REQUEST",
    sentAt: iso("2026-12-06T10:00:00"),
    status: "ACCEPTED",
    decidedAt: iso("2026-12-08T10:00:00"),
    threadId: 2,
  }),
  recipient({
    creatorId: 9006,
    showroomName: "무드 세아",
    instagramHandle: null,
    profileImageUrl: null,
    registered: true,
    method: "THREAD",
    sentAt: iso("2026-12-04T10:00:00"),
    status: "ACCEPTED",
    decidedAt: iso("2026-12-05T10:00:00"),
    threadId: 3,
  }),
  recipient({
    creatorId: null,
    showroomName: null,
    instagramHandle: "glow.mina",
    profileImageUrl: null,
    registered: false,
    method: "PDF",
    sentAt: iso("2026-12-03T10:00:00"),
    status: "REJECTED",
    decidedAt: iso("2026-12-05T10:00:00"),
  }),
  recipient({
    creatorId: 9007,
    showroomName: "한빛스킨",
    instagramHandle: null,
    profileImageUrl: null,
    registered: true,
    method: "PUBLIC_LINK",
    sentAt: iso("2026-12-02T10:00:00"),
    status: "ACCEPTED",
    decidedAt: iso("2026-12-07T10:00:00"),
    threadId: null,
  }),
  recipient({
    creatorId: null,
    showroomName: null,
    instagramHandle: "soap.note",
    profileImageUrl: null,
    registered: false,
    method: "PDF",
    sentAt: iso("2026-11-21T10:00:00"),
    status: "EXPIRED",
  }),
  recipient({
    creatorId: 9008,
    showroomName: "루나데이",
    instagramHandle: null,
    profileImageUrl: null,
    registered: true,
    method: "CONNECTION_REQUEST",
    sentAt: iso("2026-11-17T10:00:00"),
    status: "CANCELED",
    decidedAt: iso("2026-11-19T10:00:00"),
  }),
]

const store: Array<ProposalDetail> = [
  {
    proposalId: 1,
    content: winterContent(),
    createdAt: iso("2026-12-01T10:00:00"),
    updatedAt: iso("2026-12-11T10:00:00"),
    recipients: WINTER_RECIPIENTS,
    publicLink: { open: true, appliedCount: 1 },
  },
  {
    proposalId: 2,
    content: withChanges(winterContent(), {
      title: "글로우 세럼 단독 공구 제안",
      items: [winterContent().items[1]],
      fixedFee: null,
      startDate: "2027-01-20",
      endDate: "2027-01-26",
      memo: null,
    }),
    createdAt: iso("2026-12-05T10:00:00"),
    updatedAt: iso("2026-12-13T10:00:00"),
    recipients: [
      recipient({
        creatorId: 9002,
        showroomName: "글로우 지민",
        instagramHandle: null,
        profileImageUrl: null,
        registered: true,
        method: "THREAD",
        sentAt: iso("2026-12-13T10:00:00"),
        status: "ACCEPTED",
        decidedAt: iso("2026-12-15T10:00:00"),
        threadId: 1,
      }),
      recipient({
        creatorId: 9004,
        showroomName: "민트하루",
        instagramHandle: null,
        profileImageUrl: null,
        registered: true,
        method: "CONNECTION_REQUEST",
        sentAt: iso("2026-12-13T10:00:00"),
        status: "REJECTED",
        decidedAt: iso("2026-12-14T10:00:00"),
      }),
    ],
    publicLink: null,
  },
  {
    proposalId: 3,
    content: withChanges(winterContent(), {
      title: "신제품 토너 첫 공구 제안",
      items: [itemOf(104, 19200, 13, ["약산성 수분 토너"])],
      startDate: "2027-02-02",
      endDate: "2027-02-08",
      memo: null,
    }),
    createdAt: iso("2026-12-02T10:00:00"),
    updatedAt: iso("2026-12-02T10:00:00"),
    recipients: [],
    publicLink: null,
  },
  {
    proposalId: 4,
    content: withChanges(winterContent(), {
      title: "가을 진정 라인 공구 제안",
      startDate: "2026-11-02",
      endDate: "2026-11-08",
    }),
    createdAt: iso("2026-10-01T10:00:00"),
    updatedAt: iso("2026-10-20T10:00:00"),
    recipients: [
      recipient({
        creatorId: 9002,
        showroomName: "글로우 지민",
        instagramHandle: null,
        profileImageUrl: null,
        registered: true,
        method: "THREAD",
        sentAt: iso("2026-10-12T10:00:00"),
        status: "ACCEPTED",
        decidedAt: iso("2026-10-13T10:00:00"),
        threadId: 1,
      }),
      recipient({
        creatorId: 9005,
        showroomName: "데일리 하린",
        instagramHandle: null,
        profileImageUrl: null,
        registered: true,
        method: "CONNECTION_REQUEST",
        sentAt: iso("2026-10-11T10:00:00"),
        status: "ACCEPTED",
        decidedAt: iso("2026-10-13T10:00:00"),
        threadId: 2,
      }),
      recipient({
        creatorId: 9006,
        showroomName: "무드 세아",
        instagramHandle: null,
        profileImageUrl: null,
        registered: true,
        method: "THREAD",
        sentAt: iso("2026-10-10T10:00:00"),
        status: "ACCEPTED",
        decidedAt: iso("2026-10-12T10:00:00"),
        threadId: 3,
      }),
      recipient({
        creatorId: 9003,
        showroomName: "뷰티 소연",
        instagramHandle: null,
        profileImageUrl: null,
        registered: true,
        method: "CONNECTION_REQUEST",
        sentAt: iso("2026-10-09T10:00:00"),
        status: "REJECTED",
        decidedAt: iso("2026-10-10T10:00:00"),
      }),
    ],
    publicLink: null,
  },
]
let nextId = 5

const clone = <T>(value: T): T => structuredClone(value)

function toListItem(detail: ProposalDetail): ProposalListItem {
  const count = (statuses: ReadonlyArray<ProposalRecipientStatus>) =>
    detail.recipients.filter(r => statuses.includes(r.status)).length
  return {
    proposalId: detail.proposalId,
    title: detail.content.title,
    productCount: detail.content.items.length,
    productThumbnails: detail.content.items.map(item => item.imageUrl),
    acceptedCount: count(["ACCEPTED"]),
    rejectedCount: count(["REJECTED"]),
    waitingCount: count(WAITING_STATUSES),
    periodExpired: sendBlockReason(detail.content) !== null,
    updatedAt: detail.updatedAt,
  }
}

const find = (proposalId: number) =>
  store.find(detail => detail.proposalId === proposalId)

/* ── connections가 쓰는 계약(이름 바꾸지 말 것) ── */

/** 수정일 최근 순 */
export function listDevProposals(): Array<ProposalListItem> {
  return [...store]
    .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt))
    .map(toListItem)
}

export function getDevProposalContent(
  proposalId: number
): ProposalContent | null {
  const detail = find(proposalId)
  return detail ? clone(detail.content) : null
}

/** 한 사람 = 한 줄 — 같은 사람이면 보낸 방법만 갱신(보낸 날은 처음 날) · 상태는 기다리는 중으로 */
export function recordDevRecipient(input: {
  proposalId: number
  creatorId: number | null
  showroomName: string | null
  instagramHandle?: string | null
  profileImageUrl: string | null
  method: ProposalSendMethod
  threadId?: number | null
}): void {
  const detail = find(input.proposalId)
  if (!detail) return
  const handle = input.instagramHandle ?? null
  const existing = detail.recipients.find(r =>
    input.creatorId !== null
      ? r.creatorId === input.creatorId
      : handle !== null && r.instagramHandle === handle
  )
  if (existing) {
    existing.method = input.method
    existing.status = "WAITING"
    existing.decidedAt = null
    if (input.threadId !== undefined) existing.threadId = input.threadId
    // 최근 보낸 순 — 다시 보낸 사람은 맨 위로
    detail.recipients = [
      existing,
      ...detail.recipients.filter(r => r !== existing),
    ]
    return
  }
  detail.recipients.unshift({
    recipientId: seq++,
    creatorId: input.creatorId,
    showroomName: input.showroomName,
    instagramHandle: handle,
    profileImageUrl: input.profileImageUrl,
    registered: input.creatorId !== null,
    method: input.method,
    sentAt: new Date().toISOString(),
    status: "WAITING",
    decidedAt: null,
    threadId: input.threadId ?? null,
  })
}

export function updateDevRecipientStatus(
  proposalId: number,
  creatorId: number,
  status: ProposalRecipientStatus
): void {
  const target = find(proposalId)?.recipients.find(
    r => r.creatorId === creatorId
  )
  if (!target) return
  // 수락 뒤로는 상태를 바꾸지 않는다
  if (target.status === "ACCEPTED") return
  target.status = status
  target.decidedAt = WAITING_STATUSES.includes(status)
    ? null
    : new Date().toISOString()
}

/* ── 03a 화면용 ── */

export function mockSources(): ProposalFormSources {
  return clone(SOURCES)
}

export function mockGetDetail(proposalId: number): ProposalDetail {
  const detail = find(proposalId)
  if (!detail) throw new Error("제안서를 찾을 수 없어요")
  return clone(detail)
}

export function mockCreate(content: ProposalContent): ProposalDetail {
  if (store.length >= PROPOSAL_MAX_COUNT)
    throw new Error("제안서는 10개까지 만들 수 있어요")
  const now = new Date().toISOString()
  const detail: ProposalDetail = {
    proposalId: nextId++,
    content: clone(content),
    createdAt: now,
    updatedAt: now,
    recipients: [],
    publicLink: null,
  }
  store.push(detail)
  // 브랜드 소개 = 브랜드 프로필 소개 — 고치면 다른 제안서의 원본 값도 같이 바뀐다
  syncBrandDescription(content.brand.description)
  return clone(detail)
}

export function mockUpdate(
  proposalId: number,
  content: ProposalContent
): ProposalDetail {
  const detail = find(proposalId)
  if (!detail) throw new Error("제안서를 찾을 수 없어요")
  detail.content = clone(content)
  detail.updatedAt = new Date().toISOString()
  syncBrandDescription(content.brand.description)
  return clone(detail)
}

function syncBrandDescription(description: string) {
  SOURCES.brand.description = description
  store.forEach(detail => {
    detail.content.brand.description = description
  })
}

/** 지우면 답을 기다리는 사람의 요청 · 카드 · 링크는 모두 취소된다(P1b) */
export function mockDelete(proposalIds: Array<number>): void {
  proposalIds.forEach(id => {
    const index = store.findIndex(detail => detail.proposalId === id)
    if (index >= 0) store.splice(index, 1)
  })
}

/** [복제] — 내용만 복사해 「○○ 사본」 · 공구 기간은 비움(보낸 사람 · 숫자는 안 따라감) */
export function mockDuplicate(proposalId: number): ProposalDetail {
  const source = find(proposalId)
  if (!source) throw new Error("제안서를 찾을 수 없어요")
  const content = clone(source.content)
  content.title = `${content.title} 사본`.slice(0, 30)
  content.periodType = null
  content.startDate = null
  content.endDate = null
  content.periodDays = null
  return mockCreate(content)
}

/** [공용 링크 닫기] */
export function mockClosePublicLink(proposalId: number): ProposalDetail {
  const detail = find(proposalId)
  if (!detail) throw new Error("제안서를 찾을 수 없어요")
  if (detail.publicLink) detail.publicLink.open = false
  return clone(detail)
}

/** 미가입 탭 — 받는 사람을 비우고 보내면 공용 링크가 열린다(목록에는 남지 않음) */
export function mockOpenPublicLink(proposalId: number): void {
  const detail = find(proposalId)
  if (!detail) return
  detail.publicLink = {
    open: true,
    appliedCount: detail.publicLink?.appliedCount ?? 0,
  }
}
