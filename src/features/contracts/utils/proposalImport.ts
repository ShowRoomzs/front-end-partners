import { contractService } from "@/features/contracts/services/contractService"
import type {
  ContractAcceptedProposal,
  ContractProductOption,
  ContractProposalImportResponse,
  ContractViolation,
} from "@/features/contracts/types"
import {
  fromImportValues,
  type ContractFormValues,
} from "@/features/contracts/utils/contractForm"

/*
  07 계약 B1 · B1p [제안서에서 가져오기] — 서버(main 5fe54620).
  고르기 목록 = form-sources `acceptedProposals`(수락 · 지금 연결된 상대의 보낸 건 · 수락한 날이 가까운 순),
  값 = `GET /seller/contracts/proposal-import?proposalSendId=`(수락한 때의 사본 → 계약 칸 · 쓰기 없음).
  저장(PUT)에 `proposalSendId`를 실어 근거로 남긴다.
*/

/** 고르기 목록 한 줄 — 수락한 사람 하나 = 한 줄(한 제안서를 여러 명이 수락하면 줄도 여럿) */
export interface AcceptedProposalOption {
  key: string
  proposalSendId: number
  title: string
  creatorId: number
  showroomName: string
  acceptedAt: string
}

export const toAcceptedProposalOptions = (
  items: Array<ContractAcceptedProposal> | undefined
): Array<AcceptedProposalOption> =>
  (items ?? []).map(item => ({ ...item, key: String(item.proposalSendId) }))

export interface ProposalImportResult {
  proposalSendId: number
  patch: Partial<ContractFormValues>
  /** 공구 기간을 비운 이유 — 일수만 정한 제안서 · 시작일이 검토 요청일 + 7일보다 이름 */
  periodClearedReason: ContractProposalImportResponse["periodClearedReason"]
  /** 지금 상품 상태로 돌린 하드 검증(진열에서 내려간 상품 · 정가 < 공구가 등) — 위반 칸에 띄운다 */
  violations: Array<ContractViolation>
}

/** 수락한 보낸 건 하나를 계약 칸 값으로 — 서버가 바꿔 준 값을 그대로 쓴다 */
export async function importProposal(
  proposalSendId: number,
  products: Array<ContractProductOption>
): Promise<ProposalImportResult> {
  const imported = await contractService.getProposalImport(proposalSendId)
  return {
    proposalSendId: imported.proposalSendId,
    patch: fromImportValues(imported, products),
    periodClearedReason: imported.periodClearedReason,
    violations: imported.violations,
  }
}
