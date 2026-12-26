import BrandAvatar from "@/common/components/ProfileAvatar/BrandAvatar"
import SegmentedControl from "@/features/contracts/components/shared/SegmentedControl"
import SuffixInput from "@/features/contracts/components/shared/SuffixInput"
import {
  INPUT_CLASS,
  INPUT_ERROR_CLASS,
  SELECT_CLASS,
} from "@/features/contracts/components/shared/styles"
import {
  Check,
  CountInput,
  CountTextarea,
  EditorCard,
  Err,
  Hint,
  OptButton,
  Row,
} from "@/features/proposals/components/editor/parts"
import {
  NARROW_INPUT,
  toNumberOrNull,
  toProposalItem,
  toRateOrNull,
} from "@/features/proposals/utils/editor"
import {
  LOWEST_PRICE_LINE,
  PROPOSAL_ITEM_MAX,
  PROPOSAL_LIMITS,
  REPLY_DAYS_OPTIONS,
  SALES_METHOD,
} from "@/features/proposals/constants"
import {
  discountRate,
  formatNumber,
  formatWon,
  itemReward,
  optionPrices,
  rewardRateRangeLabel,
} from "@/features/proposals/utils/calc"
import { dispatchLabel } from "@/features/proposals/utils/summary"
import {
  earliestStartDate,
  periodLength,
} from "@/features/proposals/utils/period"
import type { ProposalErrors } from "@/features/proposals/utils/validate"
import type {
  ProposalContent,
  ProposalContentGuide,
  ProposalItem,
  ProposalPeriodType,
  ProposalPostTiming,
  ProposalPricePublic,
  ProposalProductOption,
  ProposalReplyDays,
  ProposalSampleType,
} from "@/features/proposals/types"
import { cn } from "@/lib/utils"
import dayjs from "dayjs"

export interface CardProps {
  content: ProposalContent
  onChange: (patch: Partial<ProposalContent>) => void
  /** 저장을 한 번 누른 뒤에만 빨간 칸을 보인다(P2a) */
  errors: ProposalErrors | null
}

const STORE_BASIC_PATH = "/store/basic"

/** 다른 메뉴로 가는 글자 링크는 새 탭(작성 화면이 남아 확인 창이 필요 없다 · P4b) */
function NewTabLink(props: { href: string; children: string }) {
  return (
    <a
      href={props.href}
      target="_blank"
      rel="noreferrer"
      className="whitespace-nowrap text-[12px] text-sz-accent-600 hover:underline"
    >
      {props.children}
    </a>
  )
}

/** 제안서 정보 — 문서 1쪽 머리와 「회신 방법」 */
export function InfoCard(props: CardProps) {
  const { content, onChange, errors } = props
  return (
    <EditorCard
      section="info"
      title="제안서 정보"
      note="문서 1쪽 머리와 「회신 방법」에 들어가요"
    >
      <Row label="제안서 제목" required>
        <CountInput
          aria-label="제안서 제목"
          value={content.title}
          onChange={title => onChange({ title })}
          maxLength={PROPOSAL_LIMITS.title}
          placeholder="예) 겨울 보습 라인 공구 제안"
          isError={Boolean(errors?.title)}
        />
        <Err>{errors?.title}</Err>
        <Hint>2~30자 · [제안] 목록에서도 이 제목으로 찾아요</Hint>
      </Row>
      <Row label="회신 기한">
        <div className="flex items-center gap-2">
          <span className="text-[12px] text-sz-n-600">보낸 날부터</span>
          <SegmentedControl
            options={REPLY_DAYS_OPTIONS}
            value={`${content.replyDays}` as `${ProposalReplyDays}`}
            onChange={value =>
              onChange({ replyDays: Number(value) as ProposalReplyDays })
            }
          />
        </div>
        <Hint>
          「12.29까지」처럼 날짜로 · 문서 머리와 「진행 일정」 첫 줄에 들어가요
          · 기한이 지나면 자동으로 마감돼 수락 · 거절을 받을 수 없어요
        </Hint>
      </Row>
      <Row label="담당자" required>
        <div className="grid grid-cols-2 gap-2">
          <input
            aria-label="담당자 이름"
            className={cn(
              INPUT_CLASS,
              errors?.manager &&
                !content.managerName.trim() &&
                INPUT_ERROR_CLASS
            )}
            value={content.managerName}
            maxLength={20}
            placeholder="이름"
            onChange={event => onChange({ managerName: event.target.value })}
          />
          <input
            aria-label="담당자 이메일"
            className={cn(
              INPUT_CLASS,
              errors?.manager &&
                !content.managerEmail.trim() &&
                INPUT_ERROR_CLASS
            )}
            value={content.managerEmail}
            maxLength={100}
            placeholder="이메일"
            onChange={event => onChange({ managerEmail: event.target.value })}
          />
        </div>
        <div className="mt-1.5 flex items-center gap-3">
          <Check
            checked={content.showManagerPhone}
            onChange={showManagerPhone => onChange({ showManagerPhone })}
          >
            전화번호도 보여 주기
          </Check>
          <input
            aria-label="담당자 전화번호"
            className={cn(INPUT_CLASS, "w-40")}
            value={content.managerPhone ?? ""}
            placeholder="010-0000-0000"
            maxLength={13}
            disabled={!content.showManagerPhone}
            onChange={event =>
              onChange({ managerPhone: event.target.value || null })
            }
          />
        </div>
        <Err>{errors?.manager}</Err>
        <Hint>
          계정 정보로 채워 뒀어요 · 「회신 방법」 문의 줄에 이름과 이메일이
          들어가요
        </Hint>
      </Row>
    </EditorCard>
  )
}

