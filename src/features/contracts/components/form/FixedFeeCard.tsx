import DetailCard from "@/common/components/DetailCard/DetailCard"
import Notice from "@/common/components/Notice/Notice"
import ConsentCheck from "@/features/contracts/components/shared/ConsentCheck"
import FormRow from "@/features/contracts/components/shared/FormRow"
import SegmentedControl from "@/features/contracts/components/shared/SegmentedControl"
import {
  ERR_CLASS,
  HINT_CLASS,
  INPUT_CLASS,
  INPUT_ERROR_CLASS,
} from "@/features/contracts/components/shared/styles"
import {
  FIXED_FEE_TRIGGER_OPTIONS,
  FIXED_FEE_TRIGGER_TOOLTIP,
  paymentDaysText,
} from "@/features/contracts/constants/labels"
import type { ContractFormApi } from "@/features/contracts/hooks/useContractForm"
import {
  formatIntegerInput,
  parseIntegerInput,
} from "@/features/contracts/utils/numberInput"
import { cn } from "@/lib/utils"

interface FixedFeeCardProps {
  form: ContractFormApi
  /** 「그날부터 N영업일」 — 서버 설정값(상세 `fixedFee.paymentBusinessDays`). 없으면 계약서 제7조② 7영업일 */
  paymentBusinessDays?: number | null
}

/** 시안 B1 `.seg-i` title — 선택지마다 정의 툴팁(기-28) */
const TRIGGER_OPTIONS = FIXED_FEE_TRIGGER_OPTIONS.map(option => ({
  ...option,
  title: FIXED_FEE_TRIGGER_TOOLTIP[option.value],
}))

/**
 * 시안 B1~B3 「원고료(고정 지급)」 — 금액 + 지급 시점만 계약서에 기재된다(§25-6-4).
 * 처음은 빈 칸이고, 없으면 「없음」을 고른다(AK-113 · 저장 값 0). 「없음」이면 금액 · 지급 시점이 꺼진다.
 * 금액을 적으면 접히지 않는 고지 블록 + 확인 체크(필수)가 나타난다 — 플랫폼이 중개도 보증도
 * 하지 않는다는 사실을 계약 전에 알려야 한다.
 */
export default function FixedFeeCard(props: FixedFeeCardProps) {
  const { form, paymentBusinessDays } = props
  const { values, errors, set } = form
  const isNone = values.fixedFeeAmount === 0
  const showConsent = !isNone && values.fixedFeeAmount !== null

  return (
    <DetailCard title="원고료(고정 지급)">
      <div id="contract-card-fixed-fee">
        <FormRow label="원고료(고정 지급)" required>
          <div className="flex flex-wrap items-center gap-2">
            <input
              className={cn(
                INPUT_CLASS,
                "w-[170px] text-right",
                errors.fixedFeeAmount && INPUT_ERROR_CLASS
              )}
              inputMode="numeric"
              placeholder="0"
              aria-label="원고료(고정 지급)"
              disabled={isNone}
              value={isNone ? "" : formatIntegerInput(values.fixedFeeAmount)}
              onChange={event => {
                // 0은 금액으로 받지 않는다 — 없으면 「없음」을 고른다
                const amount = parseIntegerInput(event.target.value) || null
                set({
                  fixedFeeAmount: amount,
                  // 금액을 지우면 고지도 사라진다 — 체크값을 남겨 두면 다시 적었을 때 동의 없이 통과한다
                  fixedFeeNoticeAgreed:
                    amount !== null && values.fixedFeeNoticeAgreed,
                })
              }}
            />
            <span className="text-[12px] text-sz-n-600">원</span>
            <ConsentCheck
              className="ml-2.5 text-[13px] font-normal text-sz-n-900"
              checked={isNone}
              onChange={checked =>
                set({
                  fixedFeeAmount: checked ? 0 : null,
                  fixedFeeNoticeAgreed: false,
                })
              }
            >
              없음
            </ConsentCheck>
          </div>
          {errors.fixedFeeAmount && (
            <div className={ERR_CLASS}>{errors.fixedFeeAmount}</div>
          )}
        </FormRow>

        <FormRow label="지급 시점" required>
          <SegmentedControl
            compact
            disabled={isNone}
            options={TRIGGER_OPTIONS}
            value={isNone ? null : values.fixedFeeTrigger}
            onChange={fixedFeeTrigger => set({ fixedFeeTrigger })}
          />
          <div className={HINT_CLASS}>
            이때부터 {paymentDaysText(paymentBusinessDays)} 내에 인플루언서에게
            직접 지급해요.
          </div>
        </FormRow>

        {showConsent && (
          <Notice tone="consent" className="mt-3 flex flex-col gap-2">
            <div>
              <b className="font-semibold text-sz-n-900">
                원고료(고정 지급)는 브랜드가 직접 지급해요
              </b>
            </div>
            <div className="leading-[1.8]">
              · SHOWROOMZ는 이 돈을 보관하거나 지급을 보증하지 않아요
              <br />· 기한까지 지급하지 않으면 인플루언서가 지연손해금과 함께
              청구할 수 있어요
            </div>
            <ConsentCheck
              required
              checked={values.fixedFeeNoticeAgreed}
              onChange={fixedFeeNoticeAgreed => set({ fixedFeeNoticeAgreed })}
            >
              위 내용을 확인했어요
            </ConsentCheck>
          </Notice>
        )}
      </div>
    </DetailCard>
  )
}
