import { FORM_SELECT_CHEVRON_STYLE } from "@/features/contracts/constants/params"
import BrandAvatar from "@/common/components/ProfileAvatar/BrandAvatar"
import SegmentedControl from "@/features/contracts/components/shared/SegmentedControl"
import SuffixInput from "@/features/contracts/components/shared/SuffixInput"
import {
  INPUT_CLASS,
  INPUT_ERROR_CLASS,
  SELECT_CLASS,
  TEXTAREA_CLASS,
} from "@/features/contracts/components/shared/styles"
import {
  Check,
  CountInput,
  CountTextarea,
  EditorCard,
  Err,
  Hint,
  Row,
} from "@/features/proposals/components/editor/parts"
import {
  cleanRateInput,
  emptyProposalItem,
  toNumberOrNull,
  toProposalItem,
} from "@/features/proposals/utils/editor"
import {
  LOWEST_PRICE_LINE,
  PROPOSAL_ITEM_MAX,
  PROPOSAL_LIMITS,
  REPLY_DAYS_OPTIONS,
  SALE_METHOD_LABEL,
  SAMPLE_LABEL,
} from "@/features/proposals/constants"
import {
  discountRate,
  formatNumber,
  formatWon,
  optionPrice,
  optionReward,
  rewardRangeLabel,
} from "@/features/proposals/utils/calc"
import { dispatchLabel } from "@/features/proposals/utils/summary"
import {
  itemLimitErrors,
  type ProposalErrors,
  type ProposalItemErrors,
} from "@/features/proposals/utils/validate"
import type {
  ProposalContent,
  ProposalItem,
  ProposalProductOption,
  ProposalReplyDays,
  ProposalSaleMethod,
  ProposalSampleType,
} from "@/features/proposals/types"
import { cn } from "@/lib/utils"
import { useState } from "react"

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

/** 제안서 정보 — 제목은 브랜드에게만 보인다 */
export function InfoCard(props: CardProps) {
  const { content, onChange, errors } = props
  return (
    <EditorCard section="info" title="제안서 정보">
      <Row label="제안서 제목" required>
        <CountInput
          aria-label="제안서 제목"
          value={content.title}
          onChange={title => onChange({ title })}
          maxLength={PROPOSAL_LIMITS.title}
          placeholder="2~30자 · 예: 겨울 보습 라인 공구 제안"
          isError={Boolean(errors?.title)}
        />
        <Err>{errors?.title}</Err>
        <Hint>
          [제안] 목록에서만 보이는 제목이에요 · 인플루언서에게는 보이지 않아요
        </Hint>
      </Row>
      <Row label="회신 기한">
        <div className="flex items-center gap-2 text-[13px]">
          보낸 날부터
          <select
            aria-label="회신 기한"
            className={cn(SELECT_CLASS, "w-[168px]")}
            style={FORM_SELECT_CHEVRON_STYLE}
            value={`${content.replyDays}`}
            onChange={event => {
              const { value } = event.target
              onChange({
                replyDays: (value === "UNTIL_CLOSED"
                  ? value
                  : Number(value)) as ProposalReplyDays,
              })
            }}
          >
            {REPLY_DAYS_OPTIONS.map(option => (
              <option key={option.value} value={option.value}>
                {option.label}
              </option>
            ))}
          </select>
        </div>
        <Hint>
          {content.replyDays === "UNTIL_CLOSED"
            ? "공용 링크를 닫으면 함께 마감돼 수락 · 거절을 받을 수 없어요"
            : "기한이 지나면 자동으로 마감돼 수락 · 거절을 받을 수 없어요"}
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
            onChange={event => onChange({ managerEmail: event.target.value })}
          />
        </div>
        <Err>{errors?.manager}</Err>
        <div className="mt-1.5 flex items-center gap-[26px]">
          <Check
            checked={content.showManagerPhone}
            disabled={!content.managerPhone}
            onChange={showManagerPhone => onChange({ showManagerPhone })}
          >
            전화번호도 보여 주기
          </Check>
          <span className="text-[12px] tabular-nums text-sz-n-500">
            {content.managerPhone}
          </span>
        </div>
      </Row>
    </EditorCard>
  )
}

