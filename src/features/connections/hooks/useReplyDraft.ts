import toast from "@/common/lib/toast"
import {
  CONNECTION_QUERY_KEYS,
  THREAD_QUERY_KEYS,
} from "@/features/connections/constants/queryKeys"
import { draftService } from "@/features/connections/services/draftService"
import type { DraftSubmissionCard } from "@/features/connections/types"
import { useMutation, useQueryClient } from "@tanstack/react-query"

export type DraftReply =
  | { type: "APPROVE" }
  | { type: "REVISION"; note: string }

/** 초안 회신(A20 · A21) — 이미 회신했거나 승인 간주된 초안이면 409 */
export function useReplyDraft() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: ({
      draft,
      reply,
    }: {
      draft: DraftSubmissionCard
      reply: DraftReply
    }) =>
      reply.type === "APPROVE"
        ? draftService.approve(
            draft.contractId,
            draft.submissionId,
            draft.title
          )
        : draftService.requestRevision(
            draft.contractId,
            draft.submissionId,
            reply.note
          ),
    onSettled: () =>
      Promise.all(
        [
          CONNECTION_QUERY_KEYS.DRAFT_SUBMISSIONS,
          THREAD_QUERY_KEYS.THREAD_MESSAGES,
        ].map(key => queryClient.invalidateQueries({ queryKey: [key] }))
      ),
    onError: () => toast.error("이미 회신했거나 승인 간주된 초안이에요"),
  })
}
