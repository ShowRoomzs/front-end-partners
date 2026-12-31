import {
  K3Foot,
  K3Group,
  K3Plain,
  K3Row,
} from "@/common/components/DetailLayout/DetailLayout"
import { isRateReward, rewardText } from "@/common/utils/unitReward"
import {
  DEFAULT_POST_RETENTION_DAYS,
  POST_COMPLETION_TEXT,
} from "@/features/contracts/constants/rules"
import {
  businessDaysText,
  usePolicyValues,
} from "@/common/hooks/usePolicyValues"
import {
  WITHHOLDING_RATE_BREAKDOWN,
  withholdingRateText,
} from "@/common/constants/withholding"
import { FLINK_CLASS } from "@/features/contracts/components/shared/styles"
import {
  paymentDaysText,
  SECONDARY_USE_PERIOD_LABEL,
} from "@/features/contracts/constants/labels"
import type {
  ContractDetailResponse,
  ContractItem,
} from "@/features/contracts/types"
import { readContentExtras } from "@/features/contracts/utils/contractForm"
import {
  CLOSED_VIEWS,
  CONCLUDED_VIEWS,
  SIGNING_VIEWS,
  type ContractViewState,
} from "@/features/contracts/utils/contractView"
import {
  formatMonthDayWeek,
  fromServerDate,
  fromServerDateTime,
} from "@/features/contracts/utils/datetime"
import {
  formatKRW,
  formatNumber,
  formatOptionExtra,
  unitReward,
} from "@/features/contracts/utils/format"
import type { ReactNode } from "react"

/**
 * 샘플 줄 — 비용 값이 없는 서버에서는 지금처럼 비용을 적지 않는다.
 * 무료는 성립 후, 유료는 입금된 날부터 발송 기한을 센다(AK-92).
 */
function sampleSubLine(
  composition: string | null,
  fee: number | null | undefined
): string {
  const base = composition ?? "구성은 따로 정하지 않음"
  if (fee === undefined) return `${base} · 성립 후 3영업일 내 발송`
  return fee
    ? `${base} · ${formatKRW(fee)}(배송비 포함) · 입금된 날부터 3영업일 내 발송`
    : `${base} · 무료 · 성립 후 3영업일 내 발송`
}

interface ContractConditionsProps {
  detail: ContractDetailResponse
  view: ContractViewState
  /** 서명 단계에서 제출한 계약서를 다시 연다 — 검토 대기는 오른쪽 패널 버튼이 맡는다 */
  onOpenDraft?: () => void
}

/**
 * 계약 내용 한 장(시안 08 B3c~B9 왼쪽 `.ck-card`) — 금액 · 콘텐츠 의무 · 공구. 읽기 전용이고
 * 긴 설명은 ⓘ에 넣는다. 종결 계약도 조건은 그대로 보여 준다.
 */