/** 1 브랜드 소개 — 이름 · 채널은 프로필 값, 소개는 이 제안서에만 저장한다(AK-79) */
export function BrandCard(props: CardProps) {
  const { content, onChange } = props
  const brand = content.brand
  return (
    <EditorCard section="brand" no={1} title="브랜드 소개">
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
          minHeight={96}
          onChange={description =>
            onChange({ brand: { ...brand, description } })
          }
          hint="여기서 수정해도 프로필은 바뀌지 않아요"
        />
      </Row>
      <Row label="대표 실적">
        <CountInput
          aria-label="대표 실적"
          value={content.achievement ?? ""}
          onChange={value => onChange({ achievement: value || null })}
          maxLength={PROPOSAL_LIMITS.achievement}
          placeholder="예: 누적 판매 12만 개"
        />
      </Row>
    </EditorCard>
  )
}

/** 상품 고르는 칸 — 이미 고른 상품은 다른 칸에서 고를 수 없다(AK-84) */
function ProductSelect(props: {
  index: number
  productId: number | null
  products: Array<ProposalProductOption>
  chosen: Set<number | null>
  isError?: boolean
  onSelect: (productId: number) => void
}) {
  const { index, productId, products, chosen, isError, onSelect } = props
  // 진열에서 내려간 상품도 고른 이름은 보인다
  return (
    <select
      aria-label={`제안 상품 ${index + 1}`}
      className={cn(
        SELECT_CLASS,
        "w-full min-w-0",
        productId !== null && "font-semibold",
        isError && INPUT_ERROR_CLASS
      )}
      style={FORM_SELECT_CHEVRON_STYLE}
      value={productId ?? ""}
      onChange={event => onSelect(Number(event.target.value))}
    >
      <option value="" disabled>
        상품을 선택해 주세요
      </option>
      {products.map(product => (
        <option
          key={product.productId}
          value={product.productId}
          disabled={
            product.productId !== productId && chosen.has(product.productId)
          }
        >
          {product.productName}
        </option>
      ))}
    </select>
  )
}

function RemoveButton(props: { disabled: boolean; onClick: () => void }) {
  return (
    <button
      type="button"
      aria-label="상품 빼기"
      disabled={props.disabled}
      onClick={props.onClick}
      className="text-center text-[14px] text-sz-n-400 hover:text-sz-danger-text disabled:cursor-not-allowed disabled:text-sz-n-200"
    >
      ✕
    </button>
  )
}

/**
 * 제안 상품 한 개(시안 P4 · AK-114) — 사진 · 상품 고르기 · 정가, 아래에 공구가 | 리워드(%), 맨 아래 상품 소개.
 * 공구가 칸은 대표 옵션 값이고 칸 안 왼쪽에 그 옵션 이름을 보인다. 리워드는 상품마다 %로 적고, 옵션마다 1개당 금액은
 * 공구가 × %로 계산해 보인다.
 */
