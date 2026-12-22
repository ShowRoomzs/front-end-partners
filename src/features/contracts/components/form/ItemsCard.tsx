import DetailCard from "@/common/components/DetailCard/DetailCard"
import {
  ERR_CLASS,
  HINT_CLASS,
  INPUT_CLASS,
  INPUT_ERROR_CLASS,
  SELECT_CLASS,
} from "@/features/contracts/components/shared/styles"
import SuffixInput from "@/features/contracts/components/shared/SuffixInput"
import { FORM_SELECT_CHEVRON_STYLE } from "@/features/contracts/constants/params"
import {
  MAX_CONTRACT_ITEMS,
  REWARD_RATE_MAX,
} from "@/features/contracts/constants/rules"
import type { ContractFormApi } from "@/features/contracts/hooks/useContractForm"
import type { ContractProductOption } from "@/features/contracts/types"
import type { ContractItemValues } from "@/features/contracts/utils/contractForm"
import {
  findProduct,
  optionsOfProduct,
  totalMinQuantity,
} from "@/features/contracts/utils/contractForm"
import {
  formatNumber,
  formatPercent,
  unitReward,
} from "@/features/contracts/utils/format"
import {
  formatIntegerInput,
  parseIntegerInput,
  parseRateInput,
  sanitizeRateInput,
} from "@/features/contracts/utils/numberInput"
import { cn } from "@/lib/utils"
import { useState } from "react"

interface ItemsCardProps {
  form: ContractFormApi
  products: Array<ContractProductOption>
}

/** 시안 `.it-h`/`.it-r` 컬럼 폭 — 상품 300 · 정가 78 · 공구가 96 · 리워드율 62 · 예상 리워드 82 · 최소 물량 80 · 삭제 26 */
const COL = {
  product: "w-[300px] shrink-0 min-w-0",
  list: "w-[78px] shrink-0",
  price: "w-[96px] shrink-0",
  rate: "w-[62px] shrink-0",
  est: "w-[82px] shrink-0",
  qty: "w-[80px] shrink-0",
  del: "w-[26px] shrink-0 text-center",
}

const RO_CELL = "pt-[9px] text-[12px] tabular-nums text-sz-n-600"

/** 시안 `.it-sum` — 머리글 아래 보조 문구(옵션가 포함 · 1개당 · 옵션 합계) */
const HEAD_SUB = "block font-normal"

