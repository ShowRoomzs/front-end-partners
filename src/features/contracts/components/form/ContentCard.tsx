import DetailCard from "@/common/components/DetailCard/DetailCard"
import Notice from "@/common/components/Notice/Notice"
import DateTimePickerModal from "@/features/contracts/components/DateTimePickerModal/DateTimePickerModal"
import DateTriggerButton from "@/features/contracts/components/shared/DateTriggerButton"
import FormRow from "@/features/contracts/components/shared/FormRow"
import SegmentedControl from "@/features/contracts/components/shared/SegmentedControl"
import {
  HINT_CLASS,
  INPUT_CLASS,
} from "@/features/contracts/components/shared/styles"
import SuffixInput from "@/features/contracts/components/shared/SuffixInput"
import {
  POST_RETENTION_OPTIONS,
  SAMPLE_COMPOSITION_MAX_LENGTH,
  SECONDARY_USE_SCOPE_MAX_LENGTH,
} from "@/features/contracts/constants/rules"
import type { ContractFormApi } from "@/features/contracts/hooks/useContractForm"
import type {
  PostRetentionDays,
  SecondaryUsePeriodType,
} from "@/features/contracts/types"
import {
  formatIntegerInput,
  parseIntegerInput,
} from "@/features/contracts/utils/numberInput"
import { cn } from "@/lib/utils"
import dayjs from "dayjs"
import { useState } from "react"

interface ContentCardProps {
  form: ContractFormApi
  /** [제안서에서 가져오기]로 채운 칸 — 힌트 끝에 「제안서의 … 값이에요」를 붙인다(B1p) */
  fromProposal?: boolean
}

const BOOL_OPTIONS_ALLOW: Array<{ value: "true" | "false"; label: string }> = [
  { value: "true", label: "허용" },
  { value: "false", label: "불허" },
]
const BOOL_OPTIONS_EXIST: Array<{ value: "true" | "false"; label: string }> = [
  { value: "true", label: "있음" },
  { value: "false", label: "없음" },
]
const RETENTION_OPTIONS = POST_RETENTION_OPTIONS.map(days => ({
  value: String(days) as `${PostRetentionDays}`,
  label: `${days}일`,
}))
const SAMPLE_OPTIONS: Array<{ value: "true" | "false"; label: string }> = [
  { value: "true", label: "제공" },
  { value: "false", label: "제공 안 함" },
]
const PERIOD_OPTIONS: Array<{ value: SecondaryUsePeriodType; label: string }> =
  [
    { value: "FIXED", label: "기간 지정" },
    { value: "UNLIMITED", label: "무기한" },
  ]

/**
 * 시안 B1 「콘텐츠 의무」 — 게시 포맷·수량(합계 1 이상) · 게시 완료 기한(기본 = 공구 종료일) ·
 * 게시 유지(30 · 60 · 90일) · 2차 활용권/기간 · 브랜드 사전 검수 · 샘플(제공 / 제공 안 함 + 구성 40자).
 * 이행 확인은 연결·소통 대화방에서 당사자끼리 한다. 게시 유지 · 샘플은 서버가 받기 전엔 DEV에서만 그린다.
 */