function ItemBox(props: {
  index: number
  item: ProposalItem
  /** 저장을 누른 뒤에만 오는 오류(빈 칸) — 정가 · 90% 초과는 적는 동안 바로 보인다 */
  savedError: ProposalItemErrors | undefined
  products: Array<ProposalProductOption>
  chosen: Set<number | null>
  onChange: (patch: Partial<ProposalItem>) => void
  onReplace: (productId: number) => void
  /** 1개뿐이면 뺄 수 없다 */
  onRemove: (() => void) | null
}) {
  const {
    index,
    item,
    savedError,
    products,
    chosen,
    onChange,
    onReplace,
    onRemove,
  } = props
  const { groupBuyPrice: price, options } = item
  const error = savedError ?? itemLimitErrors(item)
  const discount = discountRate(item)
  // 대표 옵션이 맨 앞이다(serverMap)
  const [base, ...others] = options
  const baseReward = base ? optionReward(item, base) : null
  const [rateText, setRateText] = useState(() =>
    item.rewardRate === null ? "" : String(item.rewardRate)
  )

  /** 10원 단위로 맞춘다 */
  const settlePrice = () => {
    if (price !== null && price % 10 !== 0)
      onChange({ groupBuyPrice: Math.round(price / 10) * 10 })
  }

  const productSelect = (
    <ProductSelect
      index={index}
      productId={item.productId}
      products={products}
      chosen={chosen}
      isError={Boolean(error.product)}
      onSelect={onReplace}
    />
  )
  const removeButton = (
    <RemoveButton disabled={!onRemove} onClick={() => onRemove?.()} />
  )

  // 고르기 전에는 고르는 칸만(P2)
  if (item.productId === null) {
    return (
      <div className="grid grid-cols-[minmax(0,1fr)_24px] items-center gap-x-3.5">
        {productSelect}
        {removeButton}
        <Err>{error.product}</Err>
      </div>
    )
  }

  return (
    <div className="grid grid-cols-[64px_minmax(0,1fr)_24px] items-center gap-x-3.5 rounded-[8px] border border-sz-n-200 p-4">
      <div className="row-span-2 flex size-16 items-center justify-center overflow-hidden rounded-[6px] bg-sz-n-100 text-[11px] text-sz-n-400">
        {item.imageUrl ? (
          <img src={item.imageUrl} alt="" className="size-full object-cover" />
        ) : (
          "IMG"
        )}
      </div>
      {productSelect}
      {removeButton}
      <div className="col-start-2 pt-[7px] text-[12px] tabular-nums text-sz-n-600">
        정가 {formatWon(item.regularPrice)}
      </div>

      <div className="col-span-3 mt-4 grid grid-cols-2 items-start gap-x-4 border-t border-sz-n-100 pt-4">
        <div>
          <div className="mb-1.5 flex justify-between text-[12px] text-sz-n-700">
            <span className="font-medium">
              공구가<span className="ml-0.5 text-sz-danger-text">*</span>
            </span>
            {discount !== null && (
              <span className="tabular-nums text-sz-n-600">
                <b className="font-semibold text-sz-n-900">{discount}%</b> 할인
              </span>
            )}
          </div>
          <div className="relative">
            <SuffixInput
              aria-label="공구가"
              inputMode="numeric"
              className="text-right tabular-nums"
              suffix="원"
              placeholder="0"
              value={price === null ? "" : formatNumber(price)}
              isError={Boolean(error.price)}
              onChange={raw =>
                onChange({ groupBuyPrice: toNumberOrNull(raw, 9) })
              }
              onBlur={settlePrice}
            />
            {base?.optionName && (
              <span className="pointer-events-none absolute top-0 left-[13px] max-w-[55%] truncate text-[13px] leading-8 text-sz-n-700">
                {base.optionName}
              </span>
            )}
          </div>
          <Err>{error.price}</Err>
        </div>
        <div>
          <div className="mb-1.5 flex justify-between text-[12px] text-sz-n-700">
            <span className="font-medium">
              리워드<span className="ml-0.5 text-sz-danger-text">*</span>
            </span>
            {baseReward !== null && (
              <span className="tabular-nums text-sz-n-600">
                1개당{" "}
                <b className="font-semibold text-sz-n-900">
                  {formatWon(baseReward)}
                </b>
              </span>
            )}
          </div>
          <SuffixInput
            aria-label="리워드"
            inputMode="decimal"
            className="text-right tabular-nums"
            suffix="%"
            placeholder="0"
            value={rateText}
            isError={Boolean(error.reward)}
            onChange={raw => {
              const text = cleanRateInput(raw)
              setRateText(text)
              onChange({
                rewardRate: /\d/.test(text) ? Number(text) : null,
              })
            }}
            onBlur={() =>
              setRateText(
                item.rewardRate === null ? "" : String(item.rewardRate)
              )
            }
          />
          <Err>{error.reward}</Err>
        </div>
        {others.map((option, optionIndex) => {
          const sale = optionPrice(item, option.extraPrice)
          const unit = optionReward(item, option)
          return (
            <div
              key={option.variantId ?? optionIndex}
              className="col-span-2 mt-2 grid grid-cols-2 items-start gap-x-4 text-[13px] leading-8 text-sz-n-700"
            >
              <div className="flex justify-between gap-2 pr-[9px] pl-[13px]">
                <span className="truncate">{option.optionName}</span>
                {sale !== null && (
                  <span className="shrink-0 tabular-nums text-sz-n-900">
                    {formatNumber(sale)}
                    <i className="ml-1.5 text-[12px] text-sz-n-500 not-italic">
                      원
                    </i>
                  </span>
                )}
              </div>
              {unit !== null && (
                <div className="pr-[9px] text-right tabular-nums">
                  1개당 {formatWon(unit)}
                </div>
              )}
            </div>
          )
        })}
      </div>
      <div className="col-span-3 mt-4">
        <div className="mb-1.5 flex justify-between text-[12px] text-sz-n-700">
          <span className="font-medium">상품 소개</span>
          <span className="text-[11px] tabular-nums text-sz-n-400">
            {item.introduction.length} / {PROPOSAL_LIMITS.introduction}
          </span>
        </div>
        <textarea
          aria-label="상품 소개"
          className={cn(TEXTAREA_CLASS, "block min-h-16")}
          value={item.introduction}
          maxLength={PROPOSAL_LIMITS.introduction}
          placeholder="어떤 상품인지, 다른 상품과 무엇이 다른지 자유롭게 적어 주세요"
          onChange={event => onChange({ introduction: event.target.value })}
        />
      </div>
    </div>
  )
}