/**
 * 시안 B1~B3 「계약 상품 항목」 — 공구가·리워드율·최소 물량의 출생지(§25-6-3).
 * 상품을 고르기 전에는 나머지 칸이 잠기고, 상품을 바꾸면 그 행이 초기화된다.
 * 정가를 읽기 전용으로 병기하고 예상 리워드를 자동 계산해 위반과 오해를 미리 막는다.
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
    .find(error => error?.groupBuyPrice || error?.rewardRate || error?.options)
  const firstErrorText =
    firstError?.groupBuyPrice ?? firstError?.rewardRate ?? firstError?.options

  return (
    <DetailCard
      title="계약 상품 항목"
      note="공구가·리워드율의 출생지 · 상품별 차등 가능"
    >
      <div id="contract-card-items" className="overflow-x-auto">
        <div className="min-w-[1060px] overflow-hidden rounded-[6px] border border-sz-n-200">
          <div className="flex gap-14 border-b border-sz-n-200 bg-sz-n-50 py-2 pl-3 pr-7 text-[11px] font-semibold text-sz-n-500">
            <div className={COL.product}>상품</div>
            <div className={COL.list}>
              정가<span className={HEAD_SUB}>옵션가 포함</span>
            </div>
            <div className={COL.price}>
              공구가<span className={HEAD_SUB}>옵션가 포함</span>
            </div>
            <div className={COL.rate}>리워드율</div>
            <div className={COL.est}>
              예상 리워드<span className={HEAD_SUB}>1개당</span>
            </div>
            <div className={COL.qty}>
              최소 물량<span className={HEAD_SUB}>옵션 합계</span>
            </div>
            <div className={COL.del} />
          </div>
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
      <div className={HINT_CLASS}>
        <b className="text-sz-n-700">진열</b> 상태인 상품만 선택할 수 있어요.
        공구가는 부가세 포함 소비자 판매가로{" "}
        <b className="text-sz-n-700">정가 이하 · 10원 단위</b>, 리워드율은{" "}
        <b className="text-sz-n-700">0~90%</b>(0.1% 단위)예요. 예상 리워드는
        1개당 금액이고 정산에 이 리워드율이 그대로 쓰여요.{" "}
        <b className="text-sz-n-700">최소 물량</b>은 브랜드가{" "}
        <b className="text-sz-n-700">옵션별로</b> 확보를 약속하는 수량이고,
        옵션이 있는 상품의 행에는 합계가 보여요. 옵션 판매가는 공구가에 옵션가를
        더한 값이에요.
      </div>
    </DetailCard>
  )
}

interface ItemRowProps {
  item: ContractItemValues
  products: Array<ContractProductOption>
  error:
    | { groupBuyPrice?: string; rewardRate?: string; options?: string }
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
  // 리워드율은 "15." 같은 입력 중간 상태를 문자열로 들고 있어야 한다
  const [rateText, setRateText] = useState(
    item.rewardRate === null ? "" : String(item.rewardRate)
  )
  const estimated = unitReward(item.groupBuyPrice, item.rewardRate)
  // 옵션 없는 상품은 이름 없는 1행 — 그 행의 수량을 상품 행에서 바로 받는다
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

  return (
    <div className="border-b border-sz-n-100 last:border-b-0">
      <div className="flex items-start gap-14 py-2.5 pl-3 pr-7">
        <div className={COL.product}>
          <select
            className={cn(SELECT_CLASS, "w-full")}
            style={FORM_SELECT_CHEVRON_STYLE}
            value={item.productId ?? ""}
            onChange={event => {
              setRateText("")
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
        </div>
        <div className={cn(COL.list, RO_CELL)}>
          {product ? formatNumber(product.regularPrice) : "—"}
        </div>
        <div className={COL.price}>
          <input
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
          />
        </div>
        <div className={COL.rate}>
          <SuffixInput
            suffix="%"
            placeholder="0"
            inputMode="decimal"
            disabled={locked}
            isError={!!error?.rewardRate}
            value={rateText}
            onChange={raw => {
              const text = sanitizeRateInput(raw, REWARD_RATE_MAX)
              setRateText(text)
              onChange({ rewardRate: parseRateInput(text) })
            }}
          />
        </div>
        <div className={cn(COL.est, RO_CELL)}>
          {estimated === null ? "—" : formatNumber(estimated)}
        </div>
        {namedOptions ? (
          // 옵션이 있는 상품 — 상품 행은 옵션 합계(파생값)만 보인다
          <div className={cn(COL.qty, RO_CELL)}>
            {total === null ? "—" : `${formatNumber(total)}개`}
          </div>
        ) : (
          <div className={COL.qty}>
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
          </div>
        )}
        <button
          type="button"
          aria-label="행 삭제"
          disabled={!canRemove}
          onClick={onRemove}
          className={cn(
            COL.del,
            "pt-2 text-[12px]",
            canRemove
              ? "cursor-pointer text-sz-n-400 hover:text-sz-danger-text"
              : "cursor-not-allowed text-sz-n-300"
          )}
        >
          ✕
        </button>
      </div>
      {namedOptions &&
        item.options.map((option, index) => {
          const extra =
            product && option.regularPrice !== null
              ? option.regularPrice - product.regularPrice
              : null
          const salePrice =
            item.groupBuyPrice !== null && extra !== null
              ? item.groupBuyPrice + extra
              : null
          // rev.10 — 옵션 행 예상 리워드 = 옵션 판매가 × 리워드율(정산이 실제 결제 금액에 곱하는 것과 같다)
          const optionReward = unitReward(salePrice, item.rewardRate)
          const variant = product?.options.find(
            candidate => candidate.variantId === option.variantId
          )
          return (
            <div
              key={option.variantId ?? `removed-${index}`}
              className="flex items-start gap-14 pb-2 pl-3 pr-7 last:pb-2.5"
            >
              <div className={cn(COL.product, "pl-3 pt-[7px] text-[12px]")}>
                <span className="text-sz-n-400">└ </span>
                <span className="text-sz-n-700">
                  {option.variantName ?? "(삭제된 옵션)"}
                </span>
                {variant && (
                  <span className="ml-1.5 text-[11px] text-sz-n-400">
                    재고 {formatNumber(variant.stock)}
                  </span>
                )}
              </div>
              <div className={cn(COL.list, RO_CELL, "pt-[7px]")}>
                {option.regularPrice === null
                  ? "—"
                  : formatNumber(option.regularPrice)}
              </div>
              {/* 옵션 판매가 = 공구가 + 옵션가 — 소비자가 이 옵션을 사는 가격 */}
              <div
                className={cn(COL.price, RO_CELL, "pt-[7px]")}
                title="옵션 판매가 = 공구가 + 옵션가"
              >
                {salePrice === null ? "—" : formatNumber(salePrice)}
              </div>
              <div className={cn(COL.rate, RO_CELL, "pt-[7px] text-sz-n-400")}>
                {product ? formatPercent(item.rewardRate) : "—"}
              </div>
              <div className={cn(COL.est, RO_CELL, "pt-[7px]")}>
                {optionReward === null ? "—" : formatNumber(optionReward)}
              </div>
              <div className={COL.qty}>
                <SuffixInput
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
              <div className={COL.del} />
            </div>
          )
        })}
    </div>
  )
}
