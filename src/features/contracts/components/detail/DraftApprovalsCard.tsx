import {
  K3Group,
  K3Plain,
  K3Row,
} from "@/common/components/DetailLayout/DetailLayout"
import type { ContractDraftApproval } from "@/features/contracts/types"
import { formatMonthDayTime } from "@/features/contracts/utils/datetime"

interface DraftApprovalsCardProps {
  approvals: Array<ContractDraftApproval>
  onOpenThread: () => void
}

/**
 * 시안 B5 · B5b 「초안 승인 기록」(기-30) — 인플루언서 콘텐츠 초안을 브랜드가 승인한 일시와 대상.
 * 기록 전용이라 효력을 말하지 않는다.
 */
export default function DraftApprovalsCard(props: DraftApprovalsCardProps) {
  const { approvals, onOpenThread } = props

  return (
    <K3Plain>
      <K3Group title="초안 승인 기록" note="기록 전용">
        {approvals.length === 0 ? (
          <K3Row
            label="승인 기록"
            sub="사전 검수가 「있음」인 계약에서 스레드의 초안을 승인하면 남아요"
          >
            아직 승인한 초안이 없어요
          </K3Row>
        ) : (
          approvals.map(approval => (
            <K3Row
              key={approval.approvalId}
              label={approval.title}
              sub={
                // 무회신 승인 간주 같은 다른 경로는 서버 문구를 그대로 둔다
                approval.sourceLabel === "스레드에서 확인한 초안"
                  ? "연결·소통 스레드에서 승인"
                  : approval.sourceLabel
              }
              link={{
                label: "연결·소통 스레드로 가기",
                onClick: onOpenThread,
              }}
            >
              {formatMonthDayTime(approval.approvedAt)} 승인
            </K3Row>
          ))
        )}
      </K3Group>
    </K3Plain>
  )
}