/** 2 상품 · 공구가 — 진열 상품에서 최대 10개 */
export function ItemsCard(
  props: CardProps & { products: Array<ProposalProductOption> }
) {
  const { content, onChange, errors, products } = props
  const chosen = new Set(content.items.map(item => item.productId))
  const isFull = content.items.length >= PROPOSAL_ITEM_MAX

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
  const addItem = () =>
    onChange({ items: [...content.items, emptyProposalItem()] })

  return (
    <EditorCard section="items" no={2} title="상품 · 공구가">
      <div className="flex flex-col gap-2.5">
        {content.items.map((item, index) => (
          <ItemBox
            key={item.productId ?? `empty-${index}`}
            index={index}
            item={item}
            savedError={errors?.itemRows[index]}
            products={products}
            chosen={chosen}
            onChange={patch => setItem(index, patch)}
            onReplace={productId => replaceProduct(index, productId)}
            onRemove={content.items.length > 1 ? () => removeItem(index) : null}
          />
        ))}
      </div>
      <button
        type="button"
        onClick={addItem}
        disabled={isFull}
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
      <div className="mt-3.5 border-t border-sz-n-100 pt-3">
        <Row label="협의">
          <Check
            checked={content.negotiable}
            onChange={negotiable => onChange({ negotiable })}
          >
            공구가 · 리워드는 협의할 수 있어요
          </Check>
        </Row>
        <Row label="가격 조건" readOnly>
          {/* 12.20 대표 「선택으로 하지 말고 필수로」 — 끌 수 없는 고정 줄 */}
          <b className="text-[13px] font-semibold">{LOWEST_PRICE_LINE}</b>
        </Row>
        <Row label="소비자 혜택">
          <CountInput
            aria-label="소비자 혜택"
            value={content.consumerBenefit ?? ""}
            onChange={value => onChange({ consumerBenefit: value || null })}
            maxLength={PROPOSAL_LIMITS.consumerBenefit}
            placeholder="공구에서만 주는 혜택 · 예: 2만원 이상 구매 시 미니 토너 증정"
          />
        </Row>
      </div>
    </EditorCard>
  )
}

const SAMPLE_OPTIONS = (
  Object.keys(SAMPLE_LABEL) as Array<ProposalSampleType>
).map(value => ({ value, label: SAMPLE_LABEL[value] }))
const SAMPLE_FEE_OPTIONS = [
  { value: "FREE" as const, label: "무료" },
  { value: "PAID" as const, label: "유료" },
]
const SALE_METHOD_OPTIONS: Array<{
  value: ProposalSaleMethod
  label: string
}> = [
  { value: "SHOWROOM", label: SALE_METHOD_LABEL.SHOWROOM },
  {
    value: "EXTERNAL_LINK",
    label: `${SALE_METHOD_LABEL.EXTERNAL_LINK} (자사몰 · 스마트스토어)`,
  },
]