/** 1 브랜드 소개 — 기본정보 관리 > 계정의 브랜드 프로필과 같은 값 */
export function BrandCard(props: CardProps) {
  const { content, onChange } = props
  const brand = content.brand
  return (
    <EditorCard
      section="brand"
      no={1}
      title="브랜드 소개"
      note="기본정보 관리 > 계정의 브랜드 프로필과 같은 값"
    >
      <Row label="브랜드" readOnly>
        <div className="flex items-center gap-3">
          <BrandAvatar src={brand.imageUrl} size={40} />
          <div className="min-w-0">
            <b className="block text-[13px] font-semibold">{brand.brandName}</b>
            <span className="block text-[12px] text-sz-n-500">
              공식 채널 {brand.siteUrl ?? "—"}
            </span>
          </div>
          <span className="ml-auto">
            <NewTabLink href={STORE_BASIC_PATH}>프로필에서 바꾸기 ↗</NewTabLink>
          </span>
        </div>
      </Row>
      <Row label="소개">
        <CountTextarea
          ariaLabel="브랜드 소개"
          value={brand.description}
          maxLength={PROPOSAL_LIMITS.brandDescription}
          onChange={description =>
            onChange({ brand: { ...brand, description } })
          }
          hint={
            <>
              문서에는 앞 300자까지 들어가요 ·{" "}
              <b>여기서 고치면 프로필도 같이 바뀌어요</b>
            </>
          }
        />
      </Row>
      <Row label="대표 실적">
        <CountInput
          aria-label="대표 실적"
          value={content.achievement ?? ""}
          onChange={value => onChange({ achievement: value || null })}
          maxLength={PROPOSAL_LIMITS.achievement}
          placeholder="예) 누적 판매 12만 개 · 재구매율 38%"
        />
        <Hint>선택 · 판매 실적 · 수상처럼 확인할 수 있는 사실만</Hint>
      </Row>
    </EditorCard>
  )
}

/** 2 상품 소개 — 3번에서 고른 상품 · 특장점 최대 3줄 */
export function IntroCard(props: CardProps) {
  const { content, onChange } = props
  const setHighlight = (index: number, line: number, value: string) => {
    const items = content.items.map((item, i) => {
      if (i !== index) return item
      const highlights = [...item.highlights]
      while (highlights.length < PROPOSAL_LIMITS.highlightLines)
        highlights.push("")
      highlights[line] = value
      return { ...item, highlights }
    })
    onChange({ items })
  }
  return (
    <EditorCard
      section="intro"
      no={2}
      title="상품 소개"
      note="3번에서 고른 상품이 그대로 나와요 · 이미지는 자동"
    >
      {content.items.length === 0 ? (
        <div className="text-[12px] text-sz-n-500">
          3 상품 · 공구가에서 상품을 고르면 여기에 나와요
        </div>
      ) : (
        <div className="rounded-[6px] border border-sz-n-200">
          {content.items.map((item, index) => (
            <div
              key={item.productId}
              className="grid grid-cols-[150px_minmax(0,1fr)] items-start gap-3 border-b border-sz-n-100 p-3 last:border-b-0"
            >
              <b className="text-[13px] leading-8 font-medium">
                {item.productName}
              </b>
              <div className="flex flex-col gap-1.5">
                {Array.from({ length: PROPOSAL_LIMITS.highlightLines }).map(
                  (_, line) => (
                    <CountInput
                      key={line}
                      aria-label={`${item.productName} 특장점 ${line + 1}`}
                      value={item.highlights[line] ?? ""}
                      onChange={value => setHighlight(index, line, value)}
                      maxLength={PROPOSAL_LIMITS.highlight}
                      placeholder={line === 0 ? "특장점 한 줄" : ""}
                    />
                  )
                )}
              </div>
            </div>
          ))}
        </div>
      )}
      <Hint>
        선택 · 상품마다 특장점 최대 3줄 · 특장점을 쓴 상품만 문서 「상품
        소개」에 나와요
      </Hint>
    </EditorCard>
  )
}