export default function ContractConditions(props: ContractConditionsProps) {
  const { detail, view, onOpenDraft } = props
  const { content, fixedFee, items, period, settlement } = detail
  const isClosed = CLOSED_VIEWS.includes(view)
  const isConcluded = CONCLUDED_VIEWS.includes(view)
  const extras = readContentExtras(detail)
  // 정산 기한은 서버 정책값 — 받기 전엔 「N영업일」
  const { data: policy } = usePolicyValues()
  const reviewDays = businessDaysText(policy?.settlementReviewBusinessDays)
  const payoutDays = businessDaysText(policy?.settlementPayoutBusinessDays)

  const scope = content.secondaryUseScope?.trim()
  const start = fromServerDateTime(period.startAt)
  const end = fromServerDateTime(period.endAt)
  /*
    게시 완료 · 유지는 이제 고정이다(AK-110). 날짜나 60 · 90일을 직접 골라 둔 옛 계약만 적힌 값을 그대로 보여 준다 —
    서명한 계약의 값은 바꾸지 않는다.
  */
  const signedDueDate =
    content.dueDate &&
    end &&
    content.dueDate !== end.utcOffset(9).format("YYYY-MM-DD")
      ? fromServerDate(content.dueDate)
      : null
  const signedRetentionDays =
    content.postRetentionDays &&
    content.postRetentionDays !== DEFAULT_POST_RETENTION_DAYS
      ? content.postRetentionDays
      : null
  const payDays = paymentDaysText(fixedFee.paymentBusinessDays)

  return (
    <K3Plain>
      <K3Group title="금액">
        <K3Row
          label="원고료(고정 지급)"
          sub={
            isClosed
              ? "계약 종료 · 지급 의무 소멸"
              : !fixedFee.amount
                ? undefined
                : isConcluded
                  ? `${fixedFee.triggerLabel ?? "계약서에 적은 지급 시점"} 브랜드가 직접 지급 · ${payDays} 내에(계약서 제7조②) · 미게시면 반환은 당사자 간 청구(제19조②)`
                  : `${fixedFee.triggerLabel ?? "계약서에 적은 지급 시점"} 브랜드가 직접 지급 · 그날부터 ${payDays} 내에(계약서 제7조②) · SHOWROOMZ는 보관 · 보증 · 회수 대행 없음`
          }
        >
          {fixedFee.amount ? formatKRW(fixedFee.amount) : "없음"}
        </K3Row>
        <K3Row
          label="판매 리워드"
          tip={
            items.some(isRateReward)
              ? "확정 거래액(취소 · 반품 제외) × 상품별 리워드율 · 부가세 포함"
              : "1개당 리워드 × 확정 수량(취소 · 반품 제외) · 부가세 포함"
          }
        >
          {rewardSummary(items)}
        </K3Row>
        <K3Row
          label="리워드 세금"
          tip={`${WITHHOLDING_RATE_BREAKDOWN} · 원천징수의무자는 브랜드 · SHOWROOMZ가 위임받아 공제하고 원천징수영수증 발급 · 신고와 납부는 브랜드 · 상대가 일반 · 간이(발급 가능)면 세금계산서, 간이(발급 불가)면 지출증빙용 현금영수증 → 브랜드 확인`}
        >
          {settlement.withholdingType === "WITHHOLDING_3_3"
            ? `비사업자 · 원천징수 ${withholdingRateText()}`
            : settlement.withholdingType === "TAX_INVOICE"
              ? "사업자 · 세금계산서"
              : (settlement.withholdingLabel ?? "—")}
        </K3Row>
        {!isClosed && (
          <K3Row
            label="정산"
            tip={`모든 주문 구매확정 또는 취소 · 환불 → 금액 확인 ${reviewDays} → 자동 확정 → ${payoutDays} 내 지급`}
          >
            확정 후 {payoutDays} 내 지급
          </K3Row>
        )}
      </K3Group>

      <K3Group title="콘텐츠 의무">
        <K3Row label="게시물">{formatsText(content)}</K3Row>
        <K3Row label="게시 완료">
          {signedDueDate
            ? `${formatMonthDayWeek(signedDueDate)}까지`
            : POST_COMPLETION_TEXT}
        </K3Row>
        {signedRetentionDays && (
          <K3Row label="게시 유지" sub="스토리 제외">
            공구 종료 후 {signedRetentionDays}일
          </K3Row>
        )}
        <K3Row
          label="사전 검수"
          sub={content.brandPreReview ? "초안을 스레드로 받아 승인" : undefined}
        >
          {yesNo(content.brandPreReview, "있음", "없음")}
        </K3Row>
        <K3Row
          label="2차 활용"
          sub={
            content.secondaryUseAllowed && scope ? (
              <span className="whitespace-pre-wrap break-words">
                범위 · {scope}
              </span>
            ) : undefined
          }
          tip={
            content.secondaryUseAllowed && !scope && content.note
              ? "범위는 비고 참조"
              : undefined
          }
        >
          {yesNo(content.secondaryUseAllowed, "허용", "불허")}
          {content.secondaryUseAllowed &&
            (content.secondaryUsePeriodType === "FIXED"
              ? ` · ${content.secondaryUseMonths ?? "—"}개월`
              : content.secondaryUsePeriodType === "UNLIMITED"
                ? ` · ${SECONDARY_USE_PERIOD_LABEL.UNLIMITED}`
                : "")}
        </K3Row>
        <K3Row
          label="샘플"
          sub={
            extras.sampleProvided
              ? sampleSubLine(
                  extras.sampleComposition,
                  detail.content.sampleFee
                )
              : undefined
          }
        >
          {yesNo(extras.sampleProvided, "제공", "제공 안 함")}
        </K3Row>
      </K3Group>

      <K3Group title="공구">
        <K3Row
          label="기간"
          tip={
            start && end
              ? `${start.format("YYYY.")}${formatMonthDayWeek(start)} ${start.format("HH:mm")} 오픈 · ${end.format("YYYY.")}${formatMonthDayWeek(end)} ${end.format("HH:mm")} 종료`
              : undefined
          }
        >
          {start && end
            ? `${start.format("MM.DD")} – ${end.format("MM.DD")}${period.days === null ? "" : ` (${period.days}일)`}`
            : "미설정"}
        </K3Row>
        {items.map(item => (
          <K3Row
            key={item.contractItemId}
            label={item.productName ?? "(상품 미선택)"}
            tip={itemTip(item)}
          >
            {formatKRW(item.groupBuyPrice)} · 리워드 {rewardText(item)} ·{" "}
            {item.minQuantity === null
              ? "—"
              : `${formatNumber(item.minQuantity)}개`}
          </K3Row>
        ))}
        {content.note && (
          <K3Row label="비고">
            <span className="whitespace-pre-line">{content.note}</span>
          </K3Row>
        )}
      </K3Group>

      <K3Foot>
        {FOOT_BY_VIEW[view]}
        {onOpenDraft && SIGNING_VIEWS.includes(view) && (
          <>
            {" · "}
            <button type="button" className={FLINK_CLASS} onClick={onOpenDraft}>
              계약서 제출본 보기
            </button>
          </>
        )}
      </K3Foot>
    </K3Plain>
  )
}