/** 3 진행 조건 — 리워드 · 원고료 · 희망 공구 기간 · 샘플 · 판매 방식 */
export function ConditionsCard(
  props: CardProps & {
    /** 「공구 전용 링크로 판매」를 고를 수 있다(서버 값) */
    externalLinkAvailable: boolean
  }
) {
  const { content, onChange, errors, externalLinkAvailable } = props
  const rewardRange = rewardRangeLabel(content)
  const fixedFeeNone = content.fixedFee === 0
  const isExternal = content.saleMethod === "EXTERNAL_LINK"
  const noSample = content.sampleType === "NONE"
  const isPaid = content.sampleFee !== 0
  // 「없음」 · 「무료」를 풀면 적었던 값이 돌아온다(AK-73 · AK-90)
  const [lastFixedFee, setLastFixedFee] = useState<number | null>(null)
  const [lastComposition, setLastComposition] = useState<string | null>(null)
  const [lastSampleFee, setLastSampleFee] = useState<number | null>(null)

  const selectSample = (sampleType: ProposalSampleType) => {
    if (sampleType === "NONE") {
      if (!noSample) setLastComposition(content.sampleComposition)
      onChange({ sampleType, sampleComposition: null })
      return
    }
    onChange({
      sampleType,
      ...(noSample ? { sampleComposition: lastComposition } : {}),
    })
  }

  return (
    <EditorCard section="conditions" no={3} title="진행 조건">
      <Row label="판매 리워드" readOnly>
        <span className="text-[13px] tabular-nums">
          <b className="font-semibold">
            {rewardRange ? `1개당 ${rewardRange}` : "—"}
          </b>
          <span className="ml-2 text-[12px] text-sz-n-500">자동</span>
        </span>
      </Row>
      <Row label="원고료(고정 지급)" required>
        <div className="flex items-center gap-2">
          <SuffixInput
            aria-label="원고료(고정 지급)"
            inputMode="numeric"
            className="text-right tabular-nums"
            wrapperClassName="w-[180px]"
            suffix="원"
            placeholder="0"
            disabled={fixedFeeNone}
            isError={Boolean(errors?.fixedFee)}
            value={content.fixedFee ? formatNumber(content.fixedFee) : ""}
            // 0은 금액으로 받지 않는다 — 없으면 「없음」을 고른다
            onChange={raw =>
              onChange({ fixedFee: toNumberOrNull(raw, 9) || null })
            }
          />
          <Check
            checked={fixedFeeNone}
            onChange={checked => {
              if (checked) setLastFixedFee(content.fixedFee)
              onChange({ fixedFee: checked ? 0 : lastFixedFee })
            }}
          >
            없음
          </Check>
        </div>
        <Err>{errors?.fixedFee}</Err>
      </Row>
      <Row label="희망 공구 기간" required>
        <CountInput
          aria-label="희망 공구 기간"
          value={content.periodText}
          onChange={periodText => onChange({ periodText })}
          maxLength={PROPOSAL_LIMITS.periodText}
          placeholder="예: 1월 중순부터 7일"
          isError={Boolean(errors?.period)}
        />
        <Err>{errors?.period}</Err>
        <div className="mt-1.5">
          <Check
            checked={content.periodNegotiable}
            onChange={periodNegotiable => onChange({ periodNegotiable })}
          >
            조율할 수 있어요
          </Check>
        </div>
      </Row>
      <Row label="샘플 제공" required>
        <SegmentedControl
          // 공구 전용 링크로 팔면 계약이 없다
          options={SAMPLE_OPTIONS.filter(
            option => !isExternal || option.value !== "AFTER_CONFIRM"
          )}
          value={content.sampleType}
          onChange={selectSample}
        />
        <Err>{errors?.sample}</Err>
        <div className="mt-1.5">
          <CountInput
            aria-label="샘플 구성"
            value={content.sampleComposition ?? ""}
            onChange={value => onChange({ sampleComposition: value || null })}
            maxLength={PROPOSAL_LIMITS.sampleComposition}
            placeholder="예: 본품 1개"
            disabled={noSample}
          />
        </div>
      </Row>
      {!noSample && (
        <Row label="샘플 비용" required>
          <div className="flex items-center gap-2">
            <SegmentedControl
              options={SAMPLE_FEE_OPTIONS}
              value={isPaid ? "PAID" : "FREE"}
              onChange={value => {
                if (value === "FREE") {
                  setLastSampleFee(content.sampleFee || lastSampleFee)
                  onChange({ sampleFee: 0 })
                } else if (!isPaid) onChange({ sampleFee: lastSampleFee })
              }}
            />
            <SuffixInput
              aria-label="샘플 비용"
              inputMode="numeric"
              className="text-right tabular-nums disabled:placeholder:text-sz-n-400"
              wrapperClassName="w-[200px]"
              suffix="원"
              placeholder="배송비 포함 금액"
              disabled={!isPaid}
              isError={Boolean(errors?.sampleFee)}
              value={content.sampleFee ? formatNumber(content.sampleFee) : ""}
              // 유료는 1원 이상 — 0은 받지 않는다
              onChange={raw =>
                onChange({ sampleFee: toNumberOrNull(raw, 8) || null })
              }
            />
          </div>
          <Err>{errors?.sampleFee}</Err>
        </Row>
      )}
      <Row label="판매 방식" required>
        <SegmentedControl
          options={SALE_METHOD_OPTIONS.map(option => ({
            ...option,
            disabled:
              option.value === "EXTERNAL_LINK" && !externalLinkAvailable,
          }))}
          value={content.saleMethod}
          onChange={saleMethod =>
            onChange({
              saleMethod,
              ...(saleMethod === "EXTERNAL_LINK" &&
              content.sampleType === "AFTER_CONFIRM"
                ? { sampleType: null }
                : {}),
            })
          }
        />
        <Err>{errors?.saleMethod}</Err>
      </Row>
    </EditorCard>
  )
}

