import { ModalShell } from "@/common/components/ModalShell/ModalShell"
import Notice from "@/common/components/Notice/Notice"
import { unitRewardsOf, wonRangeText } from "@/common/utils/unitReward"
import Btn from "@/features/contracts/components/shared/Btn"
import ConsentCheck from "@/features/contracts/components/shared/ConsentCheck"
import { TermRow, Terms } from "@/features/contracts/components/shared/Terms"
import { FIXED_FEE_TRIGGER_LABEL } from "@/features/contracts/constants/labels"
import {
  WARNING_DISCOUNT_RATE,
  WARNING_PERIOD_DAYS,
  WARNING_REWARD_RATE,
  WARNING_START_AFTER_DAYS,
} from "@/features/contracts/constants/rules"
import type {
  ContractCounterpartyOption,
  ContractWarning,
} from "@/features/contracts/types"
import type { ContractFormValues } from "@/features/contracts/utils/contractForm"
import { inclusiveDays } from "@/features/contracts/utils/datetime"
import { formatKRW } from "@/features/contracts/utils/format"
import dayjs from "dayjs"
import { useState } from "react"

interface ReviewRequestModalProps {
  values: ContractFormValues
  counterparties: Array<ContractCounterpartyOption>
  warnings: Array<ContractWarning>
  isPending: boolean
  onCancel: () => void
  onConfirm: () => void
}

/**
 * 시안 C3 — 검토 요청 확인. 이 버튼은 서명도 결제도 하지 않지만 누르면 편집이 잠기고
 * 어드민 검토로 넘어가므로 반드시 경유한다. 경고는 막지 않고 **열거 + 체크**를 받는다.
 */
export default function ReviewRequestModal(props: ReviewRequestModalProps) {
  const { values, counterparties, warnings, isPending, onCancel, onConfirm } =
    props
  const [acknowledged, setAcknowledged] = useState(false)
  const needsAck = warnings.length > 0

  const counterpartName =
    counterparties.find(item => item.creatorId === values.creatorId)
      ?.showroomName ?? "—"
  const start = values.groupBuyStartAt ? dayjs(values.groupBuyStartAt) : null
  const end = values.groupBuyEndAt ? dayjs(values.groupBuyEndAt) : null
  const items = values.items.filter(item => item.productId !== null)
  const rewards = wonRangeText(items.flatMap(unitRewardsOf))

  return (
    <ModalShell
      isOpen
      title="검토를 요청할까요?"
      width={520}
      onClose={onCancel}
      bodyClassName="max-h-[70vh] overflow-y-auto p-5 text-[12px] leading-[1.7] text-sz-n-700"
      footer={
        <>
          <Btn variant="ghost" onClick={onCancel}>
            닫기
          </Btn>
          <Btn
            variant="primary"
            disabled={needsAck && !acknowledged}
            isLoading={isPending}
            onClick={onConfirm}
          >
            검토 요청
          </Btn>
        </>
      }
    >
      <Terms className="mb-4 px-3">
        <TermRow label="계약 상대" labelWidth={96} className="py-2">
          {counterpartName}
        </TermRow>
        <TermRow label="공구명" labelWidth={96} className="py-2">
          {values.title || "—"}
        </TermRow>
        <TermRow
          label="공구 기간"
          labelWidth={96}
          className="py-2 tabular-nums"
        >
          {start && end
            ? `${start.format("YYYY.MM.DD")} ~ ${end.format("YYYY.MM.DD")} (${inclusiveDays(start, end)}일)`
            : "—"}
        </TermRow>
        <TermRow
          label="상품 항목"
          labelWidth={96}
          className="py-2 tabular-nums"
        >
          {items.length}건{rewards ? ` · 1개당 리워드 ${rewards}` : ""}
        </TermRow>
        <TermRow
          label="원고료(고정 지급)"
          labelWidth={96}
          className="py-2 tabular-nums"
        >
          <b className="font-semibold text-sz-n-900">
            {values.fixedFeeAmount ? formatKRW(values.fixedFeeAmount) : "없음"}
          </b>
          {!!values.fixedFeeAmount && values.fixedFeeTrigger && (
            <span className="text-sz-n-500">
              {" "}
              · {FIXED_FEE_TRIGGER_LABEL[values.fixedFeeTrigger]} · 브랜드 직접
              지급
            </span>
          )}
        </TermRow>
      </Terms>

      {needsAck && (
        <Notice tone="consent" className="flex flex-col gap-2">
          <div>
            <b className="font-semibold text-sz-n-900">
              확인이 필요한 항목이 {warnings.length}건 있어요
            </b>
          </div>
          <div className="leading-[1.8]">
            {warnings.map(warning => (
              <div key={warning.code}>· {warningText(warning, values)}</div>
            ))}
          </div>
          <ConsentCheck checked={acknowledged} onChange={setAcknowledged}>
            위 항목을 확인했고 이 조건으로 검토를 요청해요
          </ConsentCheck>
        </Notice>
      )}

      <Notice tone="info" className={needsAck ? "mt-3" : undefined}>
        운영팀이 확인한 뒤 양쪽에 전자서명을 요청해요. 검토 중에는 수정할 수
        없어요.
      </Notice>
    </ModalShell>
  )
}

/**
 * 확인이 필요한 항목 한 줄(시안 C3) — 판정은 서버가 하고, 글은 화면이 코드로 고른다.
 * 모르는 코드는 서버 문장을 그대로 보여 준다.
 */
function warningText(
  warning: ContractWarning,
  values: ContractFormValues
): string {
  const start = values.groupBuyStartAt ? dayjs(values.groupBuyStartAt) : null
  const end = values.groupBuyEndAt ? dayjs(values.groupBuyEndAt) : null
  switch (warning.code) {
    case "W1": {
      const [, name, rate] =
        /^(.+)의 할인율이 ([\d.]+)%/.exec(warning.message) ?? []
      return name
        ? `${name} 할인율이 ${rate}%예요(${WARNING_DISCOUNT_RATE}% 초과)`
        : warning.message
    }
    case "W2": {
      const [, name] = /^(.+)의 리워드/.exec(warning.message) ?? []
      return `${name ? `${name} ` : ""}리워드가 공구가의 ${WARNING_REWARD_RATE}%를 넘어요`
    }
    case "W3":
      return start && end
        ? `공구 기간이 ${inclusiveDays(start, end)}일이에요(${WARNING_PERIOD_DAYS}일 초과)`
        : warning.message
    case "W4":
      return `시작일이 검토 요청일에서 ${WARNING_START_AFTER_DAYS}일 넘게 남았어요`
    case "W6":
      return `원고료(고정 지급)가 ${formatKRW(values.fixedFeeAmount)}이에요(100만원 초과)`
    default:
      return warning.message
  }
}
