import { subjectOf } from "@/common/utils/korean"
import { withholdingRateText } from "@/common/constants/withholding"
import FoldCard from "@/features/contracts/components/shared/FoldCard"
import { TermRow, Terms } from "@/features/contracts/components/shared/Terms"
import { PG_FEE_TEXT } from "@/features/contracts/constants/rules"
import type { ContractSettlement } from "@/features/contracts/types"
import { formatKRW, formatPercent } from "@/features/contracts/utils/format"

interface SettlementSummaryCardProps {
  settlement: ContractSettlement
  /** 현재 입력 중인 원고료(고정 지급) — 저장 전 값도 그대로 비춘다. 0 = 「없음」 · null = 아직 안 적음 */
  fixedFeeAmount: number | null
  /** 지금 고른 상대가 서버가 과세유형을 알려 준 상대와 같은가 — 아니면 「리워드 세금」 줄을 숨긴다 */
  isTaxKnown: boolean
  brandName: string
}

/**
 * 시안 B1 「정산 조건 요약」 — 브랜드 입력이 아니라 자동 표시(§25-6-6). 처음에는 접혀 있다(AK-112).
 * 결제 수수료율은 서버가 요율을 내려 주면 그 값을 쓴다.
 */
export default function SettlementSummaryCard(
  props: SettlementSummaryCardProps
) {
  const { settlement, fixedFeeAmount, isTaxKnown, brandName } = props
  const taxText = isTaxKnown ? rewardTaxText(settlement, brandName) : null

  return (
    <FoldCard title="정산 조건 요약" note="자동 계산">
      <Terms>
        <TermRow label="공구가 기준">부가세 포함 소비자 판매가</TermRow>
        <TermRow label="플랫폼 수수료">
          {settlement.platformFeeRate === 0
            ? "베타 기간 0%"
            : formatPercent(settlement.platformFeeRate)}
        </TermRow>
        <TermRow label="결제 수수료">
          {settlement.pgFeeRate === null
            ? PG_FEE_TEXT
            : `PG · ${formatPercent(settlement.pgFeeRate)} · 부가세 포함`}
        </TermRow>
        {taxText && <TermRow label="리워드 세금">{taxText}</TermRow>}
        <TermRow label="원고료(고정 지급)">
          <span className="tabular-nums">
            {fixedFeeAmount === 0 ? "없음" : formatKRW(fixedFeeAmount)}
          </span>
        </TermRow>
      </Terms>
    </FoldCard>
  )
}

/** 상대의 과세유형별 한 줄(AK-109). 유형을 모르면 null — 줄째 숨긴다 */
function rewardTaxText(
  settlement: ContractSettlement,
  brandName: string
): string | null {
  // 지금 서버는 간이과세자(발급 불가)를 사업자로만 알려 준다 — 새 값이 오면 갈라 적는다
  if (settlement.creatorTaxType === "SIMPLIFIED_RECEIPT") {
    return "간이과세자 · 지급한 뒤 현금영수증을 받아요."
  }
  switch (settlement.withholdingType) {
    case "WITHHOLDING_3_3":
      return `비사업자 · 원천징수 ${withholdingRateText()}를 빼고 지급해요. 신고와 납부는 ${subjectOf(brandName)} 해요.`
    case "TAX_INVOICE":
      return "사업자 · 세금계산서를 확인한 뒤 지급해요."
    default:
      return null
  }
}