/** 4 배송 — 기본정보 관리의 배송 설정 값(제안서마다 쓰지 않음 · 12.15 대표) */
export function ShippingCard(props: CardProps) {
  const { content, onChange } = props
  const [fee, ...extra] = content.shipping.feeLabel.split(" · ")
  return (
    <EditorCard section="shipping" no={4} title="배송">
      <Row label="배송비" readOnly>
        <div className="flex items-baseline text-[13px]">
          {fee}
          <span className="ml-2 text-[12px] text-sz-n-500">
            {extra.join(" · ")}
          </span>
          <span className="ml-auto">
            <NewTabLink href={STORE_BASIC_PATH}>배송 설정 바꾸기 ↗</NewTabLink>
          </span>
        </div>
      </Row>
      <Row label="발송 기한" readOnly>
        <span className="text-[13px]">
          {dispatchLabel(content.shipping.dispatchBusinessDays) ?? "—"}
        </span>
      </Row>
      <Row label="준비 물량">
        <SuffixInput
          aria-label="준비 물량"
          inputMode="numeric"
          className="text-right tabular-nums"
          wrapperClassName="w-[180px]"
          suffix="개"
          placeholder="0"
          value={
            content.preparedQuantity === null
              ? ""
              : formatNumber(content.preparedQuantity)
          }
          onChange={raw =>
            onChange({ preparedQuantity: toNumberOrNull(raw, 7) || null })
          }
        />
      </Row>
    </EditorCard>
  )
}

/** 5 비고 */
export function MemoCard(props: CardProps) {
  const { content, onChange, errors } = props
  return (
    <EditorCard section="memo" no={5} title="비고">
      <CountTextarea
        ariaLabel="비고"
        value={content.memo ?? ""}
        maxLength={PROPOSAL_LIMITS.memo}
        minHeight={72}
        placeholder="위 칸에 없는 조건이나 미리 전하고 싶은 말을 적어 주세요"
        onChange={value => onChange({ memo: value || null })}
        error={errors?.memo}
      />
    </EditorCard>
  )
}
