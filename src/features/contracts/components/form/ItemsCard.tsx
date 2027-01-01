import DetailCard from "@/common/components/DetailCard/DetailCard"
import {
  blurReward,
  fillEmptyRewards,
  isRewardOver,
  optionSalePrice,
  roundToTen,
  typeReward,
} from "@/common/utils/unitRewardInput"
import {
  ERR_CLASS,
  HINT_CLASS,
  INPUT_CLASS,
  INPUT_ERROR_CLASS,
  SELECT_CLASS,
} from "@/features/contracts/components/shared/styles"
import SuffixInput from "@/features/contracts/components/shared/SuffixInput"
import { FORM_SELECT_CHEVRON_STYLE } from "@/features/contracts/constants/params"
import { MAX_CONTRACT_ITEMS } from "@/features/contracts/constants/rules"
import type { ContractFormApi } from "@/features/contracts/hooks/useContractForm"
import type { ContractProductOption } from "@/features/contracts/types"
import type { ContractItemValues } from "@/features/contracts/utils/contractForm"
import {
  findProduct,
  optionsOfProduct,
  totalMinQuantity,
} from "@/features/contracts/utils/contractForm"
import { formatNumber } from "@/features/contracts/utils/format"
import {
  formatIntegerInput,
  parseIntegerInput,
} from "@/features/contracts/utils/numberInput"
import { cn } from "@/lib/utils"
import type { ReactNode } from "react"

interface ItemsCardProps {
  form: ContractFormApi
  products: Array<ContractProductOption>
}

/**
 * 시안 `.kform .it-r` — 상품 한 줄 아래 네 칸 + 삭제 26. 옵션 행도 같은 격자라 칸이 위아래로 맞는다.
 * 창이 좁아 카드가 460px보다 작아지면 두 칸씩 나눠 입력칸이 눌리지 않게 한다.
 */
const GRID =
  "grid grid-cols-2 gap-x-3 gap-y-2 @min-[460px]:grid-cols-[repeat(4,minmax(0,1fr))_26px]"

/** 읽기 전용 값 — 옆 입력칸(32px)과 글자선을 맞춘다 */
const RO_CELL = "text-[12px] leading-8 tabular-nums text-sz-n-600"

/** 칸 위 이름표(시안 `.c-*::before`) */
function Cell(props: { label: string; children: ReactNode }) {
  return (
    <div className="min-w-0">
      <div className="mb-1 truncate text-[11px] font-medium text-sz-n-500">
        {props.label}
      </div>
      {props.children}
    </div>
  )
}

/**
 * 시안 B1~B3 「계약 상품」 — 공구가·리워드·최소 물량의 출생지(§25-6-3).
 * 상품 하나가 두 줄이다 — 상품 고르기 / 정가 · 공구가 · 리워드 (1개당) · 최소 물량(AK-114).
 * 리워드는 옵션마다 금액으로 적고, 상품 행에는 가장 낮은 금액 ~ 높은 금액을 보여 준다.
 * 상품을 고르기 전에는 나머지 칸이 잠기고, 상품을 바꾸면 그 행이 초기화된다.
 * 정가를 읽기 전용으로 병기해 위반을 미리 막는다.
 */