/** 3 상품 · 공구가 — 진열 상품에서 최대 10개 */
export function ItemsCard(
  props: CardProps & { products: Array<ProposalProductOption> }
) {
  const { content, onChange, errors, products } = props
  const chosen = new Set(content.items.map(item => item.productId))
  const isFull = content.items.length >= PROPOSAL_ITEM_MAX
  const unused = products.filter(product => !chosen.has(product.productId))

  const setItem = (index: number, patch: Partial<ProposalItem>) =>
    onChange({
      items: content.items.map((item, i) =>
        i === index ? { ...item, ...patch } : item
      ),
    })
  const replaceProduct = (index: number, productId: number) => {
    const product = products.find(p => p.productId === productId)
    if (!product) return
    onChange({
      items: content.items.map((item, i) =>
        i === index ? toProposalItem(product) : item
      ),
    })
  }
  const removeItem = (index: number) =>
    onChange({ items: content.items.filter((_, i) => i !== index) })
  const addItem = () => {
    if (isFull || unused.length === 0) return
    onChange({ items: [...content.items, toProposalItem(unused[0])] })
  }

  return (
    <EditorCard
      section="items"
      no={3}
      title="상품 · 공구가"
      note="진열 상품에서 최대 10개 · 계약 상품 한도와 같아요"
    >
      <div className="rounded-[6px] border border-sz-n-200">
        {content.items.map((item, index) => {
          const rowError = errors?.itemRows[index]
          const discount = discountRate(item)
          const reward = itemReward(item)
          return (
            <div
              key={item.productId}
              className="grid grid-cols-[24px_minmax(0,1fr)_26px] items-center gap-x-2.5 gap-y-2.5 border-b border-sz-n-100 p-3 last:border-b-0"
            >
              <span className="text-center text-[12px] tabular-nums text-sz-n-400">
                {index + 1}
              </span>
              <div className="flex items-center gap-3">
                <select
                  aria-label={`제안 상품 ${index + 1}`}
                  className={cn(SELECT_CLASS, "min-w-0 flex-1")}
                  value={item.productId}
                  onChange={event =>
                    replaceProduct(index, Number(event.target.value))
                  }
                >
                  <option value="" disabled>
                    상품을 선택해 주세요
                  </option>
                  {products
                    .filter(
                      p =>
                        p.productId === item.productId ||
                        !chosen.has(p.productId)
                    )
                    .map(p => (
                      <option key={p.productId} value={p.productId}>
                        {p.productName}
                      </option>
                    ))}
                </select>
                <span className="text-[12px] whitespace-nowrap text-sz-n-500">
                  정가 · 자동{" "}
                  <b className="font-medium tabular-nums text-sz-n-900">
                    {formatWon(item.regularPrice)}
                  </b>
                </span>
              </div>
              <button
                type="button"
                aria-label="상품 빼기"
                onClick={() => removeItem(index)}
                className="text-center text-[12px] text-sz-n-400 hover:text-sz-danger-text"
              >
                ✕
              </button>
              <div className="col-start-2 grid grid-cols-4 gap-3">
                <div>
                  <label className="mb-1 block text-[11px] font-medium text-sz-n-500">
                    공구가<span className="ml-0.5 text-sz-danger-text">*</span>
                  </label>
                  <SuffixInput
                    aria-label="공구가"
                    inputMode="numeric"
                    className="text-right tabular-nums"
                    suffix="원"
                    value={
                      item.groupBuyPrice === null
                        ? ""
                        : formatNumber(item.groupBuyPrice)
                    }
                    isError={Boolean(rowError?.price)}
                    onChange={raw =>
                      setItem(index, { groupBuyPrice: toNumberOrNull(raw, 9) })
                    }
                  />
                  <Err>{rowError?.price}</Err>
                </div>
                <div>
                  <label className="mb-1 block text-[11px] font-medium text-sz-n-500">
                    할인율 · 자동
                  </label>
                  <div className="text-[13px] leading-8 tabular-nums">
                    {discount !== null ? `${discount}%` : "—"}
                  </div>
                </div>
                <div>
                  <label className="mb-1 block text-[11px] font-medium text-sz-n-500">
                    리워드율
                    <span className="ml-0.5 text-sz-danger-text">*</span>
                  </label>
                  <SuffixInput
                    aria-label="리워드율"
                    inputMode="decimal"
                    className="text-right tabular-nums"
                    suffix="%"
                    value={
                      item.rewardRate === null ? "" : String(item.rewardRate)
                    }
                    isError={Boolean(rowError?.rate)}
                    onChange={raw =>
                      setItem(index, { rewardRate: toRateOrNull(raw) })
                    }
                  />
                  <Err>{rowError?.rate}</Err>
                </div>
                <div>
                  <label className="mb-1 block text-[11px] font-medium text-sz-n-500">
                    1개당 리워드 · 자동
                  </label>
                  <div className="text-[13px] leading-8 tabular-nums">
                    {reward !== null ? formatWon(reward) : "—"}
                  </div>
                </div>
              </div>
              <div className="col-start-2 rounded-[6px] border border-sz-n-100 bg-sz-n-50 px-2.5 py-1">
                {item.options.length === 0 ? (
                  <div className="py-1 text-[11px] text-sz-n-500">
                    옵션 없는 상품이에요
                  </div>
                ) : (
                  <>
                    <div className="grid h-6 grid-cols-[minmax(0,1.6fr)_repeat(4,minmax(0,1fr))] items-center gap-x-3 text-[11px] font-medium text-sz-n-500">
                      <span>옵션 · 상품 관리에서</span>
                      <span className="text-right">옵션가</span>
                      <span className="text-right">정가</span>
                      <span className="text-right">공구가</span>
                      <span className="text-right">1개당 리워드</span>
                    </div>
                    {item.options.map(option => {
                      const prices = optionPrices(item, option.extraPrice)
                      return (
                        <div
                          key={option.optionName}
                          className="grid h-7 grid-cols-[minmax(0,1.6fr)_repeat(4,minmax(0,1fr))] items-center gap-x-3 border-t border-sz-n-100 text-[12px] tabular-nums"
                        >
                          <span className="truncate">
                            └ {option.optionName}
                            {option.representative && (
                              <span className="ml-1 text-[11px] text-sz-n-500">
                                대표
                              </span>
                            )}
                          </span>
                          <span className="text-right text-sz-n-500">
                            {option.extraPrice
                              ? `+${formatNumber(option.extraPrice)}`
                              : ""}
                          </span>
                          <span className="text-right">
                            {formatNumber(prices.regular)}
                          </span>
                          <span className="text-right">
                            {prices.price !== null
                              ? formatNumber(prices.price)
                              : "—"}
                          </span>
                          <span className="text-right">
                            {prices.reward !== null
                              ? formatNumber(prices.reward)
                              : "—"}
                          </span>
                        </div>
                      )
                    })}
                  </>
                )}
              </div>
            </div>
          )
        })}
        {content.items.length === 0 && (
          <div className="p-4 text-center text-[12px] text-sz-n-500">
            제안할 상품을 추가해 주세요
          </div>
        )}
      </div>
      <button
        type="button"
        onClick={addItem}
        disabled={isFull || unused.length === 0}
        className="mt-2 w-full rounded-[6px] border border-dashed border-sz-n-300 bg-white p-[9px] text-[12px] text-sz-n-600 hover:border-sz-accent-500 hover:bg-sz-accent-50 hover:text-sz-accent-600 disabled:cursor-not-allowed disabled:border-sz-n-200 disabled:bg-sz-n-50 disabled:text-sz-n-400"
      >
        + 상품 추가
        <span className="ml-2 tabular-nums text-sz-n-400">
          {content.items.length} / {PROPOSAL_ITEM_MAX}
        </span>
      </button>
      {isFull && (
        <div className="mt-1.5 text-center text-[11px] text-sz-n-500">
          제안 상품은 최대 10개예요. 다른 상품을 넣으려면 하나를 빼 주세요.
        </div>
      )}
      <Err>{errors?.items}</Err>
      <Hint>
        공구가는 <b>정가 이하 · 10원 단위</b>, 리워드율은 <b>0~90%</b>예요(계약
        작성과 같은 규칙) · 옵션은 상품 관리의 옵션 목록을 그대로 가져와요 ·
        옵션 공구가 = 공구가 + 옵션가 · 문서에는 상품명 아래 「구성」 한 줄로
        들어가요
      </Hint>

      <div className="mt-3.5 border-t border-sz-n-100 pt-3">
        <Row label="협의">
          <Check
            checked={content.negotiable}
            onChange={negotiable => onChange({ negotiable })}
          >
            공구가 · 리워드율은 협의할 수 있어요
          </Check>
        </Row>
        <Row label="가격 조건">
          {/* 12.20 대표 「선택으로 하지 말고 필수로」 — 끌 수 없는 고정 줄 */}
          <Check checked disabled>
            {LOWEST_PRICE_LINE}
          </Check>
          <Hint>
            모든 제안서에 들어가요 · 끌 수 없어요 · 계약서 제10조(최저가 판매)와
            같은 약속이라, 다른 판매처 가격을 먼저 확인해 주세요
          </Hint>
        </Row>
        <Row label="소비자 혜택">
          <CountInput
            aria-label="소비자 혜택"
            value={content.consumerBenefit ?? ""}
            onChange={value => onChange({ consumerBenefit: value || null })}
            maxLength={PROPOSAL_LIMITS.consumerBenefit}
            placeholder="예) 2만원 이상 구매 시 미니 토너 증정"
          />
          <Hint>선택 · 사은품처럼 공구에서만 주는 혜택</Hint>
        </Row>
      </div>
    </EditorCard>
  )
}

