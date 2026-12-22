import DetailCard, { FieldRow } from "@/common/components/DetailCard/DetailCard"
import Notice from "@/common/components/Notice/Notice"
import {
  businessDaysText,
  usePolicyValues,
} from "@/common/hooks/usePolicyValues"
import {
  FLINK_CLASS,
  FSUB_CLASS,
} from "@/features/contracts/components/shared/styles"
import type { ContractDetailResponse } from "@/features/contracts/types"
import {
  CLOSED_VIEWS,
  CONCLUDED_VIEWS,
  type ContractViewState,
} from "@/features/contracts/utils/contractView"
import {
  FIXED_FEE_TRIGGER_TOOLTIP,
  paymentDaysText,
} from "@/features/contracts/constants/labels"
import { formatKRW, periodText } from "@/features/contracts/utils/format"

interface ContractTermsCardProps {
  detail: ContractDetailResponse
  view: ContractViewState
  onOpenThread: () => void
}

const NOTE_BY_VIEW: Partial<Record<ContractViewState, string>> = {
  reviewPending:
    "검토 중에는 고칠 수 없어요 — 운영팀이 본 내용이 바뀌면 안 돼요",
  reviewRejected: "반려로 편집이 다시 열렸어요",
  signingNone: "검토 요청 뒤에는 고칠 수 없어요 — 외부 전자서명 진행 중",
  signingMine: "검토 요청 뒤에는 고칠 수 없어요 — 외부 전자서명 진행 중",
  signingTheirs: "검토 요청 뒤에는 고칠 수 없어요 — 외부 전자서명 진행 중",
  conclusionPending: "서명이 끝나 고칠 수 없어요",
  concludedNoFee: "체결 후에는 고칠 수 없어요",
  concludedPaid: "체결 후에는 고칠 수 없어요",
  concludedFeeDue: "체결 후에는 고칠 수 없어요",
  declined: "거절된 계약 · 읽기 전용",
  expired: "만료된 계약 · 읽기 전용",
  canceled: "취소된 계약 · 읽기 전용",
  terminated: "해지된 계약 · 읽기 전용",
}

/** 「계약 조건」 — 상대 · 공구명 · 기간 · 고정 지급비(지급 시점 · 지급 주체). 읽기 전용 */
export default function ContractTermsCard(props: ContractTermsCardProps) {
  const { detail, view, onOpenThread } = props
  const { counterparty, period, fixedFee } = detail
  const isClosed = CLOSED_VIEWS.includes(view)
  const period_ = periodText(period.startAt, period.endAt)
  // 시안 B5 「정산 · 확정 후 3영업일 지급 i」 — 지급 기한은 서버 정책값(settlementPayoutBusinessDays)
  const { data: policy } = usePolicyValues()
  const payoutDays = businessDaysText(policy?.settlementPayoutBusinessDays)

  return (
    <DetailCard title="계약 조건" note={NOTE_BY_VIEW[view]}>
      {view === "concludedFeeDue" && (
        <Notice tone="info" className="mb-4">
          <b className="font-semibold">
            고정 지급비 {formatKRW(fixedFee.amount)}은{" "}
            {fixedFee.triggerLabel ?? "계약서에 적은 지급 시점"}{" "}
            {paymentDaysText(fixedFee.paymentBusinessDays)} 안에 직접 지급해
            주세요.
          </b>{" "}
          SHOWROOMZ는 대금을 중개하지 않고 지급 여부를 기록 · 확인하지 않아요.
        </Notice>
      )}
      <FieldRow label="계약 상대">
        {counterparty.showroomName ?? "—"}{" "}
        {counterparty.connectionId !== null && (
          <button type="button" className={FLINK_CLASS} onClick={onOpenThread}>
            대화방 열기
          </button>
        )}
      </FieldRow>
      <FieldRow label="공구명">
        {detail.title ?? "—"}
        {!isClosed && !CONCLUDED_VIEWS.includes(view) && (
          <div className={FSUB_CLASS}>
            내부 관리용 식별명 · 소비자에게 보이는 제목과 별개
          </div>
        )}
      </FieldRow>
      <FieldRow label="공구 기간">
        <span className="tabular-nums">
          {period_ ?? "미설정"}
          {period.days !== null && (
            <span className="text-sz-n-500"> ({period.days}일)</span>
          )}
        </span>
      </FieldRow>
      <FieldRow label="고정 지급비">
        <span className="tabular-nums">{formatKRW(fixedFee.amount ?? 0)}</span>
        <div className={FSUB_CLASS}>
          {isClosed ? (
            "계약 종결 · 지급 의무 소멸"
          ) : fixedFee.amount ? (
            <>
              지급 시점{" "}
              {/* 기-28 — 작성 폼(B1) `.seg-i`와 같은 title 툴팁. 서버 정의가 오면(main) 그것을 쓴다 */}
              <b
                className="font-semibold text-sz-n-700"
                title={triggerTooltip(fixedFee)}
              >
                {fixedFee.triggerLabel ?? "—"}
              </b>{" "}
              · 브랜드가 직접 지급 ·{" "}
              {paymentDaysText(fixedFee.paymentBusinessDays)} 안에(계약서
              제7조②)
            </>
          ) : (
            "지급하지 않음"
          )}
        </div>
      </FieldRow>
      {!isClosed && (
        <FieldRow label="정산">
          <span
            title={`주문 종결 → 정산 확인 → 자동 확정 → ${payoutDays} 후 지급`}
          >
            확정 후 {payoutDays} 지급
          </span>
        </FieldRow>
      )}
    </DetailCard>
  )
}

function triggerTooltip(fixedFee: ContractDetailResponse["fixedFee"]) {
  if (!fixedFee.trigger) {
    return undefined
  }
  const definition =
    fixedFee.triggerDescription ?? FIXED_FEE_TRIGGER_TOOLTIP[fixedFee.trigger]
  return `${definition} — 그 뒤 ${paymentDaysText(fixedFee.paymentBusinessDays)} 안에 지급`
}