const LOCKED_AFTER_REQUEST =
  "검토 요청 후에는 고칠 수 없어요 · 바꾸려면 운영팀에 문의해 취소한 뒤 새로 작성해요"

const FOOT_BY_VIEW: Partial<Record<ContractViewState, ReactNode>> = {
  reviewPending:
    "검토 중에는 고칠 수 없어요 · 운영팀이 본 내용이 바뀌면 안 돼요",
  reviewRejected:
    "반려로 편집이 다시 열렸어요 · [수정하고 다시 요청]을 누르면 작성 화면으로 가요",
  signingNone: LOCKED_AFTER_REQUEST,
  signingMine: LOCKED_AFTER_REQUEST,
  signingTheirs: LOCKED_AFTER_REQUEST,
  conclusionPending: "서명이 완료돼 고칠 수 없어요",
  concludedNoFee: "성립 후에는 고칠 수 없어요",
  concludedPaid: "성립 후에는 고칠 수 없어요",
  concludedFeeDue: "성립 후에는 고칠 수 없어요",
  declined: "거절된 계약 · 읽기 전용",
  expired: "만료된 계약 · 읽기 전용",
  canceled: "취소된 계약 · 읽기 전용",
  terminated: "해지된 계약 · 읽기 전용",
}

const yesNo = (value: boolean | null, yes: string, no: string) =>
  value === null ? "—" : value ? yes : no

/** 0개인 포맷은 빼고 적는다 — 시안은 올리는 포맷만 나열한다 */
function formatsText(content: ContractDetailResponse["content"]): string {
  return (
    [
      content.feedCount ? `피드 ${content.feedCount}` : null,
      content.reelsCount ? `릴스 ${content.reelsCount}` : null,
      content.storyCount ? `스토리 ${content.storyCount}` : null,
    ]
      .filter(Boolean)
      .join(" · ") || "—"
  )
}

/** 판매 리워드 — %로 서명했고 모두 같은 율이면 하나로, 아니면 상품마다 「상품명 4,200원 ~ 8,700원」 */
function rewardSummary(items: Array<ContractItem>): string {
  if (items.length === 0) {
    return "—"
  }
  const texts = new Set(items.map(rewardText))
  if (items.every(isRateReward) && texts.size === 1) {
    return rewardText(items[0])
  }
  return items
    .map(item => `${item.productName ?? "(상품 미선택)"} ${rewardText(item)}`)
    .join(" · ")
}

/** 옵션이 있는 상품인가 — 단품은 옵션 1개(`variantName` null)로 온다 */
const hasNamedOptions = (item: ContractItem) =>
  item.options.some(option => option.variantName !== null)

/** 상품 ⓘ — 정가 · 1개당 리워드 · 옵션마다 한 줄. 옵션 리워드는 서버 값(정산 · 계약서 PDF와 같다) */
function itemTip(item: ContractItem): string {
  const named = hasNamedOptions(item)
  const head = `정가 ${formatKRW(item.regularPrice)} · 1개당 리워드${named ? "(기본 옵션)" : ""} ${formatKRW(item.unitReward)}`
  if (!named) {
    return head
  }
  const options = item.options.map(option => {
    const reward =
      option.unitReward ?? unitReward(option.salePrice, item.rewardRate)
    const quantity =
      option.minQuantity === null
        ? "—"
        : `${formatNumber(option.minQuantity)}개`
    return `${option.variantName ?? "(삭제된 옵션)"}(${formatOptionExtra(option.optionExtraPrice)}) ${quantity} → 정가 ${formatNumber(option.regularPrice)} · 공구가 ${formatNumber(option.salePrice)} · 리워드 ${formatNumber(reward)}`
  })
  return [head, ...options].join("\n")
}
