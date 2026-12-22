import { PROPOSAL_QUERY_KEYS } from "@/features/proposals/hooks/queryKeys"
import { proposalService } from "@/features/proposals/services/proposalService"
import { useQuery } from "@tanstack/react-query"

/**
 * 제안서 목록(P1) · 연결 요청 창의 제안서 고르기 — 수정일 최근 순.
 * 서버 API가 없어 배포본에서는 부르지 않는다(빈 목록).
 */
export function useProposalOptions() {
  return useQuery({
    queryKey: [PROPOSAL_QUERY_KEYS.LIST],
    queryFn: proposalService.getList,
    enabled: import.meta.env.DEV,
  })
}
