import { apiInstance } from "@/common/lib/apiInstance"
import toast from "@/common/lib/toast"
import { CONNECTION_QUERY_KEYS } from "@/features/connections/constants/queryKeys"
import type { DraftSubmissionCard } from "@/features/connections/types"
import { useMutation, useQueryClient } from "@tanstack/react-query"

export type DraftReply =
  | { type: "APPROVE" }
  | { type: "REVISION"; note: string }

/**
 * 초안 회신 — 실서버 계약 API(Y-22): [승인] = `POST /seller/contracts/{id}/draft-approvals`(submissionId로 그 제출을
 * 닫음) · [수정 요청] = `POST …/draft-submissions/{submissionId}/revision-request`. 카드 자체를 대화에 놓을 정보가
 * 서버 메시지에 없어 지금은 DEV 목업 카드에서만 눌린다 — DEV는 목업 상태만 바꾼다(서버에 쓰지 않음).
 */
async function replyDraft(draft: DraftSubmissionCard, reply: DraftReply) {
  if (import.meta.env.DEV) {
    const mock = await import("@/features/connections/connections.devMock")
    return mock.mockReplyDraft(draft.submissionId, reply)
  }
  if (reply.type === "APPROVE") {
    await apiInstance.post(
      `/seller/contracts/${draft.contractId}/draft-approvals`,
      { title: draft.title, submissionId: draft.submissionId }
    )
  } else {
    await apiInstance.post(
      `/seller/contracts/${draft.contractId}/draft-submissions/${draft.submissionId}/revision-request`,
      { note: reply.note }
    )
  }
}

export function useReplyDraft() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (variables: {
      draft: DraftSubmissionCard
      reply: DraftReply
    }) => replyDraft(variables.draft, variables.reply),
    onSettled: () =>
      queryClient.invalidateQueries({
        queryKey: [CONNECTION_QUERY_KEYS.DRAFT_SUBMISSIONS],
      }),
    onError: () => toast.error("이미 회신했거나 승인 간주된 초안이에요"),
  })
}
