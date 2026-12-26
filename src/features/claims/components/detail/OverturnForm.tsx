import Notice from "@/common/components/Notice/Notice"
import { TEXTAREA_CLASS } from "@/features/contracts/components/shared/styles"
import {
  DetailCard,
  FormLabel,
} from "@/features/claims/components/detail/DetailParts"
import { EvidenceField } from "@/features/claims/components/detail/EvidenceField"
import {
  ChargeLine,
  ChargeLines,
} from "@/features/claims/components/detail/FreightParts"
import type { useOverturnForm } from "@/features/claims/hooks/useOverturnForm"
import type { ClaimDetailResponse } from "@/features/claims/types"
import { isLegacyFeeOrder } from "@/features/claims/utils/charges"
import { formatWon, minusWon } from "@/features/claims/utils/format"
import { cn } from "@/lib/utils"

/**
 * 사유 번복(교환 B2b · 반품 B1o · 같은 박스 B2c) — 불량 · 오배송으로 신청한 건을 단순 변심으로 재분류한다.
 * 교환은 진행하고 소비자가 교환 배송비(왕복)를 앱에서 결제한다. 반품은 받고 환불액에서 반품 배송비 ·
 * 최초 배송비를 뺀다(소비자 추가 결제 없음).
 * 귀책 · 배송비는 박스 단위라 같은 박스의 다른 신청도 소비자 귀책으로 바뀐다(overturnToConsumer(collectionId)).
 */
export default function OverturnForm(props: {
  detail: ClaimDetailResponse
  form: ReturnType<typeof useOverturnForm>
}) {
  const { detail, form } = props
  const { summary, freightPreview: preview } = detail
  const isExchange = summary.type === "EXCHANGE"
  const sameBox = detail.sameBoxClaims ?? []
  const { charge } = form
  const surchargeNote =
    preview && preview.regionSurcharge > 0 ? " · 제주·도서산간 추가비 포함" : ""
  const legacy = !!preview && isLegacyFeeOrder(preview)

  return (
    <DetailCard
      title="사유 번복 · 단순 변심으로 재분류"
      note={isExchange ? "교환은 진행돼요" : "반품은 받아요"}
    >
      <FormLabel required>판정 근거</FormLabel>
      <textarea
        aria-label="판정 근거"
        value={form.explanation}
        onChange={event => form.setExplanation(event.target.value)}
        className={cn(TEXTAREA_CLASS, "min-h-16")}
        placeholder="불량이 아니라고 판단한 근거 · 소비자에게 그대로 전달돼요"
      />

      <div className="mt-3">
        <FormLabel required>증빙 사진</FormLabel>
        <EvidenceField
          title="정상 작동 · 상태가 보이는 사진"
          upload={form.upload}
        />
      </div>

      {sameBox.length > 0 && (
        <Notice tone="warn" className="mt-3">
          같은 박스의{" "}
          <b>
            {sameBox
              .map(item => `${item.productName}(${item.claimNumber})`)
              .join(", ")}
          </b>
          도 소비자 귀책이 돼요
        </Notice>
      )}

      {isExchange && preview && (
        <ChargeLines>
          <ChargeLine
            label="교환 배송비"
            amount={formatWon(preview.reshipFee + preview.collectFreight)}
            note={`왕복 고정${sameBox.length > 0 ? " · 박스당 한 번" : ""} · 소비자가 앱에서 결제${surchargeNote}`}
          />
        </ChargeLines>
      )}
      {!isExchange && charge && detail.refund && (
        <ChargeLines>
          <ChargeLine
            label="상품 금액"
            amount={formatWon(detail.refund.itemAmount)}
            note={`${summary.productName} ${summary.quantity}개`}
          />
          <ChargeLine
            label={legacy ? "착불 운임(회수)" : "반품 배송비"}
            amount={minusWon(charge.collectFee)}
            note={
              legacy
                ? "브랜드가 낸 금액 · 소비자 부담으로 바뀜"
                : `편도 고정 · 소비자 부담으로 바뀜${surchargeNote}`
            }
          />
          {charge.initialFee > 0 && (
            <ChargeLine
              label="최초 배송비"
              amount={minusWon(charge.initialFee)}
              note={
                charge.initialFeeFixed
                  ? "무료배송 주문 · 단순 변심"
                  : "무료배송 주문만 · 남은 상품이 무료배송 기준을 넘으면 빼지 않아요"
              }
            />
          )}
          <ChargeLine
            label="환불 예정"
            amount={`${formatWon(charge.refundAfter)}${charge.initialFeeFixed ? "" : " 이상"}`}
            note={`번복 전 ${formatWon(charge.refundBefore)}${
              sameBox.length > 0 ? " · 같은 박스 신청을 합친 금액" : ""
            }`}
            total
          />
        </ChargeLines>
      )}
    </DetailCard>
  )
}
