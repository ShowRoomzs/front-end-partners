import {
  businessDaysText,
  usePolicyValues,
} from "@/common/hooks/usePolicyValues"
import StatusBadge from "@/common/components/StatusBadge/StatusBadge"
import {
  DetailCard,
  Dim,
  InfoRow,
} from "@/features/claims/components/detail/DetailParts"
import {
  SELLER_BORNE_INTAKE_LABEL,
  SELLER_BORNE_REASONS,
} from "@/features/claims/constants/params"
import type {
  ClaimDetailResponse,
  ClaimFreightRow,
  ClaimRefund,
} from "@/features/claims/types"
import {
  useGetClaimDetail,
  useGetClaimDetails,
} from "@/features/claims/hooks/useClaimQueries"
import { splitClaimIdOf } from "@/features/claims/utils/split"
import {
  formatFullDateTime,
  formatMonthDay,
  formatMonthDayTime,
  formatWon,
  isDisputeRefunded,
} from "@/features/claims/utils/format"
import { formatTrackingNumber } from "@/features/orders/utils/view"
import { cn } from "@/lib/utils"
import dayjs from "dayjs"
import type { ReactNode } from "react"

/*
  상세 모달 왼쪽 카드(시안 11 A안) — (처리 결과) → 신청 → 회수 · 입고 → 환불 → 회수 박스 → 첨부.
  긴 근거는 값 옆 i 말풍선으로 접는다. 버튼은 두지 않는다(오른쪽 패널).
*/

type DetailProps = { detail: ClaimDetailResponse }

/* ─────────────── 신청 · 회수 · 첨부 ─────────────── */

/** 「사유」 말풍선 — 운영팀 개설 근거 · 교환 배송비를 누가 냈는지 */
function reasonTip(detail: ClaimDetailResponse) {
  const { summary } = detail
  const parts: Array<string> = []
  if (summary.openedByOperator) {
    parts.push("운영팀 개설")
    if (summary.openReason) parts.push(summary.openReason)
  }
  const intake = SELLER_BORNE_INTAKE_LABEL[summary.reasonCode]
  const charged = detail.reshipFeeCharged ?? detail.exchangeFeeCharged
  if (summary.type === "EXCHANGE" && charged !== null) {
    parts.push(
      charged
        ? "교환 배송비(왕복) · 교환 신청 때 앱에서 결제"
        : `교환 배송비 없음${intake ? ` · ${intake} 접수라 브랜드 부담(착불 회수)` : ""}`
    )
  } else if (intake) {
    parts.push(`${intake} 접수라 배송비는 브랜드 부담(착불 회수)`)
  }
  return parts.length > 0 ? parts.join(" · ") : undefined
}

export function RequestCard({ detail }: DetailProps) {
  const { summary } = detail
  // 끝난 건은 첨부를 신청 카드 안 한 줄로 둔다(D2)
  const isClosed = summary.stage === "DONE"
  const detailRequired =
    summary.reasonCode === "OTHER" ||
    SELLER_BORNE_REASONS.includes(summary.reasonCode)
  return (
    <DetailCard title="신청" rows>
      <InfoRow label="접수번호">{summary.claimNumber}</InfoRow>
      <InfoRow label="유형">{summary.typeLabel}</InfoRow>
      <InfoRow label="소비자">
        {summary.consumerName}
        {detail.consumerPhone && <Dim> · {detail.consumerPhone}</Dim>}
      </InfoRow>
      <InfoRow label="상품 · 옵션">
        {summary.productName}
        <Dim> / {summary.optionName ?? "단품"}</Dim>
      </InfoRow>
      {summary.type === "EXCHANGE" && (
        <InfoRow
          label="교환 옵션"
          tip="같은 상품의 다른 옵션 맞교환 · 차액 없음"
        >
          {summary.productName} {summary.optionName ?? ""} →{" "}
          <b className="font-semibold">{summary.exchangeOptionName ?? "—"}</b>
        </InfoRow>
      )}
      <InfoRow label="수량">{summary.quantity}개</InfoRow>
      <InfoRow label="사유" tip={reasonTip(detail)}>
        {summary.reasonLabel}
      </InfoRow>
      {detail.reasonDetail && (
        <InfoRow
          label="상세 내용"
          tip={
            detailRequired
              ? "소비자 작성 · 이 사유는 상세 내용 입력이 필수예요"
              : "소비자 작성"
          }
        >
          <span className="leading-[1.6]">{detail.reasonDetail}</span>
        </InfoRow>
      )}
      {isClosed && detail.consumerAttachments.length > 0 && (
        <InfoRow label="소비자 첨부">
          <Thumbs urls={detail.consumerAttachments} small />
        </InfoRow>
      )}
      {!isDisputeRefunded(detail) && (
        <InfoRow label="신청 일시">
          {formatFullDateTime(summary.requestedAt)}
        </InfoRow>
      )}
    </DetailCard>
  )
}

