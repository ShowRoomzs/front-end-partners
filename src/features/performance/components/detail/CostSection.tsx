import Btn from "@/features/contracts/components/shared/Btn"
import {
  Est,
  K4,
} from "@/features/performance/components/detail/PerformanceDetailParts"
import {
  CellSub,
  Em,
  K3Card,
  K3_TABLE,
  K3_TBODY,
  K3_TD,
  K3_TH,
} from "@/common/components/DetailLayout/DetailLayout"
import { COST_MAX } from "@/features/performance/constants/params"
import type {
  PerformanceCost,
  PerformanceCostRequest,
} from "@/features/performance/types"
import {
  formatCostInput,
  formatFigure,
  formatNumber,
  formatValue,
  formatWon,
  parseCostInput,
} from "@/features/performance/utils/format"
import { cn } from "@/lib/utils"
import { useState } from "react"

type ExtraKey =
  | "packagingCost"
  | "shippingCost"
  | "returnDisposalCost"
  | "etcCost"

/** 시안 D1 「공구 전체 비용」 줄 이름 · 보조 */
const EXTRA_ROWS: Array<{ key: ExtraKey; label: string; sub?: string }> = [
  {
    key: "packagingCost",
    label: "부자재비",
    sub: "박스 · 완충재 · 증정품 · 인쇄물",
  },
  { key: "shippingCost", label: "배송비", sub: "실제 택배비 지출" },
  {
    key: "returnDisposalCost",
    label: "반품 폐기 손실",
    sub: "다시 팔 수 없어 폐기한 상품 원가",
  },
  { key: "etcCost", label: "기타" },
]

/** 시안 `.cin` — 110 × 30 · 오른쪽 정렬 */
const INPUT =
  "h-[30px] w-[110px] rounded-[6px] border border-sz-n-300 bg-white px-2 text-right text-[13px] tabular-nums text-sz-n-900 outline-none placeholder:text-sz-n-400 focus:border-sz-accent-500 focus:ring-[3px] focus:ring-sz-accent-50 disabled:cursor-not-allowed disabled:border-sz-n-200 disabled:bg-sz-n-100 disabled:text-sz-n-400"

/** 숫자만 받고 서버 한도(10억)를 넘는 입력은 받지 않는다 */
function CostInput(props: {
  value: number | null
  disabled: boolean
  label: string
  onChange: (value: number | null) => void
}) {
  return (
    <input
      className={INPUT}
      inputMode="numeric"
      aria-label={props.label}
      placeholder="0"
      disabled={props.disabled}
      value={formatCostInput(props.value)}
      onChange={event => {
        const next = parseCostInput(event.target.value)
        if (next != null && next > COST_MAX) return
        props.onChange(next)
      }}
    />
  )
}

/**
 * 원가 · 수익(D1-C 미입력 · D1-D 입력 중 · D2 잠김 · D3 협의 중 · D4 합의 반영) — 브랜드 전용, 이 카드 밖으로 나가지 않는다.
 * 원가는 선택 입력이라 비어 있는 것이 기본이다. 저장은 전체 교체(PUT)이고 총 원가 · 수익 · 수익률은
 * 저장 응답(서버 계산)으로만 바꾼다 — 원가 소계만 입력하는 대로 미리 곱해 보여 준다.
 * [저장]은 바뀐 값이 있을 때만 켜진다(시안 D1 비활성 · D1-D 켜짐).
 */