const PERIOD_OPTIONS: Array<{ value: ProposalPeriodType; label: string }> = [
  { value: "DATES", label: "날짜 지정" },
  { value: "DAYS", label: "일수만" },
]
const SAMPLE_OPTIONS: Array<{ value: ProposalSampleType; label: string }> = [
  { value: "BEFORE", label: "먼저 보내 드려요" },
  { value: "AFTER_CONFIRM", label: "공구 확정 뒤 보내요" },
  { value: "NONE", label: "없음" },
]

/** 4 진행 조건 — 리워드 · 기간 · 샘플 · 판매 방식 */
export function ConditionsCard(props: CardProps) {
  const { content, onChange, errors } = props
  const rateRange = rewardRateRangeLabel(content)
  const days = periodLength(content)
  const minStart = earliestStartDate(content).format("YYYY-MM-DD")
  const fixedFeeNone = content.fixedFee === null

  return (
    <EditorCard
      section="conditions"
      no={4}
      title="진행 조건"
      note="리워드 · 기간 · 샘플 · 판매 방식"
    >
      <Row label="리워드율" readOnly>
        <span className="text-[13px]">
          {rateRange ? `공구가의 ${rateRange}` : "—"}
          <span className="ml-2 text-[12px] text-sz-n-500">
            자동 · 위 상품별 리워드율에서
          </span>
        </span>
      </Row>
      <Row label="고정 지급비" required>
        <div className="flex items-center gap-3">
          <SuffixInput
            aria-label="고정 지급비"
            inputMode="numeric"
            className="text-right tabular-nums"
            wrapperClassName="w-44"
            suffix="원"
            value={
              content.fixedFee === null ? "" : formatNumber(content.fixedFee)
            }
            onChange={raw => onChange({ fixedFee: toNumberOrNull(raw, 9) })}
          />
          <Check
            checked={fixedFeeNone}
            onChange={checked => onChange({ fixedFee: checked ? null : 0 })}
          >
            없음
          </Check>
        </div>
        <Hint>
          판매 리워드와 별도로 드리는 금액이에요 · 「없음」이면 문서에서 줄이
          빠져요
        </Hint>
      </Row>
      <Row label="공구 기간" required>
        <div
          className={cn(
            "inline-flex rounded-[6px]",
            errors?.period &&
              !content.periodType &&
              "ring-1 ring-sz-danger-text"
          )}
        >
          <SegmentedControl
            options={PERIOD_OPTIONS}
            value={content.periodType}
            onChange={periodType => onChange({ periodType })}
          />
        </div>
        {content.periodType === "DATES" && (
          <div className="mt-2 flex items-center gap-2">
            <input
              type="date"
              aria-label="공구 시작일"
              className={cn(INPUT_CLASS, errors?.period && INPUT_ERROR_CLASS)}
              min={minStart}
              value={content.startDate ?? ""}
              onChange={event =>
                onChange({ startDate: event.target.value || null })
              }
            />
            <span className="text-sz-n-500">~</span>
            <input
              type="date"
              aria-label="공구 끝나는 날"
              className={cn(INPUT_CLASS, errors?.period && INPUT_ERROR_CLASS)}
              min={content.startDate ?? minStart}
              value={content.endDate ?? ""}
              onChange={event =>
                onChange({ endDate: event.target.value || null })
              }
            />
            {days !== null && (
              <span className="text-[12px] tabular-nums text-sz-n-600">
                {days}일
              </span>
            )}
          </div>
        )}
        {content.periodType === "DAYS" && (
          <div className="mt-2 flex items-center gap-2">
            <input
              aria-label="공구 일수"
              inputMode="numeric"
              className={cn(NARROW_INPUT, errors?.period && INPUT_ERROR_CLASS)}
              value={content.periodDays ?? ""}
              onChange={event =>
                onChange({ periodDays: toNumberOrNull(event.target.value, 2) })
              }
            />
            <span className="text-[12px] text-sz-n-600">
              일 · 날짜는 협의해요
            </span>
          </div>
        )}
        <div className="mt-1">
          <Check
            checked={content.periodNegotiable}
            onChange={periodNegotiable => onChange({ periodNegotiable })}
          >
            조율할 수 있어요
          </Check>
        </div>
        <Err>{errors?.period}</Err>
        <Hint>
          날짜 지정 = 시작일과 끝나는 날을 골라요 · 일수만 = 「7일」처럼 길이만
          정하고 날짜는 협의해요 · 3~30일 · 시작일은 회신 기한 7일 뒤(
          {dayjs(minStart).format("MM.DD")})부터 고를 수 있어요 · 미리 골라져
          있지 않아요
        </Hint>
      </Row>
      <Row label="샘플" required>
        <SegmentedControl
          options={SAMPLE_OPTIONS}
          value={content.sampleType}
          onChange={sampleType => onChange({ sampleType })}
        />
        {content.sampleType && content.sampleType !== "NONE" && (
          <div className="mt-2">
            <CountInput
              aria-label="샘플 구성"
              value={content.sampleComposition ?? ""}
              onChange={value => onChange({ sampleComposition: value || null })}
              maxLength={PROPOSAL_LIMITS.sampleComposition}
              placeholder="예) 수분 크림 60ml 본품 1개"
            />
          </div>
        )}
        <Err>{errors?.sample}</Err>
        <Hint>샘플 구성은 선택 · 받을 주소는 연결된 뒤 대화에서 물어봐요</Hint>
      </Row>
      <Row label="판매 방식" readOnly>
        <span className="text-[13px]">
          {SALES_METHOD.title}
          <span className="ml-2 text-[12px] text-sz-n-500">
            자동 · {SALES_METHOD.detail}
          </span>
        </span>
      </Row>
    </EditorCard>
  )
}

