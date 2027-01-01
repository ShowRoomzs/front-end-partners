import DetailCard from "@/common/components/DetailCard/DetailCard"
import FormRow from "@/features/contracts/components/shared/FormRow"
import SegmentedControl from "@/features/contracts/components/shared/SegmentedControl"
import {
  HINT_CLASS,
  INPUT_CLASS,
} from "@/features/contracts/components/shared/styles"
import SuffixInput from "@/features/contracts/components/shared/SuffixInput"
import {
  POST_COMPLETION_TEXT,
  SAMPLE_COMPOSITION_MAX_LENGTH,
  SECONDARY_USE_SCOPE_MAX_LENGTH,
} from "@/features/contracts/constants/rules"
import type { ContractFormApi } from "@/features/contracts/hooks/useContractForm"
import type { SecondaryUsePeriodType } from "@/features/contracts/types"
import {
  formatIntegerInput,
  parseIntegerInput,
} from "@/features/contracts/utils/numberInput"
import { cn } from "@/lib/utils"
import { useState } from "react"

interface ContentCardProps {
  form: ContractFormApi
}

const BOOL_OPTIONS_ALLOW: Array<{ value: "true" | "false"; label: string }> = [
  { value: "true", label: "허용" },
  { value: "false", label: "불허" },
]
const BOOL_OPTIONS_EXIST: Array<{ value: "true" | "false"; label: string }> = [
  { value: "true", label: "있음" },
  { value: "false", label: "없음" },
]
const SAMPLE_OPTIONS: Array<{ value: "true" | "false"; label: string }> = [
  { value: "true", label: "제공" },
  { value: "false", label: "제공 안 함" },
]
const SAMPLE_FEE_OPTIONS: Array<{ value: "FREE" | "PAID"; label: string }> = [
  { value: "FREE", label: "무료" },
  { value: "PAID", label: "유료" },
]
const PERIOD_OPTIONS: Array<{ value: SecondaryUsePeriodType; label: string }> =
  [
    { value: "FIXED", label: "기간 지정" },
    { value: "UNLIMITED", label: "무기한" },
  ]

/**
 * 시안 B1 「콘텐츠 의무」 — 게시 포맷·수량(합계 1 이상) · 게시 완료(고르지 않는 글 · AK-110) ·
 * 2차 활용권/기간 · 브랜드 사전 검수 · 샘플(제공 / 제공 안 함 + 구성 40자) · 샘플 비용(무료 / 유료 · AK-92).
 */