export default function CostCard(props: {
  cost: PerformanceCost
  isSaving: boolean
  onSave: (body: PerformanceCostRequest) => void
}) {
  const { cost, isSaving, onSave } = props
  const locked = !cost.editable
  const initialUnits = Object.fromEntries(
    cost.items.map(item => [item.contractItemId, item.unitCost])
  ) as Record<number, number | null>
  const initialExtras: Record<ExtraKey, number | null> = {
    packagingCost: cost.packagingCost,
    shippingCost: cost.shippingCost,
    returnDisposalCost: cost.returnDisposalCost,
    etcCost: cost.etcCost,
  }
  const [unitCosts, setUnitCosts] = useState(initialUnits)
  const [extras, setExtras] = useState(initialExtras)

  const dirty =
    cost.items.some(
      item =>
        (unitCosts[item.contractItemId] ?? null) !==
        (initialUnits[item.contractItemId] ?? null)
    ) || EXTRA_ROWS.some(row => extras[row.key] !== initialExtras[row.key])

  const handleSave = () =>
    onSave({
      items: cost.items.map(item => ({
        contractItemId: item.contractItemId,
        unitCost: unitCosts[item.contractItemId] ?? null,
      })),
      ...extras,
    })

  const { totalCost, profit, profitRate } = cost
  const lead = locked ? (
    "집계가 완료되면 원가를 넣을 수 있어요"
  ) : profit.state === "NEGOTIATING" ? (
    <>
      총 원가는 <Em>{formatFigure(totalCost, "won")}</Em>이에요 · 수익은 리워드
      합의 뒤에 나와요
    </>
  ) : profit.value != null ? (
    <>
      원가를 빼고 <Em>{formatWon(profit.value)}</Em>이 남았어요 · 수익률{" "}
      {formatFigure(profitRate, "rate")}
    </>
  ) : (
    <>
      개당 원가를 넣으면 <Em>남는 돈</Em>이 계산돼요
    </>
  )

  const profitSub =
    profit.state === "PENDING_SETTLEMENT"
      ? "정산액이 정해지면"
      : profit.state === "NEGOTIATING"
        ? `원래 ${profit.original == null ? "—" : formatValue(profit.original, "won")}${profitRate.original != null ? ` · ${formatValue(profitRate.original, "rate")}` : ""}`
        : profit.original != null
          ? `합의 반영 · 원래 ${formatValue(profit.original, "won")}`
          : "정산액 − 총 원가 − 원고료(고정 지급)"

  return (
    <K3Card
      title="원가 · 수익"
      aside="브랜드 전용 · 선택 입력"
      lead={lead}
      foot="브랜드에게만 보여요 · 리워드와 수수료는 정산액에서 이미 빠졌고, 원고료(고정 지급)는 자동으로 반영돼요"
    >
      <table className={cn(K3_TABLE, "table-fixed")}>
        <thead>
          <tr>
            <th className={K3_TH}>상품</th>
            <th className={cn(K3_TH, "text-right")}>
              확정 수량
              {cost.items.some(
                item => item.confirmedQuantity.state === "PROJECTED"
              ) && <Est />}
            </th>
            <th className={cn(K3_TH, "text-right")}>개당 원가</th>
            <th className={cn(K3_TH, "text-right")}>원가 소계</th>
          </tr>
        </thead>
        <tbody className={K3_TBODY}>
          {cost.items.map(item => {
            const quantity = item.confirmedQuantity.value
            const projected = item.confirmedQuantity.state === "PROJECTED"
            const unitCost = unitCosts[item.contractItemId] ?? null
            const subtotal =
              !locked && unitCost != null && quantity != null
                ? unitCost * quantity
                : null
            return (
              <tr key={item.contractItemId}>
                <td className={K3_TD}>{item.productName}</td>
                <td
                  className={cn(
                    K3_TD,
                    "text-right tabular-nums",
                    projected && "text-sz-n-500"
                  )}
                >
                  {quantity == null ? "—" : `${formatNumber(quantity)}개`}
                </td>
                <td className={cn(K3_TD, "text-right")}>
                  <CostInput
                    label={`${item.productName} 개당 원가`}
                    value={unitCost}
                    disabled={locked}
                    onChange={value =>
                      setUnitCosts(prev => ({
                        ...prev,
                        [item.contractItemId]: value,
                      }))
                    }
                  />
                </td>
                <td
                  className={cn(
                    K3_TD,
                    "text-right tabular-nums",
                    subtotal == null && "text-sz-n-400"
                  )}
                >
                  {subtotal == null ? "—" : formatWon(subtotal)}
                </td>
              </tr>
            )
          })}
        </tbody>
      </table>
      <div className="h-2.5" />
      <table className={cn(K3_TABLE, "table-fixed")}>
        <thead>
          <tr>
            <th className={K3_TH}>공구 전체 비용</th>
            <th className={cn(K3_TH, "text-right")}>금액</th>
          </tr>
        </thead>
        <tbody className={K3_TBODY}>
          {EXTRA_ROWS.map(row => (
            <tr key={row.key}>
              <td className={K3_TD}>
                {row.label}
                {row.sub && <CellSub>{row.sub}</CellSub>}
              </td>
              <td className={cn(K3_TD, "text-right")}>
                <CostInput
                  label={row.label}
                  value={extras[row.key]}
                  disabled={locked}
                  onChange={value =>
                    setExtras(prev => ({ ...prev, [row.key]: value }))
                  }
                />
              </td>
            </tr>
          ))}
        </tbody>
      </table>
      <div className="mb-4 mt-3 flex justify-end">
        <Btn
          variant="primary"
          disabled={locked || !dirty}
          isLoading={isSaving}
          onClick={handleSave}
        >
          저장
        </Btn>
      </div>
      <K4
        cols={3}
        items={[
          {
            label: "총 원가",
            figure: totalCost,
            unit: "won",
            sub:
              totalCost.state === "PENDING_SETTLEMENT"
                ? "확정 수량이 정해지면"
                : "상품 원가 + 공구 전체 비용",
          },
          {
            label: "원가 차감 후 수익",
            figure: profit,
            unit: "won",
            sub: profitSub,
          },
          {
            label: "수익률",
            figure: profitRate,
            unit: "rate",
            sub:
              profitRate.state === "PENDING_SETTLEMENT"
                ? "정산액이 정해지면"
                : "확정 거래액 대비",
          },
        ]}
      />
    </K3Card>
  )
}