const WEEKDAY = ["일", "월", "화", "수", "목", "금", "토"]

export function CollectionCard({ detail }: DetailProps) {
  const { summary } = detail
  const collection = summary.collection
  const arrivedAt = collection?.arrivedAt ?? null
  const { data: policy } = usePolicyValues()
  return (
    <DetailCard title="회수 · 입고" rows>
      <InfoRow
        label="회수 송장"
        tip={
          collection?.trackingNumber
            ? "소비자 입력 · 받았던 택배사로 착불 발송"
            : undefined
        }
      >
        {collection?.trackingNumber ? (
          `${collection.carrierLabel ?? ""} ${formatTrackingNumber(collection.trackingNumber)}`
        ) : (
          <Dim>소비자가 아직 회수 송장을 입력하지 않았어요</Dim>
        )}
      </InfoRow>
      <InfoRow label="입고 확인">
        {summary.receivedAt ? formatFullDateTime(summary.receivedAt) : "—"}
        {detail.inspection?.autoReceived && <Dim> · 자동 입고</Dim>}
      </InfoRow>
      {summary.inspectDueAt && detail.actions.canPass && (
        <InfoRow label="검수 기한">
          {dayjs(formatFullDateTime(summary.inspectDueAt)).format("YYYY.MM.DD")}
          까지
          {arrivedAt && (
            <>
              {" "}
              · 도착 {formatMonthDay(arrivedAt)}(
              {WEEKDAY[dayjs(formatFullDateTime(arrivedAt)).day()]})
              {typeof policy?.claimInspectDueBusinessDays === "number" &&
                ` + ${businessDaysText(policy.claimInspectDueBusinessDays)}`}
            </>
          )}
        </InfoRow>
      )}
    </DetailCard>
  )
}

function Thumbs({ urls, small }: { urls: Array<string>; small?: boolean }) {
  return (
    <div className="flex flex-wrap gap-2">
      {urls.map((url, index) => (
        <a
          key={url}
          href={url}
          target="_blank"
          rel="noreferrer"
          className={cn(
            "block overflow-hidden rounded-[6px] border border-sz-n-200 bg-sz-n-100",
            small ? "size-[72px]" : "size-[104px]"
          )}
          aria-label={`사진 ${index + 1} 크게 보기`}
        >
          <img
            src={url}
            alt={`사진 ${index + 1}`}
            className="size-full object-cover"
          />
        </a>
      ))}
    </div>
  )
}

export function AttachmentCards({ detail }: DetailProps) {
  return (
    <>
      {detail.summary.stage !== "DONE" &&
        detail.consumerAttachments.length > 0 && (
          <DetailCard
            title="소비자 첨부"
            note={`${detail.consumerAttachments.length}장 · 신청 시 제출`}
          >
            <Thumbs urls={detail.consumerAttachments} />
          </DetailCard>
        )}
      {detail.sellerEvidences.length > 0 && (
        <DetailCard
          title={
            detail.inspection?.result === "REASON_OVERTURNED"
              ? "사유 번복 증빙"
              : "브랜드 반려 증빙"
          }
          note={`${detail.sellerEvidences.length}장 · 소비자에게 그대로 전달됨`}
        >
          {detail.rejectDetail && (
            <div className="mb-3 text-[12px] leading-[1.6] text-sz-n-700">
              {detail.rejectDetail}
            </div>
          )}
          <Thumbs urls={detail.sellerEvidences} />
        </DetailCard>
      )}
    </>
  )
}

