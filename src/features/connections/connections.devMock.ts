/**
 * DEV 전용 목업 — 연결 요청 · 보낸 요청 · 대화방 제안서 · 활동 이력 · 콘텐츠 초안(04 B1 ~ B7b · A1a · A12 ~ A22).
 *
 * 서버 API가 없는 것만 여기서 흉내 낸다. `requestService` 등이 `import.meta.env.DEV`일 때만 동적 import 하므로
 * 배포 번들에 들어가지 않는다. 새로고침 전까지 모듈 상태로 남는다.
 *
 * 대화방 목록은 실서버(개발 서버) 값이라 creatorId가 목업과 맞지 않는다 — 대화방 쪽 목업(첫 카드 · 제안서 ·
 * 활동 이력 · 초안)은 처음 연 creatorId마다 같은 모양으로 만들어 둔다.
 */
import {
  getDevProposalContent,
  listDevProposals,
  recordDevRecipient,
  updateDevRecipientStatus,
} from "@/features/proposals/proposals.devMock"
import type { ProposalContent } from "@/features/proposals/types"
import type {
  ActivityHistory,
  CreatorCandidate,
  DraftSubmissionCard,
  RequestAttachment,
  SendConnectionRequestBody,
  SendThreadProposalBody,
  SentConnectionRequest,
  SentProposal,
} from "@/features/connections/types"

const DAY = 24 * 60 * 60 * 1000
const ago = (days: number, hours = 0) =>
  new Date(Date.now() - days * DAY - hours * 60 * 60 * 1000).toISOString()
const later = (days: number) => {
  const date = new Date(Date.now() + days * DAY)
  date.setHours(23, 59, 59, 0)
  return date.toISOString()
}
const wait = (ms = 250) => new Promise(resolve => setTimeout(resolve, ms))

let seq = 9000
const nextId = () => ++seq

/** 띄어쓰기 · 밑줄은 빼고 비교(Y-4) */
const normalize = (value: string) =>
  value.replace(/[\s_]/g, "").replace(/^@/, "").toLowerCase()

interface MockCreator {
  creatorId: number
  showroomName: string
  showroomHandle: string
  followerCount: number
  connectable: boolean
  connected: boolean
  threadId: number | null
  lastRejectedAt: string | null
}

const CREATORS: Array<MockCreator> = [
  {
    creatorId: 801,
    showroomName: "코스메 라온",
    showroomHandle: "cosme.raon",
    followerCount: 72_000,
    connectable: true,
    connected: false,
    threadId: null,
    lastRejectedAt: null,
  },
  {
    creatorId: 802,
    showroomName: "코스메틱 유리",
    showroomHandle: "cosmetic_yuri",
    followerCount: 7_200,
    connectable: true,
    connected: false,
    threadId: null,
    lastRejectedAt: null,
  },
  {
    creatorId: 803,
    showroomName: "뷰티 소연",
    showroomHandle: "beauty.soyeon",
    followerCount: 128_000,
    connectable: true,
    connected: true,
    threadId: 55,
    lastRejectedAt: null,
  },
  {
    creatorId: 804,
    showroomName: "민트하루",
    showroomHandle: "mint.haru",
    followerCount: 31_000,
    connectable: true,
    connected: false,
    threadId: null,
    lastRejectedAt: ago(14),
  },
  {
    creatorId: 805,
    showroomName: "글로우 지민",
    showroomHandle: "glow.jimin",
    followerCount: 54_000,
    connectable: true,
    connected: false,
    threadId: null,
    lastRejectedAt: null,
  },
  {
    creatorId: 806,
    showroomName: "코스메 하윤",
    showroomHandle: "cosme_hayoon",
    followerCount: 9_800,
    connectable: false,
    connected: false,
    threadId: null,
    lastRejectedAt: null,
  },
]

const creatorOf = (creatorId: number) =>
  CREATORS.find(creator => creator.creatorId === creatorId)

function snapshot(proposalId: number): ProposalContent | null {
  return getDevProposalContent(proposalId)
}

function makeSentProposal(input: {
  proposalId: number
  method: SentProposal["method"]
  sentAt: string
  replyDays?: number
  status?: SentProposal["status"]
  decidedAt?: string | null
  message?: string | null
  attachments?: Array<RequestAttachment>
}): SentProposal | null {
  const content = snapshot(input.proposalId)
  if (!content) return null
  const due = new Date(
    new Date(input.sentAt).getTime() +
      (input.replyDays ?? content.replyDays) * DAY
  )
  due.setHours(23, 59, 59, 0)
  return {
    sentProposalId: nextId(),
    proposalId: input.proposalId,
    title: content.title,
    productCount: content.items.length,
    method: input.method,
    sentAt: input.sentAt,
    replyDueAt: due.toISOString(),
    status: input.status ?? "WAITING",
    decidedAt: input.decidedAt ?? null,
    message: input.message ?? null,
    attachments: input.attachments ?? [],
    content,
  }
}

