import { WITHHOLDING_RATE_BREAKDOWN } from "@/common/constants/withholding"
import { subjectOf } from "@/common/utils/korean"
import { PG_FEE_TEXT } from "@/features/contracts/constants/rules"
import DetailCard from "@/common/components/DetailCard/DetailCard"
import { FSUB_CLASS } from "@/features/contracts/components/shared/styles"
import { TermRow, Terms } from "@/features/contracts/components/shared/Terms"
import type { ContractSettlement } from "@/features/contracts/types"
import { formatKRW } from "@/features/contracts/utils/format"

interface SettlementSummaryCardProps {
  settlement: ContractSettlement
  /** 현재 입력 중인 원고료(고정 지급) — 저장 전 값도 그대로 비춘다 */
  fixedFeeAmount: number | null
  /** 상대가 아직 없으면 원천징수 행을 안내 문구로 채운다 */
  hasCounterparty: boolean
  brandName: string
}

/**
 * 시안 B1 「정산 조건 요약」 — 브랜드 입력이 아니라 자동 표시(§25-6-6). 결제 수수료율은 정해진 값이고
 * (AK-23) 서버가 요율을 내려 주면 그 값을 쓴다.
 */
export default function SettlementSummaryCard(
  props: SettlementSummaryCardProps
) {
  const { settlement, fixedFeeAmount, hasCounterparty, brandName } = props
  const isIndividual = settlement.withholdingType === "WITHHOLDING_3_3"
  const isBusiness = settlement.withholdingType === "TAX_INVOICE"

  return (
    <DetailCard
      title="정산 조건 요약"
      note="브랜드 입력 아님 · 자동 계산"
      className="scroll-mt-4"
    >
      <div id="contract-card-settlement">
        <Terms>
          <TermRow label="공구가 기준">부가세 포함 소비자 판매가</TermRow>
          <TermRow label="플랫폼 수수료">
            {settlement.platformFeeRate === 0
              ? "베타 기간 0%"
              : `${settlement.platformFeeRate}%`}
          </TermRow>
          <TermRow label="결제 수수료">
            {settlement.pgFeeRate === null
              ? PG_FEE_TEXT
              : `PG · ${settlement.pgFeeRate}% · 부가세 포함`}
          </TermRow>
          <TermRow label="리워드 세금">
            {isIndividual ? (
              <>
                상대가 <b className="font-semibold text-sz-n-900">비사업자</b>
                이므로{" "}
                <b className="font-semibold text-sz-n-900">
                  원천징수({WITHHOLDING_RATE_BREAKDOWN})
                </b>{" "}
                후 지급돼요. 원천징수의무자는 {brandName}이고, SHOWROOMZ가
                위임받아 공제하고 원천징수영수증을 발급해요. 신고와 납부는{" "}
                {subjectOf(brandName)} 해요.
              </>
            ) : isBusiness ? (
              <>
                상대가 <b className="font-semibold text-sz-n-900">사업자</b>
                이므로 브랜드 앞으로{" "}
                <b className="font-semibold text-sz-n-900">세금계산서</b>를
                발행해요.
              </>
            ) : (
              <span className="text-sz-n-500">
                {hasCounterparty
                  ? "상대 계정 정보 확인 후 표시돼요"
                  : "계약 상대를 선택하면 표시돼요"}
              </span>
            )}
            {(isIndividual || isBusiness) && (
              <div className={FSUB_CLASS}>
                상대의 과세유형(운영팀 확인 값)에 따라 자동 표시 · 일반과세자 ·
                간이과세자(세금계산서 발급 가능) = 브랜드 앞 세금계산서 발행 ·
                간이과세자(세금계산서 발급 불가) = 브랜드 사업자번호로
                지출증빙용 현금영수증 발급 → 브랜드가 확인
              </div>
            )}
          </TermRow>
          <TermRow label="원고료(고정 지급)">
            <span className="tabular-nums">
              {formatKRW(fixedFeeAmount ?? 0)}
            </span>
            <div className={FSUB_CLASS}>리워드와 합산하지 않는 별도 지급액</div>
          </TermRow>
        </Terms>
      </div>
    </DetailCard>
  )
}