/* ─────────────── 환불 ─────────────── */

/** 환불 계산식 — 「상품 41,600원 − 반품 배송비 3,000원(편도) − 최초 배송비 3,000원(무료배송 주문)」 */
function refundFormula(refund: ClaimRefund) {
  return [
    `상품 ${formatWon(refund.itemAmount)}`,
    refund.returnFee > 0 &&
      ` − 반품 배송비 ${formatWon(refund.returnFee)}(편도)`,
    refund.initialDeliveryFee > 0 &&
      ` − 최초 배송비 ${formatWon(refund.initialDeliveryFee)}(무료배송 주문)`,
    refund.paidDeliveryFeeRefund > 0 &&
      ` + 처음 결제한 배송비 ${formatWon(refund.paidDeliveryFeeRefund)}`,
  ]
    .filter(Boolean)
    .join("")
}

/** 환불 예정(B1) — 판정 전만. 「배송비는 브랜드가 부담」은 소비자 귀책 반품일 때만 보인다 */
export function RefundCard(props: {
  detail: ClaimDetailResponse
  /** 체크를 반영한 환불 예정액 */
  expected: number
  fault: { checked: boolean; onChange: (checked: boolean) => void } | null
  /** 체크를 켜면 더 돌려주는 금액 */
  restored: number
}) {
  const { detail, expected, fault, restored } = props
  const { refund } = detail
  if (!refund) return null
  const hasSameBox = (detail.sameBoxClaims ?? []).length > 0
  return (
    <DetailCard title="환불" rows>
      <InfoRow
        label="환불 예정액"
        sub={hasSameBox ? "같은 박스 신청을 합친 금액" : undefined}
        tip={
          fault?.checked
            ? `${refundFormula(refund)} + 브랜드 부담 배송비 ${formatWon(restored)}`
            : refundFormula(refund)
        }
      >
        <span className="text-[16px] font-semibold">{formatWon(expected)}</span>
      </InfoRow>
      {fault && (
        <InfoRow
          label="배송비 부담"
          tip={
            restored > 0
              ? `켜면 배송비를 빼지 않고 ${formatWon(refund.requestExpectedAmount + restored)} 환불 · ${formatWon(restored)} 브랜드 부담`
              : "환불에서 뺀 배송비가 없어 켜도 환불액은 그대로예요"
          }
        >
          <label className="inline-flex cursor-pointer items-center gap-1.5 text-[12px] font-normal text-sz-n-800">
            <input
              type="checkbox"
              checked={fault.checked}
              onChange={event => fault.onChange(event.target.checked)}
            />
            배송비는 브랜드가 부담
            {hasSameBox && <Dim> · 같은 박스 전체에 적용</Dim>}
          </label>
        </InfoRow>
      )}
    </DetailCard>
  )
}

/* ─────────────── 회수 박스(B2c) ─────────────── */