const SAMPLE_ATTACHMENT: RequestAttachment = {
  attachmentId: 70001,
  fileName: "글로우세럼_브랜드소개서.pdf",
  sizeBytes: 2_400_000,
  fileUrl: null,
}

/* ── 보낸 요청(B7 · B7a) ── */

let sentRequests: Array<SentConnectionRequest> | null = null

function seedSent(): Array<SentConnectionRequest> {
  const proposals = listDevProposals()
  const firstId = proposals[0]?.proposalId
  const secondId = proposals[1]?.proposalId ?? firstId
  const raon = creatorOf(801)!
  const mint = creatorOf(804)!
  const jimin = creatorOf(805)!
  const row = (
    creator: MockCreator,
    extra: Partial<SentConnectionRequest>
  ): SentConnectionRequest => ({
    requestId: nextId(),
    connectionId: null,
    creatorId: creator.creatorId,
    showroomName: creator.showroomName,
    showroomHandle: creator.showroomHandle,
    profileImageUrl: null,
    followerCount: creator.followerCount,
    message: null,
    attachments: [],
    proposal: null,
    sentAt: ago(1),
    replyDueAt: null,
    status: "WAITING",
    decidedAt: null,
    threadId: null,
    ...extra,
  })

  const raonProposal =
    firstId !== undefined
      ? makeSentProposal({
          proposalId: firstId,
          method: "CONNECTION_REQUEST",
          sentAt: ago(2),
        })
      : null

  return [
    row(raon, {
      sentAt: ago(2),
      message:
        "안녕하세요, ○○ 브랜드예요. 라온님 콘텐츠를 보고 겨울 보습 라인 공구를 함께하고 싶어 연락드려요.",
      proposal: raonProposal,
      replyDueAt: raonProposal?.replyDueAt ?? null,
      attachments: [SAMPLE_ATTACHMENT],
    }),
    row(jimin, {
      sentAt: ago(0, 3),
      message: "안녕하세요! 먼저 연결하고 조건은 대화방에서 이야기 나눠요.",
    }),
    row(mint, {
      sentAt: ago(16),
      status: "REJECTED",
      decidedAt: ago(14),
      message: "민트하루님, 글로우 세럼 공구 제안드려요.",
      proposal:
        secondId !== undefined
          ? makeSentProposal({
              proposalId: secondId,
              method: "CONNECTION_REQUEST",
              sentAt: ago(16),
              status: "REJECTED",
              decidedAt: ago(14),
            })
          : null,
    }),
    row(creatorOf(803)!, {
      sentAt: ago(13),
      status: "ACCEPTED",
      decidedAt: ago(12),
      threadId: 55,
      message: "소연님, 신제품 세럼 공구 함께해요.",
    }),
    row(creatorOf(802)!, {
      sentAt: ago(40),
      status: "EXPIRED",
      decidedAt: ago(26),
      message: "유리님, 토너 공구 제안드려요.",
    }),
  ]
}

function sentStore() {
  if (!sentRequests) sentRequests = seedSent()
  return sentRequests
}

/* ── 검색 ── */

export async function mockSearchCandidates(
  keyword: string
): Promise<Array<CreatorCandidate>> {
  await wait()
  const query = normalize(keyword)
  if (query.length < 2) return []
  const waiting = sentStore().filter(request => request.status === "WAITING")
  return CREATORS.filter(
    creator =>
      normalize(creator.showroomName).includes(query) ||
      normalize(creator.showroomHandle).includes(query)
  )
    .sort((a, b) => {
      // 이름이 똑같은 쇼룸 먼저 → 팔로워 많은 순
      const exactA = normalize(a.showroomName) === query ? 0 : 1
      const exactB = normalize(b.showroomName) === query ? 0 : 1
      return exactA - exactB || b.followerCount - a.followerCount
    })
    .slice(0, 20)
    .map(creator => {
      const request = waiting.find(r => r.creatorId === creator.creatorId)
      const threadProposals = threadProposalStore.get(creator.creatorId) ?? []
      return {
        creatorId: creator.creatorId,
        showroomName: creator.showroomName,
        showroomHandle: creator.showroomHandle,
        followerCount: creator.followerCount,
        profileImageUrl: null,
        connectionStatus: creator.connected
          ? "CONNECTED"
          : request
            ? "REQUESTED"
            : null,
        connectable: creator.connectable,
        requestedAt: request?.sentAt ?? null,
        sentRequestId: request?.requestId ?? null,
        threadId: creator.threadId,
        lastRejectedAt: creator.lastRejectedAt,
        waitingProposalIds: [
          ...(request?.proposal ? [request.proposal.proposalId] : []),
          ...threadProposals
            .filter(p => p.status === "WAITING")
            .map(p => p.proposalId),
        ],
      }
    })
}