const POST_OPTIONS: Array<{ value: ProposalPostTiming; label: string }> = [
  { value: "OPEN_DAY", label: "오픈 당일" },
  { value: "DAY_BEFORE_OPEN", label: "오픈 하루 전" },
  { value: "ANYTIME", label: "공구 기간 안에 자유롭게" },
]
const RETENTION_OPTIONS = [
  { value: "NONE", label: "정하지 않음" },
  { value: "30", label: "30일" },
  { value: "60", label: "60일" },
  { value: "90", label: "90일" },
] as const
const REVISION_OPTIONS = [
  { value: "1", label: "1회" },
  { value: "2", label: "2회" },
  { value: "NONE", label: "정하지 않음" },
] as const
const PRICE_OPTIONS: Array<{ value: ProposalPricePublic; label: string }> = [
  { value: "ALLOWED", label: "게시물에 적어도 돼요" },
  { value: "LINK_ONLY", label: "링크에서만 보여 주세요" },
]

/** 6 콘텐츠 가이드 — 촬영 방식은 인플루언서에게 */
export function ContentGuideCard(props: CardProps) {
  const { content, onChange, errors } = props
  const guide = content.contentGuide
  const setGuide = (patch: Partial<ProposalContentGuide>) =>
    onChange({ contentGuide: { ...guide, ...patch } })
  const countInput = (
    label: string,
    key: "feedCount" | "reelsCount" | "storyCount"
  ) => (
    <span className="flex items-center gap-1.5">
      <span className="text-[12px] text-sz-n-600">{label}</span>
      <input
        aria-label={`${label} 수량`}
        inputMode="numeric"
        className={cn(NARROW_INPUT, errors?.content && INPUT_ERROR_CLASS)}
        value={guide[key]}
        onChange={event =>
          setGuide({ [key]: toNumberOrNull(event.target.value, 2) ?? 0 })
        }
      />
      <span className="text-[12px] text-sz-n-600">개</span>
    </span>
  )

  return (
    <EditorCard
      section="content"
      no={6}
      title="콘텐츠 가이드"
      note="촬영 방식은 인플루언서에게 맡겨요"
    >
      <Row label="콘텐츠 · 수량" required>
        <div className="flex flex-wrap items-center gap-4">
          {countInput("피드", "feedCount")}
          {countInput("릴스", "reelsCount")}
          {countInput("스토리", "storyCount")}
        </div>
        <Err>{errors?.content}</Err>
        <Hint>합계 1개 이상 · 계약서 콘텐츠 의무와 같은 칸이에요</Hint>
      </Row>
      <Row label="게시 시점">
        <SegmentedControl
          options={POST_OPTIONS}
          value={guide.postTiming}
          onChange={postTiming => setGuide({ postTiming })}
        />
        <div className="mt-2 flex items-center gap-2">
          <span className="text-[12px] text-sz-n-600">예고 스토리</span>
          <OptButton
            on={guide.teaserTiming === "TWO_DAYS_BEFORE"}
            onClick={() =>
              setGuide({
                teaserTiming:
                  guide.teaserTiming === "TWO_DAYS_BEFORE"
                    ? null
                    : "TWO_DAYS_BEFORE",
              })
            }
          >
            오픈 2일 전
          </OptButton>
          <OptButton
            on={guide.teaserTiming === "DAY_BEFORE"}
            onClick={() =>
              setGuide({
                teaserTiming:
                  guide.teaserTiming === "DAY_BEFORE" ? null : "DAY_BEFORE",
              })
            }
          >
            오픈 하루 전
          </OptButton>
        </div>
        <Hint>
          문서 「진행 일정」에 「콘텐츠 게시」 줄로 들어가요 · 예고 스토리는
          선택
        </Hint>
      </Row>
      <Row label="게시 유지">
        <div className="flex items-center gap-2">
          <span className="text-[12px] text-sz-n-600">공구 마감 뒤</span>
          <SegmentedControl
            options={[...RETENTION_OPTIONS]}
            value={guide.retentionDays ? `${guide.retentionDays}` : "NONE"}
            onChange={value =>
              setGuide({
                retentionDays:
                  value === "NONE" ? null : (Number(value) as 30 | 60 | 90),
              })
            }
          />
        </div>
      </Row>
      <Row label="강조할 점">
        <CountInput
          aria-label="강조할 점"
          value={guide.emphasis ?? ""}
          onChange={value => setGuide({ emphasis: value || null })}
          maxLength={PROPOSAL_LIMITS.emphasis}
        />
      </Row>
      <Row label="꼭 넣어 주세요">
        <CountInput
          aria-label="꼭 넣어 주세요"
          value={guide.mustInclude ?? ""}
          onChange={value => setGuide({ mustInclude: value || null })}
          maxLength={PROPOSAL_LIMITS.mustInclude}
        />
        <Hint>선택 · 계정 태그 · 해시태그</Hint>
      </Row>
      <Row label="구매 링크" readOnly>
        <span className="text-[13px]">
          스토리 링크 스티커 · 프로필 링크에 쇼룸 링크
          <span className="ml-2 text-[12px] text-sz-n-500">자동</span>
        </span>
      </Row>
      <Row label="사전 검수">
        <div className="flex flex-wrap items-center gap-3">
          <SegmentedControl
            options={[
              { value: "YES", label: "있음" },
              { value: "NO", label: "없음" },
            ]}
            value={guide.preReview ? "YES" : "NO"}
            onChange={value => setGuide({ preReview: value === "YES" })}
          />
          {guide.preReview && (
            <span className="flex items-center gap-2">
              <span className="text-[12px] text-sz-n-600">수정 요청</span>
              <SegmentedControl
                options={[...REVISION_OPTIONS]}
                value={guide.revisionCount ? `${guide.revisionCount}` : "NONE"}
                onChange={value =>
                  setGuide({
                    revisionCount:
                      value === "NONE" ? null : (Number(value) as 1 | 2),
                  })
                }
              />
            </span>
          )}
        </div>
        <Hint>
          있음 = 일정에 「콘텐츠 초안 공유」 줄, 콘텐츠 가이드에 「초안 수정」
          줄이 생겨요
        </Hint>
      </Row>
      <Row label="피해야 할 표현">
        <CountInput
          aria-label="피해야 할 표현"
          value={guide.avoidExpressions ?? ""}
          onChange={value => setGuide({ avoidExpressions: value || null })}
          maxLength={PROPOSAL_LIMITS.avoidExpressions}
        />
      </Row>
      <Row label="가격 공개">
        <SegmentedControl
          options={PRICE_OPTIONS}
          value={guide.pricePublic}
          onChange={pricePublic => setGuide({ pricePublic })}
        />
      </Row>
      <Row label="2차 활용">
        <div className="flex items-center gap-3">
          <SegmentedControl
            options={[
              { value: "YES", label: "원해요" },
              { value: "NO", label: "안 해요" },
            ]}
            value={guide.secondaryUse ? "YES" : "NO"}
            onChange={value =>
              setGuide({
                secondaryUse: value === "YES",
                secondaryUseMonths:
                  value === "YES" ? (guide.secondaryUseMonths ?? 6) : null,
              })
            }
          />
          {guide.secondaryUse && (
            <span className="flex items-center gap-1.5">
              <input
                aria-label="2차 활용 개월"
                inputMode="numeric"
                className={NARROW_INPUT}
                value={guide.secondaryUseMonths ?? ""}
                onChange={event =>
                  setGuide({
                    secondaryUseMonths: toNumberOrNull(event.target.value, 2),
                  })
                }
              />
              <span className="text-[12px] text-sz-n-600">개월</span>
            </span>
          )}
        </div>
        <Hint>브랜드 채널 · 광고 · 상세페이지에 게시물을 다시 쓰는 것</Hint>
      </Row>
      <Row label="광고 표기" readOnly>
        <span className="text-[13px]">
          게시물 첫 줄에 「유료광고 포함」
          <span className="ml-2 text-[12px] text-sz-n-500">자동</span>
        </span>
      </Row>
    </EditorCard>
  )
}