/** 한 박스로 회수된 신청 목록 — 다른 건은 누르면 그 상세로 옮긴다 */
export function SameBoxCard(props: {
  detail: ClaimDetailResponse
  onOpenClaim?: (claimId: number) => void
}) {
  const { detail, onOpenClaim } = props
  const { summary } = detail
  const others = detail.sameBoxClaims ?? []
  // 바꿀 옵션은 같은 박스 목록에 없어 그 건의 상세에서 읽는다 — 읽기 전에는 수량만 적는다
  const isExchange = summary.type === "EXCHANGE"
  const details = useGetClaimDetails(
    isExchange ? others.map(item => item.claimId) : []
  )
  const exchangeTo = (index: number) =>
    details[index]?.data?.summary.exchangeOptionName ?? null
  const collection = summary.collection
  const itemClass =
    "grid w-full grid-cols-[minmax(0,1fr)_84px_96px] items-center gap-2 px-3 py-2.5 text-left text-[12px] text-sz-n-800"
  return (
    <DetailCard
      title="회수 박스"
      note={`상품 ${others.reduce((sum, item) => sum + item.quantity, summary.quantity)}개 · 신청 ${others.length + 1}건`}
    >
      {collection && (
        <div className="mb-2.5 flex flex-wrap gap-x-3.5 text-[12px] tabular-nums text-sz-n-600">
          {collection.trackingNumber && (
            <span>
              {collection.carrierLabel ?? ""}{" "}
              {formatTrackingNumber(collection.trackingNumber)}
            </span>
          )}
          {summary.receivedAt && (
            <span>입고 {formatMonthDayTime(summary.receivedAt)}</span>
          )}
          {summary.inspectDueAt && (
            <span>검수 기한 {formatMonthDay(summary.inspectDueAt)}</span>
          )}
        </div>
      )}
      <div className="overflow-hidden rounded-[8px] border border-sz-n-200">
        <div className={cn(itemClass, "bg-sz-n-50")}>
          <span>{summary.productLabel}</span>
          <span className="tabular-nums text-sz-n-600">
            {summary.claimNumber}
          </span>
          <span className="text-right text-[11px] text-sz-n-500">
            지금 보는 건
          </span>
        </div>
        {others.map((item, index) => (
          <button
            key={item.claimNumber}
            type="button"
            disabled={!onOpenClaim}
            onClick={() => onOpenClaim?.(item.claimId)}
            className={cn(
              itemClass,
              "border-t border-sz-n-100 enabled:cursor-pointer enabled:hover:bg-sz-n-50"
            )}
          >
            <span>
              {item.productName}
              {exchangeTo(index)
                ? ` → ${exchangeTo(index)}`
                : item.optionName && ` / ${item.optionName}`}
              {(!exchangeTo(index) || item.quantity > 1) &&
                ` · ${item.quantity}개`}
            </span>
            <span className="tabular-nums text-sz-accent-600">
              {item.claimNumber}
            </span>
            <span className="text-right text-[11px] text-sz-n-500">
              {item.statusLabel}
              {onOpenClaim && " ›"}
            </span>
          </button>
        ))}
      </div>
      <p className="m-0 mt-2 text-[11px] text-sz-n-500">
        검수는 건마다 따로 해요 · 책임과{" "}
        {summary.type === "EXCHANGE" ? "교환 배송비" : "반품 배송비"}는 박스
        하나로 같이 바뀌어요 · 둘 다 재발송 대기면 한 송장으로 묶어 보낼 수
        있어요
      </p>
    </DetailCard>
  )
}

/* ─────────────── 처리 결과 · 반려 · 재발송 ─────────────── */

/** 반려 사유 말풍선 — 법적 근거(있을 때만) · 증빙 장수 · 제출일 */
function rejectTip(detail: ClaimDetailResponse) {
  const { summary, rejection } = detail
  return [
    rejection?.legalBasisLabel,
    `브랜드 증빙 ${summary.sellerEvidenceCount}장`,
    summary.rejectedAt && `${formatFullDateTime(summary.rejectedAt)} 제출`,
  ]
    .filter(Boolean)
    .join(" · ")
}

/**
 * 고정 배송비 전에 결제한 주문의 운임 정산 줄 — 소비자가 낸 선불 운임을 돌려준 행만 「운임 정산」이라 부른다(AK-14 ⑦).
 * 지금 주문의 배송비 변경은 환불 금액 말풍선에 적는다.
 */
function splitFreight(rows: Array<ClaimFreightRow>) {
  return {
    legacy: rows.filter(row => row.prepaidFreight > 0),
    current: rows.filter(row => row.prepaidFreight === 0),
  }
}

function freightNote(row: ClaimFreightRow) {
  const restored = [
    row.returnFeeRestored > 0 &&
      `반품 배송비 ${formatWon(row.returnFeeRestored)}`,
    row.initialFeeRestored > 0 &&
      `최초 배송비 ${formatWon(row.initialFeeRestored)}`,
  ].filter(Boolean)
  if (restored.length > 0)
    return `뺐던 ${restored.join(" · ")}을 환불에 더했어요`
  if (row.collectFreight > 0) {
    return `${row.triggerLabel} · 회수 배송비 ${formatWon(row.collectFreight)} 소비자 부담`
  }
  return null
}

