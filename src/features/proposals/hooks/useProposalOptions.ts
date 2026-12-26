import { PROPOSAL_QUERY_KEYS } from "@/features/proposals/hooks/queryKeys"
import { proposalService } from "@/features/proposals/services/proposalService"
import { useQuery } from "@tanstack/react-query"

/** 제안서 목록(P1) · 연결 요청 창의 제안서 고르기 — 수정일 최근 순 */
export function useProposalOptions(enabled = true) {
  return useQuery({
    queryKey: [PROPOSAL_QUERY_KEYS.LIST],
    queryFn: proposalService.getList,
    enabled,
  })
}