/** 7 배송 — 기본정보 관리의 배송 설정 값(제안서마다 쓰지 않음 · 12.15 대표) */
export function ShippingCard(props: CardProps) {
  const { content, onChange } = props
  return (
    <EditorCard
      section="shipping"
      no={7}
      title="배송"
      note="기본정보 관리의 배송 설정에서 가져와요"
    >
      <Row label="배송비" readOnly>
        <span className="text-[13px]">
          {content.shipping.feeLabel}
          <span className="ml-3">
            <NewTabLink href={STORE_BASIC_PATH}>배송 설정 바꾸기 ↗</NewTabLink>
          </span>
        </span>
      </Row>
      <Row label="발송 기한" readOnly>
        <span className="text-[13px]">
          {dispatchLabel(content.shipping.dispatchBusinessDays) ??
            "배송 설정에 발송 기한이 없어요"}
          {content.shipping.dispatchBusinessDays !== null && (
            <span className="ml-2 text-[12px] text-sz-n-500">
              주말 · 공휴일 빼고
            </span>
          )}
        </span>
      </Row>
      <Row label="준비 수량">
        <div className="flex items-center gap-2">
          <SuffixInput
            aria-label="준비 수량"
            inputMode="numeric"
            className="text-right tabular-nums"
            wrapperClassName="w-36"
            suffix="개"
            value={
              content.preparedQuantity === null
                ? ""
                : formatNumber(content.preparedQuantity)
            }
            onChange={raw =>
              onChange({ preparedQuantity: toNumberOrNull(raw, 7) })
            }
          />
          <span className="text-[12px] text-sz-n-500">상품 합계</span>
        </div>
        <Hint>선택 · 공구용으로 확보해 둔 재고</Hint>
      </Row>
    </EditorCard>
  )
}

/** 8 메모 — PDF · 제안 링크 · 안내문에는 들어가지 않는다(1220 프론트엔드용 2장 · 요청서 AB절) */
export function MemoCard(props: CardProps) {
  const { content, onChange, errors } = props
  return (
    <EditorCard section="memo" no={8} title="메모" note="선택">
      <CountTextarea
        ariaLabel="메모"
        value={content.memo ?? ""}
        maxLength={PROPOSAL_LIMITS.memo}
        onChange={value => onChange({ memo: value || null })}
        isError={Boolean(errors?.memo)}
        hint="문서(PDF) · 제안 링크 · 안내문에는 들어가지 않아요 · 전화번호 · 이메일 · 카카오톡 ID · 외부 링크는 넣을 수 없어요"
      />
      <Err>{errors?.memo}</Err>
    </EditorCard>
  )
}
