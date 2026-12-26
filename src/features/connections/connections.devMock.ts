/**
 * DEV 전용 목업 — 대화방 콘텐츠 초안 카드(04 A19 ~ A22)만 남았다.
 *
 * 연결 요청 · 보낸 요청 · 대화방 제안서 · 활동 이력은 서버(main 5fe54620)로 옮겼다. 초안 카드는 서버 메시지 응답에
 * 초안 제출 정보가 없어(Y-22 · ThreadEventCode에 DRAFT_SUBMITTED 없음) 아직 대화에 놓을 수 없다.
 * `useDraftSubmissions` · `useReplyDraft`가 `import.meta.env.DEV`일 때만 동적 import 하므로 배포 번들에 들어가지 않는다.
 */
import type { DraftSubmissionCard } from "@/features/connections/types"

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