export async function mockListSent(): Promise<Array<SentConnectionRequest>> {
  await wait(150)
  return [...sentStore()]
}

export async function mockSend(
  body: SendConnectionRequestBody
): Promise<SentConnectionRequest> {
  await wait(400)
  const creator = creatorOf(body.creatorId)
  const sentAt = new Date().toISOString()
  const proposal =
    body.proposalId !== null
      ? makeSentProposal({
          proposalId: body.proposalId,
          method: "CONNECTION_REQUEST",
          sentAt,
          message: body.message,
          attachments: body.attachments,
        })
      : null
  const request: SentConnectionRequest = {
    requestId: nextId(),
    connectionId: null,
    creatorId: body.creatorId,
    showroomName: creator?.showroomName ?? `쇼룸 ${body.creatorId}`,
    showroomHandle: creator?.showroomHandle ?? null,
    profileImageUrl: null,
    followerCount: creator?.followerCount ?? null,
    message: body.message,
    attachments: body.attachments,
    proposal,
    sentAt,
    replyDueAt: proposal?.replyDueAt ?? null,
    status: "WAITING",
    decidedAt: null,
    threadId: null,
  }
  sentStore().unshift(request)
  if (proposal && creator) {
    recordDevRecipient({
      proposalId: proposal.proposalId,
      creatorId: creator.creatorId,
      showroomName: creator.showroomName,
      profileImageUrl: null,
      method: "CONNECTION_REQUEST",
    })
  }
  return request
}

export async function mockCancel(requestId: number): Promise<void> {
  await wait()
  const request = sentStore().find(r => r.requestId === requestId)
  if (!request || request.status !== "WAITING") {
    throw new Error("이미 처리된 요청이에요")
  }
  request.status = "CANCELED"
  request.decidedAt = new Date().toISOString()
  if (request.proposal) {
    request.proposal.status = "CANCELED"
    request.proposal.decidedAt = request.decidedAt
    updateDevRecipientStatus(
      request.proposal.proposalId,
      request.creatorId,
      "CANCELED"
    )
  }
}

/* ── 대화방(A12 ~ A18) ── */

const threadProposalStore = new Map<number, Array<SentProposal>>()

function threadProposals(creatorId: number): Array<SentProposal> {
  let list = threadProposalStore.get(creatorId)
  if (!list) {
    const proposals = listDevProposals()
    list = []
    const first = proposals[1] ?? proposals[0]
    if (first) {
      const sent = makeSentProposal({
        proposalId: first.proposalId,
        method: "THREAD",
        sentAt: ago(8),
        message: "말씀 나눈 조건으로 제안서 보내 드려요.",
        attachments: [SAMPLE_ATTACHMENT],
      })
      if (sent) list.push(sent)
    }
    threadProposalStore.set(creatorId, list)
  }
  return list
}

export async function mockListThreadProposals(
  creatorId: number
): Promise<Array<SentProposal>> {
  await wait(150)
  // 최신이 맨 위
  return [...threadProposals(creatorId)].sort((a, b) =>
    b.sentAt.localeCompare(a.sentAt)
  )
}

const acceptedStore = new Map<number, SentConnectionRequest>()

export async function mockAcceptedRequest(
  creatorId: number
): Promise<SentConnectionRequest> {
  await wait(100)
  let request = acceptedStore.get(creatorId)
  if (!request) {
    const proposalId = listDevProposals()[0]?.proposalId
    const proposal =
      proposalId !== undefined
        ? makeSentProposal({
            proposalId,
            method: "CONNECTION_REQUEST",
            sentAt: ago(13),
            status: "ACCEPTED",
            decidedAt: ago(12),
          })
        : null
    request = {
      requestId: nextId(),
      connectionId: null,
      creatorId,
      showroomName: creatorOf(creatorId)?.showroomName ?? "",
      showroomHandle: null,
      profileImageUrl: null,
      followerCount: null,
      message:
        "안녕하세요, ○○ 브랜드예요. 겨울 보습 라인 공구를 함께하고 싶어 연결 요청 드려요.",
      attachments: [SAMPLE_ATTACHMENT],
      proposal,
      sentAt: ago(13),
      replyDueAt: proposal?.replyDueAt ?? null,
      status: "ACCEPTED",
      decidedAt: ago(12),
      threadId: null,
    }
    acceptedStore.set(creatorId, request)
  }
  return request
}

