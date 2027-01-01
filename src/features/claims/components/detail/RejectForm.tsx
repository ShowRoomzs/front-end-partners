import {
  ERR_CLASS,
  INPUT_CLASS,
  SELECT_CLASS,
  TEXTAREA_CLASS,
} from "@/features/contracts/components/shared/styles"
import { FORM_SELECT_CHEVRON_STYLE } from "@/features/contracts/constants/params"
import {
  DetailCard,
  FormLabel,
} from "@/features/claims/components/detail/DetailParts"
import { EvidenceField } from "@/features/claims/components/detail/EvidenceField"
import {
  ChargeLine,
  ChargeLines,
} from "@/features/claims/components/detail/FreightParts"
import {
  REJECT_CONSUMER_MESSAGE_MAX,
  REJECT_LEGAL_BASIS_BY_REASON,
  REJECT_REASON_OPTIONS,
} from "@/features/claims/constants/params"
import type { useRejectForm } from "@/features/claims/hooks/useRejectForm"
import type {
  ClaimDetailResponse,
  ClaimRejectReason,
} from "@/features/claims/types"
import { isLegacyFeeOrder, rejectCharge } from "@/features/claims/utils/charges"
import { formatWon, minusWon } from "@/features/claims/utils/format"
import { isSellerBorne } from "@/features/claims/utils/inspection"
import { cn } from "@/lib/utils"

const CHECK_LABEL =
  "flex cursor-pointer flex-wrap items-center gap-1.5 text-[12px] text-sz-n-800"

/**
 * 시안 B1r — 검수 반려. 입력 = 반려 사유(법적 근거는 사유가 정한다 · 조항이 있을 때만 한 줄) ·
 * 반려 범위(수량 2개 이상일 때만) · 소비자에게 보낼 메시지 · 내부 메모 · 「배송비는 브랜드가 부담」 · 증빙 사진.
 */
export default function RejectForm(props: {
  detail: ClaimDetailResponse
  form: ReturnType<typeof useRejectForm>
}) {
  const { detail, form } = props
  const claimedQuantity = detail.summary.quantity
  const sameBox = detail.sameBoxClaims ?? []
  const legalBasis = form.reasonCode
    ? (REJECT_LEGAL_BASIS_BY_REASON[form.reasonCode] ?? null)
    : null

  return (
    <DetailCard title="검수 반려" note="제출하면 바로 확정돼요">
      <div className="grid grid-cols-2 gap-x-4 gap-y-3">
        <div className={claimedQuantity > 1 ? undefined : "col-span-2"}>
          <FormLabel required>반려 사유</FormLabel>
          <select
            aria-label="반려 사유"
            value={form.reasonCode}
            onChange={event =>
              form.setReasonCode(event.target.value as ClaimRejectReason | "")
            }
            style={FORM_SELECT_CHEVRON_STYLE}
            className={cn(SELECT_CLASS, "w-full")}
          >
            <option value="">선택해 주세요</option>
            {REJECT_REASON_OPTIONS.map(option => (
              <option key={option.value} value={option.value}>
                {option.label}
              </option>
            ))}
          </select>
          {legalBasis && (
            <div className="mt-[5px] text-[11px] text-sz-n-600">
              근거 · {legalBasis.label}
              <span className="ml-1 inline-block rounded-[8px] bg-sz-n-100 px-[5px] text-[10px] text-sz-n-500">
                자동
              </span>
            </div>
          )}
        </div>

        {/* 신청 수량이 1개면 반려 범위 칸을 숨긴다(전체 반려만) */}
        {claimedQuantity > 1 && (
          <div>
            <FormLabel required>반려 범위</FormLabel>
            <div className="flex min-h-8 flex-wrap items-center gap-x-3.5 gap-y-1 text-[12px] text-sz-n-700">
              <label className="flex cursor-pointer items-center gap-[5px]">
                <input
                  type="radio"
                  name="reject-scope"
                  checked={!form.partial}
                  onChange={() => form.setPartial(false)}
                />
                전체 반려 · {claimedQuantity}개
              </label>
              <label className="flex cursor-pointer items-center gap-[5px]">
                <input
                  type="radio"
                  name="reject-scope"
                  checked={form.partial}
                  onChange={() => form.setPartial(true)}
                />
                일부 반려
              </label>
              {form.partial && (
                <span className="flex items-center gap-1.5 text-sz-n-600">
                  <input
                    type="text"
                    inputMode="numeric"
                    aria-label="반려 수량"
                    value={form.rejectedQuantity}
                    onChange={event =>
                      form.setRejectedQuantity(
                        event.target.value.replace(/[^0-9]/g, "")
                      )
                    }
                    className={cn(
                      INPUT_CLASS,
                      "h-[30px] w-14 py-0 text-right text-[12px]"
                    )}
                  />
                  / {claimedQuantity}개
                </span>
              )}
            </div>
            {form.partial &&
              form.rejectedQuantity !== "" &&
              !form.quantityValid && (
                <p className={ERR_CLASS}>
                  반려 수량은 1개 이상, 신청 수량({claimedQuantity}개)보다
                  적어야 해요.
                </p>
              )}
          </div>
        )}

        <div className="col-span-2">
          <FormLabel required>소비자에게 보낼 메시지</FormLabel>
          <textarea
            aria-label="소비자에게 보낼 메시지"
            value={form.consumerMessage}
            maxLength={REJECT_CONSUMER_MESSAGE_MAX}
            onChange={event => form.setConsumerMessage(event.target.value)}
            className={cn(TEXTAREA_CLASS, "min-h-16")}
            placeholder="소비자에게 그대로 전달돼요"
          />
        </div>

        <div className="col-span-2">
          <FormLabel
            required
            extra="소비자에게 안 보여요 · 브랜드 · 운영팀 기록용"
          >
            내부 메모
          </FormLabel>
          <textarea
            aria-label="내부 메모"
            value={form.memo}
            onChange={event => form.setMemo(event.target.value)}
            className={cn(TEXTAREA_CLASS, "min-h-12")}
            placeholder="검수하며 확인한 내용"
          />
        </div>

        <label className={cn(CHECK_LABEL, "col-span-2")}>
          <input
            type="checkbox"
            checked={form.faultToSeller}
            onChange={event => form.setFaultToSeller(event.target.checked)}
          />
          배송비는 브랜드가 부담
          <span className="ml-1 text-[10px] text-sz-n-500">
            {sameBox.length > 0 && "같은 박스 전체에 적용 · "}
            반려는 그대로 · 반품 배송비와 반려 재발송비를 브랜드가 내요
          </span>
        </label>

        <div className="col-span-2">
          <FormLabel required>증빙 사진</FormLabel>
          <EvidenceField
            title="개봉·사용 흔적이 보이는 사진"
            upload={form.upload}
          />
        </div>
      </div>

      <RejectCharges detail={detail} form={form} />
    </DetailCard>
  )
}