export default function ItemsCard(props: ItemsCardProps) {
  const { form, products } = props
  const { values, errors, setItem, changeProduct, addItem, removeItem } = form
  const canRemove = values.items.length > 1
  // 시안 B1c — 10개가 차면 [+ 상품 추가]가 회색으로 막히고 아래 회색 안내 한 줄(오류가 아니라 안내)
  const isFull = values.items.length >= MAX_CONTRACT_ITEMS

  // 첫 규칙 위반 문구만 표 아래에 보인다(시안 `.err` 한 줄) — 칸은 빨간 테두리로 가리킨다
  const firstError = values.items
    .map(item => errors.items[item.clientKey])
    .find(error => error?.groupBuyPrice || error?.reward || error?.options)
  const firstErrorText =
    firstError?.groupBuyPrice ?? firstError?.reward ?? firstError?.options

  // 시안 B1 · B1p — 최소 물량을 적기 전에만 알려 준다(B1c · B2 · B2a · B3은 없음)
  const hasQuantity = values.items.some(item =>
    item.options.some(option => option.minQuantity !== null)
  )

  return (
    <DetailCard title="계약 상품" note="공구가는 부가세 포함">
      <div
        id="contract-card-items"
        className="@container overflow-hidden rounded-[6px] border border-sz-n-200"
      >
        {values.items.map(item => (
          <ItemRow
            key={item.clientKey}
            item={item}
            products={products}
            error={errors.items[item.clientKey]}
            canRemove={canRemove}
            onChangeProduct={productId =>
              changeProduct(
                item.clientKey,
                productId,
                optionsOfProduct(findProduct(products, productId))
              )
            }
            onChange={patch => setItem(item.clientKey, patch)}
            onRemove={() => removeItem(item.clientKey)}
          />
        ))}
      </div>
      {firstErrorText && <div className={ERR_CLASS}>{firstErrorText}</div>}
      {errors.itemCount && <div className={ERR_CLASS}>{errors.itemCount}</div>}
      <button
        type="button"
        onClick={addItem}
        disabled={isFull}
        className={cn(
          "mt-2 w-full rounded-[6px] border border-dashed p-[9px] text-center text-[12px]",
          isFull
            ? "cursor-not-allowed border-sz-n-200 bg-sz-n-50 text-sz-n-400"
            : "cursor-pointer border-sz-n-300 bg-white text-sz-n-600 hover:border-sz-accent-500 hover:bg-sz-accent-50 hover:text-sz-accent-600"
        )}
      >
        + 상품 추가
        <span className="ml-2 tabular-nums text-sz-n-400">
          {values.items.length} / {MAX_CONTRACT_ITEMS}
        </span>
      </button>
      {isFull && (
        <div className="mt-1.5 text-center text-[11px] text-sz-n-500">
          계약 상품은 최대 {MAX_CONTRACT_ITEMS}개예요. 다른 상품을 넣으려면
          하나를 빼 주세요.
        </div>
      )}
      {!hasQuantity && !firstErrorText && (
        <div className={HINT_CLASS}>
          최소 물량은 꼭 준비해야 하는 수량이에요.
        </div>
      )}
    </DetailCard>
  )
}

interface ItemRowProps {
  item: ContractItemValues
  products: Array<ContractProductOption>
  error:
    | { groupBuyPrice?: string; reward?: string; options?: string }
    | undefined
  canRemove: boolean
  onChangeProduct: (productId: number | null) => void
  onChange: (patch: Partial<ContractItemValues>) => void
  onRemove: () => void
}

