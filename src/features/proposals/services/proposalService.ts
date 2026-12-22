import type {
  ProposalContent,
  ProposalDetail,
  ProposalFormSources,
  ProposalListItem,
  ProposalSendMethod,
} from "@/features/proposals/types"

/**
 * 03a 제안 — 서버 제안서 API가 없다(요청서 AB절 · main 835c5a2e · feat/add e5b3b2c5 확인).
 * DEV에서만 목업(`proposals.devMock.ts`)을 동적 import로 부르고, 배포본은 부르지 않는다
 * (라우트가 「준비 중」이고 `useProposalOptions`도 꺼져 있다). 서버가 생기면 여기만 바꾼다.
 */
const loadMock = () => {
  if (!import.meta.env.DEV) {
    return Promise.reject(new Error("제안서 API가 아직 없어요"))
  }
  return import("@/features/proposals/proposals.devMock")
}

export const proposalService = {
  getList: async (): Promise<Array<ProposalListItem>> =>
    (await loadMock()).listDevProposals(),

  getDetail: async (proposalId: number): Promise<ProposalDetail> =>
    (await loadMock()).mockGetDetail(proposalId),

  getSources: async (): Promise<ProposalFormSources> =>
    (await loadMock()).mockSources(),

  create: async (content: ProposalContent): Promise<ProposalDetail> =>
    (await loadMock()).mockCreate(content),

  update: async (
    proposalId: number,
    content: ProposalContent
  ): Promise<ProposalDetail> =>
    (await loadMock()).mockUpdate(proposalId, content),

  remove: async (proposalIds: Array<number>): Promise<void> =>
    (await loadMock()).mockDelete(proposalIds),

  duplicate: async (proposalId: number): Promise<ProposalDetail> =>
    (await loadMock()).mockDuplicate(proposalId),

  closePublicLink: async (proposalId: number): Promise<ProposalDetail> =>
    (await loadMock()).mockClosePublicLink(proposalId),

  /**
   * 미가입 탭 [PDF 내려받기] · [링크 복사] · [안내문 복사] — 받는 사람을 넣었으면 보낸 사람 목록에
   * 「기다리는 중」으로, 비웠으면 공용 링크를 연다(목록에는 남지 않음).
   */
  recordExternal: async (input: {
    proposalId: number
    instagramHandle: string | null
    method: Extract<ProposalSendMethod, "PDF" | "LINK" | "GUIDE_TEXT">
  }): Promise<void> => {
    const mock = await loadMock()
    if (input.instagramHandle) {
      mock.recordDevRecipient({
        proposalId: input.proposalId,
        creatorId: null,
        showroomName: null,
        instagramHandle: input.instagramHandle,
        profileImageUrl: null,
        method: input.method,
      })
    } else {
      mock.mockOpenPublicLink(input.proposalId)
    }
  },
}
