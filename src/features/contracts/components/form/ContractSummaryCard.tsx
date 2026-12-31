import DetailCard from "@/common/components/DetailCard/DetailCard"
import { TermRow, Terms } from "@/features/contracts/components/shared/Terms"
import type {
  ContractCounterpartyOption,
  ContractProductOption,
} from "@/features/contracts/types"
import type { ContractFormValues } from "@/features/contracts/utils/contractForm"
import { contractSummaryRows } from "@/features/contracts/utils/contractSummary"

interface ContractSummaryCardProps {
  values: ContractFormValues
  counterparties: Array<ContractCounterpartyOption>
  /** 연결이 끊겨 선택지에 없는 상대의 이름 */
  fallbackCounterpartyName: string | null
  products: Array<ContractProductOption>
}

/** 시안 B1 · B1p 「계약 내용 요약」(AK-112) — 위에서 적은 값만 바로 모아 보여 준다. 빈 값은 줄을 만들지 않는다 */
export default function ContractSummaryCard(props: ContractSummaryCardProps) {
  const { values, counterparties, fallbackCounterpartyName, products } = props
  const counterpartyName =
    values.creatorId === null
      ? null
      : (counterparties.find(item => item.creatorId === values.creatorId)
          ?.showroomName ?? fallbackCounterpartyName)
  const rows = contractSummaryRows(values, products, counterpartyName)

  return (
    <DetailCard title="계약 내용 요약">
      <Terms>
        {rows.length === 0 ? (
          <div className="py-3 text-[12px] text-sz-n-600">
            위에서 적은 내용이 여기에 정리돼요.
          </div>
        ) : (
          rows.map(row => (
            <TermRow key={row.label} label={row.label}>
              <span className="whitespace-pre-line break-words leading-[1.7] [overflow-wrap:anywhere]">
                {row.text}
              </span>
            </TermRow>
          ))
        )}
      </Terms>
    </DetailCard>
  )
}