function ItemRow(props: ItemRowProps) {
  const {
    item,
    products,
    error,
    canRemove,
    onChangeProduct,
    onChange,
    onRemove,
  } = props
  const product = findProduct(products, item.productId)
  const locked = !product
  // 옵션 없는 상품은 이름 없는 1행 — 그 행의 리워드 · 수량을 상품 행에서 바로 받는다
  const singleOption =
    item.options.length === 1 && item.options[0].variantName === null
  const namedOptions = !singleOption && item.options.length > 0
  const total = totalMinQuantity(item)
  const setOptionQuantity = (index: number, minQuantity: number | null) =>
    onChange({
      options: item.options.map((option, optionIndex) =>
        optionIndex === index ? { ...option, minQuantity } : option
      ),
    })

  const price = item.groupBuyPrice
  const setReward = (index: number, unitReward: number | null) =>
    onChange({
      options: typeReward(item.options, index, unitReward, price),
    })
  /** 칸을 벗어날 때 10원 단위로 반올림한다 */
  const settleReward = (index: number) => {
    const options = blurReward(item.options, index, price)
    if (options !== item.options) onChange({ options })
  }
  const settlePrice = () => {
    const rounded = roundToTen(price)
    const options = fillEmptyRewards(item.options, rounded)
    if (rounded !== price || options !== item.options) {
      onChange({ groupBuyPrice: rounded, options })
    }
  }
  const rewardInput = (index: number, label: string, className?: string) => {
    const option = item.options[index]
    return (
      <SuffixInput
        className={className}
        suffix="원"
        placeholder="0"
        aria-label={label}
        inputMode="numeric"
        disabled={locked || !option}
        isError={
          !!option &&
          (isRewardOver(price, option) ||
            (!!error?.reward && option.unitReward === null))
        }
        value={formatIntegerInput(option?.unitReward ?? null)}
        onChange={raw => setReward(index, parseIntegerInput(raw))}
        onBlur={() => settleReward(index)}
      />
    )
  }
  const rewards = item.options.flatMap(option =>
    option.unitReward === null ? [] : [option.unitReward]
  )
  const low = Math.min(...rewards)
  const high = Math.max(...rewards)

  return (
    <div className="flex flex-col gap-2.5 border-b border-sz-n-100 py-3 pl-3.5 pr-3 last:border-b-0">
      <div className="grid grid-cols-[minmax(0,1fr)_26px] gap-x-3">
        <select
          aria-label="상품"
          className={cn(SELECT_CLASS, "w-full")}
          style={FORM_SELECT_CHEVRON_STYLE}
          value={item.productId ?? ""}
          onChange={event => {
            onChangeProduct(
              event.target.value === "" ? null : Number(event.target.value)
            )
          }}
        >
          <option value="">상품을 선택해 주세요</option>
          {products.map(option => (
            <option key={option.productId} value={option.productId}>
              {option.productName}
            </option>
          ))}
        </select>
        <button
          type="button"
          aria-label="행 삭제"
          disabled={!canRemove}
          onClick={onRemove}
          className={cn(
            "text-center text-[12px]",
            canRemove
              ? "cursor-pointer text-sz-n-400 hover:text-sz-danger-text"
              : "cursor-not-allowed text-sz-n-300"
          )}
        >
          ✕
        </button>
      </div>

      <div className={GRID}>
        <Cell label="정가 (옵션가 포함)">
          <div className={RO_CELL}>
            {product ? formatNumber(product.regularPrice) : "—"}
          </div>
        </Cell>
        <Cell label="공구가 (옵션가 포함)">
          <input
            aria-label="공구가"
            className={cn(
              INPUT_CLASS,
              "w-full",
              error?.groupBuyPrice && INPUT_ERROR_CLASS
            )}
            placeholder="0"
            inputMode="numeric"
            disabled={locked}
            value={formatIntegerInput(item.groupBuyPrice)}
            onChange={event =>
              onChange({ groupBuyPrice: parseIntegerInput(event.target.value) })
            }
            onBlur={settlePrice}
          />
        </Cell>
        <Cell label="리워드 (1개당)">
          {namedOptions ? (
            // 옵션이 있는 상품 — 상품 행은 옵션 금액의 범위(파생값)만 보인다
            <div className={RO_CELL}>
              {rewards.length === 0
                ? "—"
                : low === high
                  ? formatNumber(low)
                  : `${formatNumber(low)} ~ ${formatNumber(high)}`}
            </div>
          ) : (
            rewardInput(0, "리워드")
          )}
        </Cell>
        <Cell
          label={
            namedOptions || !product ? "최소 물량 (옵션 합계)" : "최소 물량"
          }
        >
          {namedOptions ? (
            // 옵션이 있는 상품 — 상품 행은 옵션 합계(파생값)만 보인다
            <div className={RO_CELL}>
              {total === null ? "—" : formatNumber(total)}
              {total !== null && (
                <span className="text-[11px] text-sz-n-500">개 합계</span>
              )}
            </div>
          ) : (
            <SuffixInput
              suffix="개"
              placeholder="0"
              inputMode="numeric"
              disabled={locked || !singleOption}
              isError={!!error?.options}
              value={formatIntegerInput(
                singleOption ? item.options[0].minQuantity : null
              )}
              onChange={raw => setOptionQuantity(0, parseIntegerInput(raw))}
            />
          )}
        </Cell>
      </div>

      {namedOptions && (
        <div className="flex flex-col gap-1.5 border-t border-dashed border-sz-n-200 pt-2.5">
          {item.options.map((option, index) => {
            const salePrice = optionSalePrice(price, option.extraPrice)
            return (
              <div key={option.variantId ?? `removed-${index}`}>
                <div className="pl-1 text-[12px] text-sz-n-500">
                  └ 옵션{" "}
                  <b className="font-medium text-sz-n-800">
                    {option.variantName ?? "(삭제된 옵션)"}
                  </b>
                </div>
                <div className={GRID}>
                  <div className={RO_CELL}>
                    {option.regularPrice === null
                      ? "—"
                      : formatNumber(option.regularPrice)}
                  </div>
                  {/* 옵션 판매가 = 공구가 + 옵션가 — 소비자가 이 옵션을 사는 가격 */}
                  <div
                    className={RO_CELL}
                    title="옵션 판매가 = 공구가 + 옵션가"
                  >
                    {salePrice === null ? "—" : formatNumber(salePrice)}
                  </div>
                  {rewardInput(
                    index,
                    `${option.variantName ?? "옵션"} 리워드`,
                    "h-8"
                  )}
                  <SuffixInput
                    className="h-8"
                    suffix="개"
                    placeholder="0"
                    inputMode="numeric"
                    isError={!!error?.options}
                    value={formatIntegerInput(option.minQuantity)}
                    onChange={raw =>
                      setOptionQuantity(index, parseIntegerInput(raw))
                    }
                  />
                </div>
              </div>
            )
          })}
        </div>
      )}
    </div>
  )
}