export async function mockSendToThread(
  body: SendThreadProposalBody
): Promise<SentProposal> {
  await wait(400)
  const sent = makeSentProposal({
    proposalId: body.proposalId,
    method: "THREAD",
    sentAt: new Date().toISOString(),
    message: body.message,
    attachments: body.attachments,
  })
  if (!sent) throw new Error("제안서를 찾을 수 없어요")
  threadProposals(body.creatorId).push(sent)
  const creator = creatorOf(body.creatorId)
  recordDevRecipient({
    proposalId: body.proposalId,
    creatorId: body.creatorId,
    showroomName: creator?.showroomName ?? null,
    profileImageUrl: null,
    method: "THREAD",
    threadId: creator?.threadId ?? null,
  })
  return sent
}

export async function mockCancelThreadProposal(
  sentProposalId: number
): Promise<void> {
  await wait()
  for (const [creatorId, list] of threadProposalStore) {
    const target = list.find(p => p.sentProposalId === sentProposalId)
    if (target) {
      if (target.status !== "WAITING") throw new Error("이미 답한 제안서예요")
      target.status = "CANCELED"
      target.decidedAt = new Date().toISOString()
      updateDevRecipientStatus(target.proposalId, creatorId, "CANCELED")
      return
    }
  }
}

/* ── 첨부 ── */

export async function mockUpload(
  file: File,
  onProgress: (percent: number) => void
): Promise<RequestAttachment> {
  for (let percent = 10; percent <= 100; percent += 15) {
    await wait(120)
    onProgress(Math.min(percent, 100))
  }
  return {
    attachmentId: nextId(),
    fileName: file.name,
    sizeBytes: file.size,
    fileUrl: file.type.startsWith("image/") ? URL.createObjectURL(file) : null,
  }
}

/* ── 활동 이력(A1a · Y-5) ── */

export async function mockActivityHistory(
  creatorId: number
): Promise<ActivityHistory> {
  await wait(100)
  const creator = creatorOf(creatorId)
  return {
    instagramUrl: creator
      ? `https://instagram.com/${creator.showroomHandle}`
      : null,
    settlementAdjustmentCount: 1,
    mediationIssueCount: 0,
    groupBuySuspensionCount: 0,
  }
}

/* ── 콘텐츠 초안(A19 ~ A22) ── */

const draftStore = new Map<number, Array<DraftSubmissionCard>>()

export async function mockDraftSubmissions(
  creatorId: number
): Promise<Array<DraftSubmissionCard>> {
  await wait(100)
  let list = draftStore.get(creatorId)
  if (!list) {
    list = [
      {
        contractId: 41,
        contractNumber: "CTR-20260813-041",
        groupBuyTitle: "신제품 세럼 공구",
        submissionId: nextId(),
        title: "릴스 1차 초안",
        submittedAt: ago(1),
        reviewDueAt: later(2),
        status: "PENDING",
        note: "오프닝 3초에 제품 텍스처를 넣었어요. 자막 톤 확인 부탁드려요.",
        decidedAt: null,
        decisionNote: null,
        attachments: [
          {
            attachmentId: nextId(),
            fileName: "릴스_1차초안.mp4",
            sizeBytes: 18_400_000,
            fileUrl: null,
          },
        ],
      },
    ]
    draftStore.set(creatorId, list)
  }
  return list.map(draft => ({ ...draft }))
}

/** 초안 회신 — 실서버 계약 API(draft-approvals · revision-request)를 부르지 않는 DEV 대역 */
export async function mockReplyDraft(
  submissionId: number,
  reply: { type: "APPROVE" } | { type: "REVISION"; note: string }
): Promise<void> {
  await wait(300)
  for (const list of draftStore.values()) {
    const draft = list.find(d => d.submissionId === submissionId)
    if (!draft) continue
    if (draft.status !== "PENDING") {
      throw new Error("이미 회신했거나 승인 간주된 초안이에요")
    }
    draft.decidedAt = new Date().toISOString()
    if (reply.type === "APPROVE") {
      draft.status = "APPROVED"
    } else {
      draft.status = "REVISION_REQUESTED"
      draft.decisionNote = reply.note
    }
    return
  }
}
