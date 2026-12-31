import FoldCard from "@/features/contracts/components/shared/FoldCard"
import {
  FLINK_CLASS,
  HINT_CLASS,
} from "@/features/contracts/components/shared/styles"
import { TermRow, Terms } from "@/features/contracts/components/shared/Terms"
import type { ContractClausesResponse } from "@/features/contracts/types"

interface ClausesCardProps {
  clauses: ContractClausesResponse | undefined
  onOpenFullText: () => void
}

/**
 * 시안 B1 「표준 조항」 — 브랜드가 고칠 수 없고 계약서에 자동으로 들어간다(§25-8). 처음에는 접혀 있다(AK-102).
 * 요약과 전문은 서버가 같은 행에서 내리므로 두 목록이 어긋날 일이 없다.
 * 요약이 없는 조는 빼고, 전문은 「전문 보기」에서 전부 본다.
 */
export default function ClausesCard(props: ClausesCardProps) {
  const { clauses, onOpenFullText } = props

  return (
    <FoldCard title="표준 조항">
      <Terms>
        {clauses?.clauses
          .filter(clause => clause.summaryTitle)
          .map(clause => (
            <TermRow key={clause.code} label={clause.summaryTitle}>
              {clause.summaryDescription}
            </TermRow>
          ))}
        {!clauses && (
          <TermRow label="표준 조항">
            <span className="text-sz-n-500">불러오는 중…</span>
          </TermRow>
        )}
      </Terms>
      <div className={`${HINT_CLASS} mt-2.5`}>
        <button type="button" className={FLINK_CLASS} onClick={onOpenFullText}>
          전문 보기
        </button>
      </div>
    </FoldCard>
  )
}