export default function ContentCard(props: ContentCardProps) {
  const { form, fromProposal = false } = props
  const { values, set } = form
  const [isDueOpen, setIsDueOpen] = useState(false)

  const monthsDisabled =
    !values.secondaryUseAllowed || values.secondaryUsePeriodType === "UNLIMITED"
  const dueDate = values.contentDueDate ? dayjs(values.contentDueDate) : null
  const endDate = values.groupBuyEndAt ? dayjs(values.groupBuyEndAt) : null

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
    <DetailCard
      title="콘텐츠 의무"
      note="인스타그램 고정 · 이행 확인은 연결·소통 대화방에서 당사자끼리"
    >
      <div id="contract-card-content">
        <FormRow label="게시 포맷·수량" required>
          <div className="flex flex-wrap items-center gap-2">
            {countInput("피드", "contentFeedCount")}
            {countInput("릴스", "contentReelsCount")}
            {countInput("스토리", "contentStoryCount")}
            <span className="text-[12px] text-sz-n-600">개</span>
          </div>
          <div className={HINT_CLASS}>
            세 값의 <b className="text-sz-n-700">합계가 1 이상</b>이어야 해요.
          </div>
        </FormRow>

        <FormRow label="게시 완료 기한" required>
          <DateTriggerButton
            className="min-w-[200px]"
            value={dueDate ? dueDate.format("YYYY.MM.DD") : null}
            placeholder="기한을 선택해 주세요"
            onClick={() => setIsDueOpen(true)}
          />
          <div className={HINT_CLASS}>
            위{" "}
            <b className="text-sz-n-700">
              게시 포맷·수량 전부를 이 날짜까지 올려야
            </b>{" "}
            해요. 기본값은 공구 종료일이에요. 게시 여부는 인플루언서가{" "}
            <b className="text-sz-n-700">연결·소통 대화방에 링크를 공유</b>해
            브랜드와 직접 확인해요.
          </div>
        </FormRow>

        <FormRow label="게시 유지">
          <SegmentedControl
            options={RETENTION_OPTIONS}
            value={String(values.postRetentionDays) as `${PostRetentionDays}`}
            onChange={value =>
              set({ postRetentionDays: Number(value) as PostRetentionDays })
            }
          />
          <div className={HINT_CLASS}>
            공구가 끝난 날부터 게시물을 지우거나 비공개로 바꾸지 않는
            기간이에요(계약서 제8조③). 스토리는 해당하지 않아요.
            {fromProposal && " 제안서의 게시 유지 값이에요."}
          </div>
        </FormRow>

        <FormRow label="2차 활용권">
          <SegmentedControl
            options={BOOL_OPTIONS_ALLOW}
            value={values.secondaryUseAllowed ? "true" : "false"}
            onChange={value => set({ secondaryUseAllowed: value === "true" })}
          />
          <div className={HINT_CLASS}>
            브랜드가 게시물을 광고·상세페이지에 다시 쓰는 권리예요. 허용하면
            쓰는 곳을 아래 「2차 활용 범위」에 적을 수 있어요.
          </div>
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
          <div className={HINT_CLASS}>
            2차 활용을 <b className="text-sz-n-700">허용</b>한 경우에만
            입력해요. <b className="text-sz-n-700">무기한</b>을 고르면 개월 칸이
            꺼져요.
          </div>
        </FormRow>

        {/* 계약서 생성규격 v1.5 `2차활용범위`(제9조) — 허용일 때만 · 비우면 「따로 정하지 않음」 */}
        {values.secondaryUseAllowed && (
          <FormRow label="2차 활용 범위">
            <input
              className={cn(INPUT_CLASS, "w-[420px] max-w-full")}
              placeholder="예: 브랜드 공식 인스타그램 · 자사몰 상세페이지"
              maxLength={SECONDARY_USE_SCOPE_MAX_LENGTH}
              value={values.secondaryUseScope}
              onChange={event => set({ secondaryUseScope: event.target.value })}
            />
            <div className={HINT_CLASS}>
              선택 · {SECONDARY_USE_SCOPE_MAX_LENGTH}자까지 · 비워 두면 계약서에
              「따로 정하지 않음」으로 들어가요.
            </div>
          </FormRow>
        )}

        <FormRow label="브랜드 사전 검수">
          <SegmentedControl
            options={BOOL_OPTIONS_EXIST}
            value={values.brandPreReview ? "true" : "false"}
            onChange={value => set({ brandPreReview: value === "true" })}
          />
          <div className={HINT_CLASS}>
            브랜드가 게시 전에 콘텐츠를 확인하고 수정을 요청할 수 있는지예요.{" "}
            <b className="text-sz-n-700">있음</b>이면 인플루언서는 게시 전
            초안을 연결·소통 대화방으로 보내고, 브랜드 확인 없이 올린 콘텐츠는
            이행으로 보지 않아요.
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
              className={cn(INPUT_CLASS, "w-[300px] max-w-full")}
              placeholder="구성(예: 본품 1개)"
              maxLength={SAMPLE_COMPOSITION_MAX_LENGTH}
              disabled={!values.sampleProvided}
              value={values.sampleComposition}
              onChange={event => set({ sampleComposition: event.target.value })}
            />
          </div>
          <div className={HINT_CLASS}>
            콘텐츠를 만들 때 쓰는 샘플이에요. 계약이 성립한 날부터 3영업일 안에
            보내고, 이미 보낸 샘플도 여기에 적어요(계약서 제12조). 구성은{" "}
            {SAMPLE_COMPOSITION_MAX_LENGTH}자까지, 비워 두면 「따로 정하지
            않음」으로 들어가요.
            {fromProposal && " 제안서의 샘플 값이에요."}
          </div>
        </FormRow>

        <Notice tone="neutral" className="mt-3">
          외부 SNS 연동이 없어 게시 여부는 시스템이 판정하지 않아요.
          인플루언서가{" "}
          <b className="font-semibold">연결·소통 대화방에 게시물 링크를 공유</b>
          하고 브랜드가 그 자리에서 확인해요.{" "}
          <b className="font-semibold">운영팀을 거치지 않아요.</b>
        </Notice>
      </div>

      {isDueOpen && (
        <DateTimePickerModal
          title="게시 완료 기한"
          minDate={dayjs().startOf("day")}
          maxDate={null}
          value={dueDate ?? endDate}
          marker={dayjs()}
          withTime={false}
          note={
            <>
              게시 포맷·수량 전부를 올려야 하는 날짜예요. 기본값은 공구 종료일
              {endDate ? `(${endDate.format("YYYY.MM.DD")})` : ""}이에요.
            </>
          }
          submitLabel="적용"
          renderSummary={value =>
            value ? value.format("YYYY.MM.DD") : "기한을 선택해 주세요"
          }
          onCancel={() => setIsDueOpen(false)}
          onSubmit={value => {
            set({ contentDueDate: value.format("YYYY-MM-DD") })
            setIsDueOpen(false)
          }}
        />
      )}
    </DetailCard>
  )
}