export default function ContentCard(props: ContentCardProps) {
  const { form } = props
  const { values, set } = form
  const [hasLegacyScope, setHasLegacyScope] = useState(
    values.secondaryUseScope !== ""
  )
  // 옛 제안서에서 가져온 범위도 같다 — 한 번 보이면 지우는 중에 칸이 사라지지 않게 그대로 둔다
  if (values.secondaryUseScope !== "" && !hasLegacyScope) {
    setHasLegacyScope(true)
  }

  // 「무료」로 돌렸다가 다시 「유료」를 고르면 적었던 금액이 돌아온다
  const [lastSampleFee, setLastSampleFee] = useState<number | null>(null)
  const isPaidSample = values.sampleFee !== 0

  const monthsDisabled =
    !values.secondaryUseAllowed || values.secondaryUsePeriodType === "UNLIMITED"

  const countInput = (
    label: string,
    key: "contentFeedCount" | "contentReelsCount" | "contentStoryCount"
  ) => (
    <>
      <span className="text-[12px] text-sz-n-600">{label}</span>
      <input
        className={cn(INPUT_CLASS, "w-[62px] px-1.5 text-center")}
        inputMode="numeric"
        placeholder="0"
        value={formatIntegerInput(values[key])}
        onChange={event =>
          set({ [key]: parseIntegerInput(event.target.value) })
        }
      />
    </>
  )

  return (
    <DetailCard title="콘텐츠 의무">
      <div id="contract-card-content">
        <FormRow label="게시 포맷·수량" required>
          <div className="flex flex-wrap items-center gap-2">
            {countInput("피드", "contentFeedCount")}
            {countInput("릴스", "contentReelsCount")}
            {countInput("스토리", "contentStoryCount")}
            <span className="text-[12px] text-sz-n-600">개</span>
          </div>
        </FormRow>

        <FormRow label="게시 완료">
          <span className="inline-flex min-h-[34px] items-center text-[13px]">
            {POST_COMPLETION_TEXT}
          </span>
        </FormRow>

        <FormRow label="2차 활용권">
          <SegmentedControl
            options={BOOL_OPTIONS_ALLOW}
            value={values.secondaryUseAllowed ? "true" : "false"}
            onChange={value => set({ secondaryUseAllowed: value === "true" })}
          />
          <div className={HINT_CLASS}>사용 범위는 비고에 적어 주세요.</div>
        </FormRow>

        <FormRow label="2차 활용 기간" required={values.secondaryUseAllowed}>
          <div className="flex flex-wrap items-center gap-2">
            <SegmentedControl
              options={PERIOD_OPTIONS}
              value={values.secondaryUsePeriodType}
              disabled={!values.secondaryUseAllowed}
              onChange={secondaryUsePeriodType =>
                set({ secondaryUsePeriodType })
              }
            />
            <SuffixInput
              wrapperClassName="w-24"
              suffix="개월"
              inputMode="numeric"
              placeholder="12"
              disabled={monthsDisabled}
              value={formatIntegerInput(values.secondaryUseMonths)}
              onChange={raw =>
                set({ secondaryUseMonths: parseIntegerInput(raw) })
              }
            />
          </div>
        </FormRow>

        {/* 활용 범위는 이제 비고에 적는다 — 이미 범위를 적어 둔 임시저장만 고칠 수 있게 칸을 남긴다 */}
        {hasLegacyScope && values.secondaryUseAllowed && (
          <FormRow label="2차 활용 범위">
            <input
              className={cn(INPUT_CLASS, "w-[420px] max-w-full")}
              maxLength={SECONDARY_USE_SCOPE_MAX_LENGTH}
              value={values.secondaryUseScope}
              onChange={event => set({ secondaryUseScope: event.target.value })}
            />
          </FormRow>
        )}

        <FormRow label="브랜드 사전 검수">
          <SegmentedControl
            options={BOOL_OPTIONS_EXIST}
            value={values.brandPreReview ? "true" : "false"}
            onChange={value => set({ brandPreReview: value === "true" })}
          />
          <div className={HINT_CLASS}>
            「있음」이면 게시 전에 초안을 스레드로 받아 확인해요.
          </div>
        </FormRow>

        <FormRow label="샘플">
          <div className="flex flex-wrap items-center gap-2">
            <SegmentedControl
              options={SAMPLE_OPTIONS}
              value={values.sampleProvided ? "true" : "false"}
              onChange={value => set({ sampleProvided: value === "true" })}
            />
            <input
              className={cn(INPUT_CLASS, "w-[320px] max-w-full")}
              placeholder="구성 · 예: 본품 1개"
              maxLength={SAMPLE_COMPOSITION_MAX_LENGTH}
              disabled={!values.sampleProvided}
              value={values.sampleComposition}
              onChange={event => set({ sampleComposition: event.target.value })}
            />
          </div>
          <div className={HINT_CLASS}>계약 성립 후 3영업일 내에 보내요.</div>
        </FormRow>

        {values.sampleProvided && (
          <FormRow label="샘플 비용">
            <div className="flex flex-wrap items-center gap-2">
              <SegmentedControl
                options={SAMPLE_FEE_OPTIONS}
                value={isPaidSample ? "PAID" : "FREE"}
                onChange={value => {
                  if (value === "PAID") {
                    if (!isPaidSample) set({ sampleFee: lastSampleFee })
                    return
                  }
                  if (isPaidSample) setLastSampleFee(values.sampleFee)
                  set({ sampleFee: 0 })
                }}
              />
              <input
                className={cn(INPUT_CLASS, "w-[170px] text-right tabular-nums")}
                aria-label="샘플 비용"
                inputMode="numeric"
                placeholder="배송비 포함 금액"
                disabled={!isPaidSample}
                value={isPaidSample ? formatIntegerInput(values.sampleFee) : ""}
                // 유료는 1원 이상 — 0은 받지 않는다
                onChange={event =>
                  set({
                    sampleFee: parseIntegerInput(event.target.value) || null,
                  })
                }
              />
              <span className="text-[12px] text-sz-n-600">원</span>
            </div>
          </FormRow>
        )}
      </div>
    </DetailCard>
  )
}