/** B1r 금액 줄 — 일부 반려는 통과분 환불까지, 전체 반려 · 교환은 소비자가 결제할 금액까지 */
function RejectCharges(props: {
  detail: ClaimDetailResponse
  form: ReturnType<typeof useRejectForm>
}) {
  const { detail, form } = props
  const { effectiveQuantity, faultToSeller } = form
  const preview = detail.freightPreview
  if (!preview || effectiveQuantity === null) return null
  const charge = rejectCharge(detail, effectiveQuantity, faultToSeller)
  // 줄을 그릴지는 「브랜드 부담」을 끈 값으로 정한다 — 켜면 같은 줄이 0원으로 바뀐다
  const base = rejectCharge(detail, effectiveQuantity, false)
  if (!charge || !base) return null

  const legacy = isLegacyFeeOrder(preview)
  const sellerBorne = isSellerBorne(detail)
  const isExchange = detail.summary.type === "EXCHANGE"
  const hasSameBox = (detail.sameBoxClaims ?? []).length > 0
  const brandNote = "브랜드 부담"

  if (base.covered) {
    return (
      <ChargeLines>
        <ChargeLine
          label="반려 재발송비"
          amount={formatWon(0)}
          note={
            faultToSeller
              ? "브랜드 부담 · 교환 신청 때 낸 배송비는 소비자에게 돌려줘요"
              : "교환 신청 때 낸 배송비로 보내요 · 소비자 추가 결제 없음"
          }
        />
      </ChargeLines>
    )
  }

  return (
    <ChargeLines>
      {charge.passed && (
        <ChargeLine
          label={`통과 ${charge.passed.quantity}개 환불`}
          amount={formatWon(charge.passed.amount)}
          note={`반려하지 않은 ${charge.passed.quantity}개는 바로 검수 통과 · PG 자동 환불`}
        />
      )}
      {base.returnFee > 0 && (
        <ChargeLine
          label={legacy ? "착불 운임(회수)" : "반품 배송비"}
          amount={
            charge.passed
              ? minusWon(charge.returnFee)
              : formatWon(charge.returnFee)
          }
          note={
            faultToSeller
              ? brandNote
              : legacy
                ? "브랜드가 낸 금액 · 소비자 부담으로 바뀜"
                : `편도 고정 · ${sellerBorne ? "소비자 부담으로 바뀜" : detail.summary.reasonLabel}`
          }
        />
      )}
      {base.initialFee > 0 && (
        <ChargeLine
          label="최초 배송비"
          amount={minusWon(charge.initialFee)}
          note={
            faultToSeller
              ? brandNote
              : `무료배송 주문 · ${detail.summary.reasonLabel}`
          }
        />
      )}
      <ChargeLine
        label="반려 재발송비"
        amount={
          charge.passed && base.consumerPays === 0
            ? minusWon(charge.reshipFee)
            : formatWon(charge.reshipFee)
        }
        note={
          faultToSeller
            ? brandNote
            : charge.passed && charge.consumerPays === 0
              ? "통과분 환불에서 빼요 · 「배송비는 브랜드가 부담」을 켜면 세 줄 모두 0원"
              : "편도 고정"
        }
      />
      {charge.passed ? (
        <ChargeLine
          label="환불 예정"
          amount={formatWon(charge.refund)}
          note={
            charge.consumerPays > 0
              ? `환불액이 모자라 ${formatWon(charge.consumerPays)}은 소비자가 결제해야 반송돼요`
              : `반려 ${effectiveQuantity}개는 새 접수번호로 분리돼 반송${hasSameBox ? " · 같은 박스 판정이 완료되면 합쳐서 계산해요" : ""}`
          }
          total
        />
      ) : (
        <ChargeLine
          label="소비자 결제"
          amount={formatWon(charge.consumerPays)}
          note={
            faultToSeller
              ? "결제 없이 바로 재발송 대기로 넘어가요"
              : `${isExchange ? "교환은 취소돼요" : "환불은 없어요"} · 결제하면 원래 상품을 돌려보내요`
          }
          total
        />
      )}
    </ChargeLines>
  )
}