/** 끝난 건(D1 ~ D4) · 재발송 대기/중(B1s) · 반려 보류의 결과 카드 — 왼쪽 맨 위 */
export function ResultCard(props: {
  detail: ClaimDetailResponse
  badge: ReactNode
  onOpenClaim?: (claimId: number) => void
}) {
  const { detail, badge, onOpenClaim } = props
  const { summary, result, rejection, inspection } = detail
  const code = summary.outcome?.code
  const { legacy, current } = splitFreight(inspection?.freight ?? [])
  const disputeAccepted = summary.dispute?.accepted ? summary.dispute : null
  const isRejectReturn = summary.reshipReason === "REJECT_RETURN"
  const isRefund = code === "REFUNDED" || code === "REFUND_PENDING"
  const reshipSent = !!summary.reshipTrackingNumber
  const overturned = inspection?.result === "REASON_OVERTURNED"
  const fee = summary.reshipFee
  const splitFrom = rejection?.splitFromClaimNumber ?? null
  const splitFromId = splitClaimIdOf(detail)
  // 원래 건에는 통과한 수량만 남는다(서버 splitFromClaimNumber) — 두 건을 더하면 처음 신청 수량이다
  const { data: origin } = useGetClaimDetail(splitFromId)
  const passed = origin?.summary.quantity ?? null
  /** 일부 반려로 갈라져 다시 보내기를 기다리는 건(B1s) */
  const isSplitWaiting = !!splitFrom && !summary.outcome

  return (
    <DetailCard title="처리 결과" rows>
      <InfoRow label="결과">
        {!isSplitWaiting && badge}
        {disputeAccepted && <Dim> · 반려 이의 인용</Dim>}
        {splitFrom &&
          (isSplitWaiting ? (
            `일부 반려 · ${summary.quantity}개`
          ) : (
            <Dim> · 일부 반려 {summary.quantity}개</Dim>
          ))}
      </InfoRow>
      {splitFrom && (
        <InfoRow
          label="원래 접수번호"
          tip={
            origin && origin.summary.amount !== null
              ? `통과 ${origin.summary.quantity}개 환불 ${formatWon(origin.summary.amount)} · PG 자동`
              : undefined
          }
        >
          {onOpenClaim && splitFromId ? (
            <button
              type="button"
              className="cursor-pointer text-sz-accent-600 hover:underline"
              onClick={() => onOpenClaim(splitFromId)}
            >
              {splitFrom}
            </button>
          ) : (
            splitFrom
          )}
          <Dim>
            {passed === null
              ? " · 나머지 수량은 검수 통과"
              : ` · ${passed + summary.quantity}개 중 ${passed}개 통과`}
          </Dim>
        </InfoRow>
      )}
      {isRefund && (
        <>
          <InfoRow
            label="환불 금액"
            tip={
              [
                disputeAccepted
                  ? "반려가 반품 승인과 같아져 배송비를 빼지 않아요"
                  : detail.refund && refundFormula(detail.refund),
                ...current.map(freightNote),
              ]
                .filter(Boolean)
                .join(" · ") || undefined
            }
          >
            <span className="font-semibold">
              {summary.amount !== null
                ? formatWon(summary.amount)
                : detail.refund
                  ? formatWon(detail.refund.requestExpectedAmount)
                  : "—"}
            </span>
          </InfoRow>
          {!disputeAccepted && (
            <InfoRow label="환불">
              {code === "REFUNDED" ? (
                <>
                  {formatFullDateTime(summary.completedAt)}
                  <Dim> · PG 자동</Dim>
                </>
              ) : (
                <Dim>환불 대기</Dim>
              )}
            </InfoRow>
          )}
        </>
      )}
      {disputeAccepted && (
        <>
          <InfoRow label="책임">브랜드</InfoRow>
          <InfoRow label="상품">
            브랜드 보관 <Dim>· 다시 보내지 않아요</Dim>
          </InfoRow>
          <InfoRow label="재발송비">청구 취소</InfoRow>
        </>
      )}
      {overturned && (
        <InfoRow label="판정" sub={inspection.explanation ?? undefined}>
          {inspection.resultLabel ?? "사유 번복"}
        </InfoRow>
      )}
      {summary.rejectReasonLabel && !disputeAccepted && (
        <InfoRow label="반려 사유" tip={rejectTip(detail)}>
          {summary.rejectReasonLabel}
        </InfoRow>
      )}
      {!isSplitWaiting &&
        (summary.stage === "RESHIP" ||
          code === "RESHIPPING" ||
          code === "EXCHANGED") && (
          <InfoRow
            label={
              isRejectReturn
                ? "보낼 상품"
                : summary.status === "RESHIP_READY"
                  ? "보낼 옵션"
                  : "보낸 옵션"
            }
          >
            {summary.shipLabel ?? summary.productLabel}
            {isRejectReturn && <Dim> · 회수한 원래 상품</Dim>}
          </InfoRow>
        )}
      {fee && !isRefund && code !== "REJECTED" && (
        <InfoRow
          label={
            isSplitWaiting
              ? "반려 재발송비"
              : isRejectReturn || !overturned
                ? feeLabel(detail)
                : "교환 배송비"
          }
          tip={
            isRejectReturn
              ? isSplitWaiting && fee.status === "DEDUCTED"
                ? `${splitFrom} 통과분 환불에서 뺐어요 · 소비자 결제 없이 바로 재발송 대기`
                : undefined
              : overturned
                ? "사유 번복 · 교환 배송비(왕복)"
                : "교환 배송비(왕복) · 교환 신청 때 앱에서 결제"
          }
        >
          {formatWon(fee.amount)} <Dim>· {fee.statusLabel}</Dim>
        </InfoRow>
      )}
      {(reshipSent || code === "EXCHANGED") && (
        <InfoRow
          label={isRejectReturn ? "반송 송장" : "재발송 송장"}
          tip={
            isRejectReturn && fee && fee.amount > 0
              ? "소비자 재발송비 결제 후 발송"
              : undefined
          }
        >
          {summary.reshipCarrierLabel ?? "—"}{" "}
          {formatTrackingNumber(summary.reshipTrackingNumber)}
        </InfoRow>
      )}
      {code === "EXCHANGED" && (
        <InfoRow
          label="도착"
          tip={
            result?.confirmDueAt
              ? `구매확정 7일 재시작 · ${formatFullDateTime(result.confirmDueAt)} 예정`
              : undefined
          }
        >
          {formatFullDateTime(result?.reshipDeliveredAt ?? summary.completedAt)}
        </InfoRow>
      )}
      {code === "REJECTED" &&
        (result?.rejectionEnd === "DISPOSED" ? (
          <InfoRow label="종료">
            {formatFullDateTime(result.disposedAt)}
            <Dim> · 보관 기간 만료 · 폐기 기록</Dim>
          </InfoRow>
        ) : (
          <InfoRow label="반송 완료">
            {formatFullDateTime(
              result?.reshipDeliveredAt ?? summary.completedAt
            )}
          </InfoRow>
        ))}
      {legacy.length > 0 && (
        <InfoRow label="운임 정산" tip="브랜드 정산 「± 운임 정산」에 반영">
          {legacy.map((row, index) => (
            <div key={`${row.trigger}-${index}`}>
              {row.triggerLabel} · {row.signedAmount > 0 ? "+" : "−"}
              {formatWon(Math.abs(row.signedAmount))}
            </div>
          ))}
        </InfoRow>
      )}
    </DetailCard>
  )
}

