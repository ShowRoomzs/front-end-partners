import { CONTRACT_LIST_PATH } from "@/features/contracts/constants/params"
import { useGetContractList } from "@/features/contracts/hooks/useContractQueries"
import type { ContractListParams } from "@/features/contracts/types"
import { GROUP_BUY_LIST_PATH } from "@/features/groupBuy/constants/params"
import { useGetGroupBuyList } from "@/features/groupBuy/hooks/useGroupBuyQueries"
import type {
  GroupBuyListParams,
  GroupBuyStatus,
} from "@/features/groupBuy/types"

/** 오픈 준비 ~ 주문 처리 중 — 정산까지 끝난 공구 · 중단 · 해지는 뺀다 */
const OPEN_GROUP_BUY_STATUSES: ReadonlyArray<GroupBuyStatus> = [
  "PREPARING",
  "READY",
  "IN_PROGRESS",
  "SUSPENSION_SCHEDULED",
  "ENDED",
]

/** 한 건이면 그 상세, 여러 건이면 쇼룸명으로 찾은 목록, 없으면 null(버튼 없음) */
const pathOf = (ids: Array<number>, listPath: string, query: string) => {
  if (ids.length === 0) return null
  return ids.length === 1 ? `${listPath}/${ids[0]}` : `${listPath}?${query}`
}

/**
 * 스레드 머리 [계약 보기] · [공구 보기](05 A1)가 갈 곳 — 서명 대기 계약 · 진행 중 공구가 있을 때만.
 * 목록 API에 인플루언서 id 조건이 없어 쇼룸명으로 찾고, 이름이 똑같은 줄만 센다.
 */
export function useOpenDeals(showroomName: string, enabled: boolean) {
  const contractParams: ContractListParams = {
    tab: "SIGNING",
    keyword: showroomName,
    startDate: "",
    endDate: "",
    sort: "CREATED_DESC",
    page: 1,
    size: 50,
  }
  const groupBuyParams: GroupBuyListParams = {
    tab: "ALL",
    keyword: showroomName,
    sort: "CREATED_DESC",
    page: 1,
    size: 50,
  }
  const { data: contracts } = useGetContractList(contractParams, { enabled })
  const { data: groupBuys } = useGetGroupBuyList(groupBuyParams, { enabled })

  const keyword = encodeURIComponent(showroomName)
  return {
    contractPath: pathOf(
      (contracts?.content ?? [])
        .filter(row => row.counterpartyName === showroomName)
        .map(row => row.contractId),
      CONTRACT_LIST_PATH,
      `tab=SIGNING&keyword=${keyword}`
    ),
    groupBuyPath: pathOf(
      (groupBuys?.content ?? [])
        .filter(
          row =>
            row.creatorName === showroomName &&
            OPEN_GROUP_BUY_STATUSES.includes(row.status)
        )
        .map(row => row.groupBuyId),
      GROUP_BUY_LIST_PATH,
      `keyword=${keyword}`
    ),
  }
}