const feeLabel = (detail: ClaimDetailResponse) =>
  detail.summary.reshipReason === "EXCHANGE" ? "교환 배송비" : "재발송비"

/** 반려 보류 — 결제 기한 · 고지 회차 · 보관 기한. 이의가 열려 있으면 고지 · 보관 대신 이의를 보여 준다 */
export function HoldCard({ detail }: DetailProps) {
  const { summary, notices, inspection } = detail
  const { storage, dispute, reshipFee } = summary
  const overturned = inspection?.result === "REASON_OVERTURNED"
  const paused = !!dispute?.deadlinePaused && !dispute.accepted
  const isExpired = storage?.phase === "EXPIRED"

  return (
    <DetailCard title={overturned ? "사유 번복 · 결제 대기" : "반려 보류"} rows>
      {overturned ? (
        <InfoRow label="판정" sub={inspection.explanation ?? undefined}>
          {inspection.resultLabel ?? "사유 번복"}
        </InfoRow>
      ) : (
        <InfoRow label="반려 사유" tip={rejectTip(detail)}>
          {summary.rejectReasonLabel ?? "—"}
          <Dim> · {formatFullDateTime(summary.rejectedAt)}</Dim>
        </InfoRow>
      )}
      {(inspection?.overturnFee ?? reshipFee?.amount) !== undefined && (
        <InfoRow
          label={overturned ? "교환 배송비" : "재발송비"}
          tip={overturned ? "사유 번복 · 교환 배송비(왕복)" : undefined}
        >
          {formatWon(
            (overturned ? inspection.overturnFee : null) ??
              reshipFee?.amount ??
              0
          )}
          {reshipFee && <Dim> · {reshipFee.statusLabel}</Dim>}
        </InfoRow>
      )}
      {dispute?.filed && !dispute.accepted && !dispute.decision && (
        <InfoRow label="소비자 이의">
          <StatusBadge variant="info">이의 접수</StatusBadge>
          {dispute.filedAt && (
            <Dim> · {formatFullDateTime(dispute.filedAt)}</Dim>
          )}
        </InfoRow>
      )}
      {reshipFee?.dueAt && (
        <InfoRow
          label="결제 기한"
          sub={paused ? "멈추기 전 기한이에요" : undefined}
        >
          {formatFullDateTime(reshipFee.dueAt)}
          {paused && <Dim> · 멈춤</Dim>}
        </InfoRow>
      )}
      {!overturned && !(paused && dispute?.filed) && (
        <>
          <InfoRow label="미결제 고지">
            {notices.length === 0
              ? "아직 고지 전"
              : notices.map(notice => (
                  <div key={notice.seq}>
                    {notice.seq}회 · {formatFullDateTime(notice.notifiedAt)}
                    {notice.channel && <Dim> · {notice.channel}</Dim>}
                  </div>
                ))}
          </InfoRow>
          <InfoRow label="보관 기한">
            <span className={cn(isExpired && "text-sz-warning-text")}>
              {storage?.storageDueAt
                ? `${formatFullDateTime(storage.storageDueAt)}${isExpired ? " · 기한 지남" : "까지"}`
                : "고지 2회 후 확정"}
            </span>
          </InfoRow>
        </>
      )}
    </DetailCard>
  )
}

/**
 * 소비자 이의(D3b · D4) — 반려 보류에서 판정 전이면 HoldCard가 보여 주고, 판정한 뒤와 그 뒤 단계에서는 이 카드가 남는다.
 * 「판정 사유」는 운영팀이 소비자에게 보낸 답변 그대로다.
 */
export function DisputeCard({ detail }: DetailProps) {
  const { dispute, rejectReasonLabel, rejectedAt, sellerEvidenceCount } =
    detail.summary
  if (!dispute) return null
  if (detail.summary.status === "REJECT_HOLD" && !dispute.decision) return null
  if (!dispute.filed && !dispute.accepted) return null
  return (
    <DetailCard title="소비자 이의" rows>
      {dispute.filedAt && (
        <InfoRow label="접수">
          {dispute.accepted
            ? formatMonthDayTime(dispute.filedAt)
            : formatFullDateTime(dispute.filedAt)}
          <Dim> · 1:1 문의</Dim>
        </InfoRow>
      )}
      {dispute.acceptedAt && (
        <InfoRow label="인용">
          {formatMonthDayTime(dispute.acceptedAt)}
          <Dim> · 운영팀</Dim>
        </InfoRow>
      )}
      {dispute.decision === "REJECT_KEPT" && (
        <InfoRow label="결과">
          {dispute.decidedAt && `${formatFullDateTime(dispute.decidedAt)} · `}
          반려 유지
        </InfoRow>
      )}
      {dispute.decisionReason && (
        <InfoRow label="판정 사유">
          <span className="whitespace-pre-line break-keep">
            {dispute.decisionReason}
          </span>
        </InfoRow>
      )}
      {dispute.accepted && rejectReasonLabel && (
        <InfoRow
          label="반려 사유"
          tip={`브랜드 반려 ${formatMonthDayTime(rejectedAt)} · 증빙 ${sellerEvidenceCount}장`}
        >
          {rejectReasonLabel}
        </InfoRow>
      )}
    </DetailCard>
  )
}
