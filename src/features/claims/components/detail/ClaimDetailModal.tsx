import { confirm } from "@/common/components/ConfirmModal/confirm"
import StatusBadge from "@/common/components/StatusBadge/StatusBadge"
import Notice from "@/common/components/Notice/Notice"
import Btn from "@/features/contracts/components/shared/Btn"
import {
  ERR_CLASS,
  FLINK_CLASS,
  INPUT_CLASS,
  SELECT_CLASS,
  TEXTAREA_CLASS,
} from "@/features/contracts/components/shared/styles"
import { FORM_SELECT_CHEVRON_STYLE } from "@/features/contracts/constants/params"
import {
  CARRIER_OPTIONS,
  OPERATOR_THREAD_PATH,
  REJECT_CONSUMER_MESSAGE_MAX,
  REJECT_LEGAL_BASIS_BY_REASON,
  REJECT_REASON_OPTIONS,
  SELLER_BORNE_INTAKE_LABEL,
  SELLER_BORNE_REASONS,
} from "@/features/claims/constants/params"
import {
  FRow,
  Hint,
  HistoryRows,
  MBox,
  WideModal,
} from "@/features/claims/components/detail/DetailParts"
import { EvidenceField } from "@/features/claims/components/detail/EvidenceField"
import {
  AmountRow,
  CollectFreightNotice,
  MWARN_CLASS,
} from "@/features/claims/components/detail/FreightParts"
import OverturnForm from "@/features/claims/components/detail/OverturnForm"
import {
  useClaimMutations,
  useGetClaimDetail,
  useGetClaimFreightPreview,
} from "@/features/claims/hooks/useClaimQueries"
import { useEvidenceUpload } from "@/features/claims/hooks/useEvidenceUpload"
import type {
  ClaimDetailResponse,
  ClaimFreightRow,
  ClaimRefund,
  ClaimRejectReason,
  ClaimStatus,
  DeliveryCarrier,
} from "@/features/claims/types"
import {
  digitsOnly,
  formatFullDateTime,
  formatWon,
} from "@/features/claims/utils/format"
import {
  canChangeFaultOnPass,
  canOverturnOf,
  isSellerBorne,
} from "@/features/claims/utils/inspection"
import { claimStageVariant } from "@/features/claims/utils/format"
import { cn } from "@/lib/utils"
import { isAxiosError } from "axios"
import { Loader2 } from "lucide-react"
import { useEffect, useState } from "react"
import type { ReactNode } from "react"
import toast from "@/common/lib/toast"
import { useNavigate } from "react-router-dom"

const HISTORY_TONE: Record<string, string> = {
  ARRIVED: "success",
  RECEIVED: "success",
  INSPECTION_PASSED: "success",
  RESHIP_DELIVERED: "success",
  REFUND_EXECUTED: "success",
  INSPECTION_REJECTED: "warning",
  COLLECTION_INVOICE_REGISTERED: "info",
  COLLECTION_INVOICE_UPDATED: "info",
  RESHIP_INVOICE_REGISTERED: "info",
  RESHIP_INVOICE_UPDATED: "info",
  RESHIP_FEE_PAID: "info",
  RESHIP_FEE_SETTLED: "info",
  STORAGE_NOTICE_SENT: "warning",
  DISPOSED: "danger",
  AUTO_RECEIVED: "success",
  REASON_OVERTURNED: "warning",
  FAULT_ACCEPTED_ON_PASS: "info",
  OVERTURN_FEE_PAID: "info",
}

function FieldLabel(props: {
  children: ReactNode
  required?: boolean
  extra?: ReactNode
  first?: boolean
}) {
  return (
    <label
      className={cn(
        "mb-1 block text-[12px] font-medium text-sz-n-600",
        props.first ? "mt-0" : "mt-4"
      )}
    >
      {props.children}
      {props.required && <span className="ml-0.5 text-sz-danger-text">*</span>}
      {props.extra}
    </label>
  )
}

function errorMessage(error: unknown, fallback: string) {
  if (isAxiosError(error)) {
    return (error.response?.data?.message as string | undefined) ?? fallback
  }
  return fallback
}

/**
 * 반품·교환 상세 모달(B1 · B1r · B1o · B1s · B2 · B2b · B2c · D1 ~ D4) — 왼쪽 카드 + 오른쪽 고정 패널(A안).
 *
 * 브랜드는 검수 판정까지만 하고 돈은 만지지 않는다 — 금액 입력·환불 실행 요소가 없다.
 * 통과 확인 창(M1)은 없앴다 — [검수 통과]를 누르면 같은 자리 버튼이 [N원 환불 확정] · [취소]로 바뀐다(M-6).
 * 반려 · 사유 번복 폼은 왼쪽 맨 위 카드로 펼친다(모달 위 모달 금지).
 */
export default function ClaimDetailModal(props: {
  claimId: number
  onClose: () => void
  onPrev?: () => void
  onNext?: () => void
  /** 같은 박스의 다른 신청으로 옮긴다(B2c) */
  onOpenClaim?: (claimId: number) => void
}) {
  const { claimId, onClose, onPrev, onNext, onOpenClaim } = props
  const { data: detail, isLoading, isError } = useGetClaimDetail(claimId)

  const summary = detail?.summary
  const badge = summary ? headerBadge(detail) : null

  return (
    <WideModal
      onClose={onClose}
      onPrev={onPrev}
      onNext={onNext}
      title={
        <>
          <span className="tabular-nums">{summary?.claimNumber ?? "—"}</span>
          {badge}
        </>
      }
    >
      {isLoading && (
        <div className="flex justify-center py-24">
          <Loader2 className="size-5 animate-spin text-sz-n-400" />
        </div>
      )}
      {isError && (
        <div className="py-24 text-center text-[12px] text-sz-n-500">
          신청을 찾을 수 없어요. 목록을 새로고침해 주세요.
        </div>
      )}
      {detail && (
        <DetailBody
          key={detail.summary.claimId}
          detail={detail}
          onOpenClaim={onOpenClaim}
        />
      )}
    </WideModal>
  )
}

function headerBadge(detail: ClaimDetailResponse) {
  const { summary } = detail
  const label = summary.outcome?.label ?? summary.statusLabel
  return <StatusBadge variant={claimStageVariant(summary)}>{label}</StatusBadge>
}

/**
 * 「사유」 행 보조줄 — 운영자 개설(B1 「운영자 개설 · 구매확정 후 하자 · 증빙 2장」) · 교환 재발송 배송비 청구(B2).
 * 기-18: 교환은 「교환비」가 아니라 재발송 배송비이고, 불량 · 오배송은 착불 회수(운임 브랜드 부담)다.
 */
function reasonSub(
  detail: ClaimDetailResponse,
  reshipFeeCharged: boolean | null
) {
  const { summary } = detail
  const parts: Array<string> = []
  if (summary.openedByOperator) {
    parts.push("운영팀 개설")
    if (summary.openReason) parts.push(summary.openReason)
  }
  if (summary.type === "EXCHANGE" && reshipFeeCharged !== null) {
    const intake = SELLER_BORNE_INTAKE_LABEL[summary.reasonCode]
    parts.push(
      reshipFeeCharged
        ? "고객 귀책 교환 · 재발송 배송비 신청 시 결제"
        : intake
          ? `재발송 배송비 미청구 · ${intake} 접수라 착불 회수(운임 브랜드 부담)`
          : "재발송 배송비 미청구"
    )
  } else if (summary.consumerAttachmentCount > 0) {
    parts.push(`증빙 ${summary.consumerAttachmentCount}장`)
  }
  return parts.length > 0 ? parts.join(" · ") : undefined
}

/**
 * 환불 배송비 차감 항목(서버 Refund · 61 계획 15-3) — 반품 배송비(고정 금액 + 권역 추가비) · 최초 배송비.
 * 고정 금액 도입 전 주문은 returnFee가 0이라 최초 배송비만 나온다. 둘의 합 = requestDeduction(요청당 한 번).
 */
function deductionParts(refund: ClaimRefund) {
  const parts: Array<string> = []
  if (refund.returnFee > 0) {
    parts.push(`반품 배송비 ${formatWon(refund.returnFee)}`)
  }
  if (refund.initialDeliveryFee > 0) {
    parts.push(`최초 배송비 ${formatWon(refund.initialDeliveryFee)}`)
  }
  return parts
}

/** 「환불 예정액」 보조줄의 가감 — 차감(−)과 전부 반품 때 함께 돌려주는 최초 결제 배송비(+) */
function refundAdjustments(refund: ClaimRefund) {
  const parts: Array<string> = []
  if (refund.returnFee > 0) {
    parts.push(`반품 배송비 차감 −${formatWon(refund.returnFee)}`)
  }
  if (refund.initialDeliveryFee > 0) {
    parts.push(`최초 배송비 차감 −${formatWon(refund.initialDeliveryFee)}`)
  }
  if (refund.paidDeliveryFeeRefund > 0) {
    parts.push(
      `최초 결제 배송비 환불 +${formatWon(refund.paidDeliveryFeeRefund)}`
    )
  }
  return parts.map(part => ` · ${part}`).join("")
}

/** 판정 전 단계 — 같은 박스에 이 상태의 신청이 남아 있으면 환불은 박스 판정이 끝난 뒤 한 번에(Q-3) */
const UNDECIDED_STATUSES: ReadonlyArray<ClaimStatus> = [
  "REQUESTED",
  "COLLECTING",
  "ARRIVED",
  "RECEIVED",
]

function DetailBody(props: {
  detail: ClaimDetailResponse
  onOpenClaim?: (claimId: number) => void
}) {
  const { detail, onOpenClaim } = props
  const { summary, actions } = detail
  const navigate = useNavigate()
  const mutations = useClaimMutations()
  /** 판정 폼 — 왼쪽 맨 위 카드로 하나만 펼친다(B1r 반려 · B1o · B2b 사유 번복) */
  const [openForm, setOpenForm] = useState<"REJECT" | "OVERTURN" | null>(null)
  /** [검수 통과]를 누른 뒤 같은 자리 버튼이 [N원 환불 확정] · [취소]로 바뀐 상태(M1 확인 창 삭제 · M-6) */
  const [passArmed, setPassArmed] = useState(false)
  /** 「배송비는 브랜드가 부담」 — 소비자 귀책 반품만(API faultToSeller · 기본 꺼짐) */
  const [passFaultToSeller, setPassFaultToSeller] = useState(false)

  const isExchange = summary.type === "EXCHANGE"
  const isInspecting = actions.canPass || actions.canReject
  const detailRequired = SELLER_BORNE_REASONS.includes(summary.reasonCode)
  const sellerBorne = isSellerBorne(detail)
  const canOverturn = canOverturnOf(detail)
  const faultChangeable = actions.canPass && canChangeFaultOnPass(detail)
  const reshipFeeCharged = detail.reshipFeeCharged ?? detail.exchangeFeeCharged
  const timer = detail.purchaseConfirm
  const sameBox = detail.sameBoxClaims ?? []
  const boxUndecided = sameBox.some(item =>
    UNDECIDED_STATUSES.includes(item.status)
  )
  const { data: passPreview } = useGetClaimFreightPreview(
    detail,
    faultChangeable && passFaultToSeller
  )
  // 브랜드 귀책으로 바꾸면 차감했던 배송비(반품 배송비 + 최초 배송비 = requestDeduction)와
  // 소비자가 낸 선불 운임(고정 금액 도입 전 주문만 · prepaidFreight)을 환불에 더한다(서버 FreightPreview)
  const deduction = detail.refund?.requestDeduction ?? 0
  const passRefund = detail.refund
    ? detail.refund.requestExpectedAmount +
      (faultChangeable && passFaultToSeller && passPreview
        ? deduction + passPreview.prepaidFreight
        : 0)
    : null
  const faultRestoreParts =
    detail.refund && passPreview
      ? [
          ...deductionParts(detail.refund),
          ...(passPreview.prepaidFreight > 0
            ? [`선불 운임 ${formatWon(passPreview.prepaidFreight)}`]
            : []),
        ]
      : []

  const handleReceive = async () => {
    try {
      const result = await mutations.receive.mutateAsync([summary.claimId])
      if (result.skipped.length > 0) {
        toast.error(result.skipped[0].message)
        return
      }
      toast.success("입고 확인했어요. 검수 기한 안에 검수를 마쳐 주세요.")
    } catch {
      // 토스트는 apiInstance가 띄운다
    }
  }

  const handlePass = async () => {
    try {
      await mutations.pass.mutateAsync({
        current: detail,
        faultToSeller: faultChangeable && passFaultToSeller,
      })
      setPassArmed(false)
      toast.success(
        isExchange
          ? "검수를 통과했어요. 교환 옵션의 재발송 송장을 등록해 주세요."
          : boxUndecided
            ? "검수를 통과했어요. 같은 박스 판정이 끝나면 환불돼요."
            : "검수를 통과했어요. 환불은 PG가 자동으로 처리해요."
      )
    } catch {
      setPassArmed(false)
    }
  }

  const passConfirmLabel = isExchange
    ? "통과 확정 · 재발송 처리"
    : boxUndecided || passRefund === null
      ? "통과 확정"
      : `${formatWon(passRefund)} 환불 확정`

  return (
    <div className="grid grid-cols-[1fr_300px] items-start gap-4 px-5 pb-5 pt-4">
      <div className="flex min-w-0 flex-col gap-3">
        {openForm === "REJECT" && actions.canReject && (
          <div className="rounded-[8px] border border-sz-accent-100 bg-white p-4">
            <RejectForm detail={detail} onCancel={() => setOpenForm(null)} />
          </div>
        )}
        {openForm === "OVERTURN" && canOverturn && (
          <div className="rounded-[8px] border border-sz-accent-100 bg-white p-4">
            <OverturnForm detail={detail} onCancel={() => setOpenForm(null)} />
          </div>
        )}

        <MBox title="신청 정보">
          <FRow label="접수번호">
            <span className="tabular-nums">{summary.claimNumber}</span>
          </FRow>
          <FRow label="유형">{summary.typeLabel}</FRow>
          <FRow label="소비자">
            {summary.consumerName}
            {detail.consumerPhone && (
              <span className="text-sz-n-500"> · {detail.consumerPhone}</span>
            )}
          </FRow>
          <FRow label="주문번호">
            <span className="tabular-nums">{detail.orderNumber}</span>
          </FRow>
          <FRow label="상품 · 옵션">
            {summary.productName}
            {summary.optionName && (
              <span className="text-sz-n-500"> / {summary.optionName}</span>
            )}
          </FRow>
          {isExchange && (
            <FRow
              label="교환 옵션"
              sub="같은 상품의 다른 옵션 맞교환 · 차액 없음"
            >
              {summary.productName} {summary.optionName ?? ""} →{" "}
              <b className="font-semibold">
                {summary.exchangeOptionName ?? "—"}
              </b>
            </FRow>
          )}
          <FRow label="수량">
            <span className="tabular-nums">{summary.quantity}개</span>
          </FRow>
          <FRow label="사유" sub={reasonSub(detail, reshipFeeCharged)}>
            {summary.reasonLabel}
          </FRow>
          {(detail.reasonDetail || detailRequired) && (
            <FRow
              label="상세 내용"
              sub={
                detailRequired
                  ? "소비자 작성 · 이 사유는 상세 내용이 필수예요"
                  : "소비자 작성"
              }
            >
              <span className="leading-[1.6]">
                {detail.reasonDetail ?? "—"}
              </span>
            </FRow>
          )}
          <FRow label="신청일시">
            <span className="tabular-nums">
              {formatFullDateTime(summary.requestedAt)}
            </span>
          </FRow>
          <FRow
            label="회수 송장"
            sub={
              summary.collection?.trackingNumber
                ? "소비자 입력 · 받았던 택배사로 착불 발송"
                : undefined
            }
          >
            {summary.collection?.trackingNumber ? (
              <span className="tabular-nums">
                {summary.collection.carrierLabel}{" "}
                {summary.collection.trackingNumber}
              </span>
            ) : (
              <span className="text-sz-n-500">
                소비자가 아직 회수 송장을 입력하지 않았어요
              </span>
            )}
          </FRow>
          <FRow
            label="입고 확인"
            sub={
              summary.inspectDueAt && isInspecting ? (
                <>
                  검수 기한{" "}
                  <b className="font-semibold">
                    {formatFullDateTime(summary.inspectDueAt)}
                  </b>
                  까지
                </>
              ) : detail.inspection?.autoReceived ? (
                "자동 입고"
              ) : undefined
            }
          >
            <span className="tabular-nums">
              {summary.receivedAt
                ? formatFullDateTime(summary.receivedAt)
                : "—"}
            </span>
          </FRow>
          {detail.refund && (
            <FRow
              label="환불 예정액"
              sub={
                <>
                  이 항목 상품 금액 {formatWon(detail.refund.itemAmount)}
                  {refundAdjustments(detail.refund)} ·{" "}
                  {detail.refund.basisLabel}
                  {sellerBorne && " · 착불 회수(운임 브랜드 부담)"} · 검수를
                  통과하면 <b className="font-semibold">PG가 자동 환불</b>해요
                </>
              }
            >
              <span className="text-[16px] font-semibold tabular-nums">
                {formatWon(detail.refund.requestExpectedAmount)}
              </span>
            </FRow>
          )}
          {faultChangeable && (
            <FRow
              label="배송비 부담"
              sub={
                passFaultToSeller && passPreview
                  ? faultRestoreParts.length > 0
                    ? `${faultRestoreParts.join(" + ")}이 환불에 더해지고 브랜드가 부담해요 · 원결제를 넘는 몫은 운영팀이 보내고 정산에서 빼요`
                    : "환불에서 뺀 배송비가 없어 환불액은 그대로예요"
                  : "켜면 환불에서 뺀 배송비가 환불에 더해지고 브랜드가 부담해요"
              }
            >
              <label className="inline-flex cursor-pointer items-center gap-1.5">
                <input
                  type="checkbox"
                  checked={passFaultToSeller}
                  onChange={event => {
                    setPassFaultToSeller(event.target.checked)
                    setPassArmed(false)
                  }}
                />
                배송비는 브랜드가 부담
                {sameBox.length > 0 && (
                  <span className="text-[11px] text-sz-n-500">
                    · 같은 박스 전체에 적용
                  </span>
                )}
              </label>
            </FRow>
          )}
        </MBox>

        {sameBox.length > 0 && (
          <SameBoxCard detail={detail} onOpenClaim={onOpenClaim} />
        )}

        {detail.consumerAttachments.length > 0 && (
          <MBox
            title="소비자 첨부"
            note={`${detail.consumerAttachments.length}장 · 신청 시 제출`}
          >
            <Thumbs urls={detail.consumerAttachments} />
          </MBox>
        )}

        {detail.sellerEvidences.length > 0 && (
          <MBox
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
          </MBox>
        )}
      </div>

      <div className="sticky top-0 flex min-w-0 flex-col gap-3">
        {actions.canConfirmReceipt && (
          <MBox title="입고 확인" tight>
            <Btn
              variant="primary"
              className="w-full"
              isLoading={mutations.receive.isPending}
              onClick={handleReceive}
            >
              입고 확인
            </Btn>
            <Hint>
              상품이 도착했다면 입고 확인을 눌러 주세요 · 되돌릴 수 없어요 ·{" "}
              <b>검수 기한은 반품을 돌려받은 날부터</b> 세고, 기한 안에 판정이
              없으면 반품은 자동 승인돼요
            </Hint>
          </MBox>
        )}

        {isInspecting && (
          <MBox title="검수 판정" tight>
            <FRow
              label="구매확정 타이머"
              sub="반품·교환 요청 시점부터 정지 · 철회되면 남은 일수부터 다시 흘러요"
            >
              <span className="text-sz-warning-text">
                {timer?.paused && timer.remainingDays !== null
                  ? `정지 · 남은 ${timer.remainingDays}일`
                  : "정지"}
              </span>
            </FRow>
            {openForm !== null ? (
              <Hint>
                {openForm === "REJECT"
                  ? "왼쪽에서 반려 사유를 입력해 주세요 · 제출하면 바로 확정돼요"
                  : "왼쪽에서 사유 번복 근거를 입력해 주세요"}
              </Hint>
            ) : passArmed ? (
              <div className="mt-4 flex flex-col gap-1.5">
                <Btn
                  variant="primary"
                  className="w-full"
                  isLoading={mutations.pass.isPending}
                  onClick={handlePass}
                >
                  {passConfirmLabel}
                </Btn>
                <Btn
                  variant="secondary"
                  className="w-full"
                  onClick={() => setPassArmed(false)}
                >
                  취소
                </Btn>
                <Hint>
                  확정하면 되돌릴 수 없어요
                  {boxUndecided && " · 같은 박스 판정이 끝나면 환불돼요"}
                </Hint>
              </div>
            ) : (
              <>
                <div className="mt-4 flex flex-col gap-1.5">
                  {actions.canPass && (
                    <Btn
                      variant="primary"
                      className="w-full"
                      onClick={() => setPassArmed(true)}
                    >
                      {isExchange ? "검수 통과 · 재발송 처리" : "검수 통과"}
                    </Btn>
                  )}
                  {canOverturn && (
                    <Btn
                      variant="secondary"
                      className="w-full"
                      onClick={() => setOpenForm("OVERTURN")}
                    >
                      사유 번복
                    </Btn>
                  )}
                  {actions.canReject && (
                    <Btn
                      variant="secondary"
                      className="w-full"
                      onClick={() => setOpenForm("REJECT")}
                    >
                      검수 반려
                    </Btn>
                  )}
                </div>
                <Hint>
                  {isExchange
                    ? "통과하면 교환 옵션 상품을 보내고 새 송장을 등록해 주세요 · 반려하면 교환이 취소되고 소비자가 배송비를 낸 뒤 회수한 원래 상품을 다시 보내요"
                    : "통과를 누르면 환불 금액으로 한 번 더 확인해요 · 환불은 PG가 자동으로 처리하고 브랜드는 금액을 입력하지 않아요"}
                  {canOverturn &&
                    " · 사유 번복은 불량 신청이었지만 검수 결과 단순 변심일 때예요"}
                </Hint>
                <Hint className="mt-2">
                  판단이 어려우면{" "}
                  <span
                    role="link"
                    tabIndex={0}
                    className={FLINK_CLASS}
                    onClick={() => navigate(OPERATOR_THREAD_PATH)}
                  >
                    운영팀 대화방
                  </span>
                  에서 물어봐 주세요
                </Hint>
              </>
            )}
          </MBox>
        )}

        {(actions.canRegisterReshipment || actions.canUpdateReshipment) && (
          <ReshipBox detail={detail} />
        )}

        {summary.status === "REJECT_HOLD" && <StorageBox detail={detail} />}

        {summary.stage === "DONE" && <ResultBox detail={detail} />}

        <MBox title="처리 이력" tight>
          <HistoryRows
            items={detail.history.map((item, index) => ({
              key: `${item.eventType}-${index}`,
              text: (
                <>
                  {item.eventLabel}
                  {item.detail && ` · ${item.detail}`}
                </>
              ),
              meta: `${formatFullDateTime(item.occurredAt)} · ${
                item.actorLabel === "운영자" ? "운영팀" : item.actorLabel
              }`,
              tone: HISTORY_TONE[item.eventType],
            }))}
          />
        </MBox>
      </div>
    </div>
  )
}

/**
 * 회수 박스(요청서 O-2 · 11 B2c) — 한 박스로 회수된 다른 신청. 검수는 건마다 따로이고
 * 귀책 · 착불 운임은 박스 하나로 같이 바뀐다. 다른 건은 누르면 그 상세로 옮긴다.
 */
function SameBoxCard(props: {
  detail: ClaimDetailResponse
  onOpenClaim?: (claimId: number) => void
}) {
  const { detail, onOpenClaim } = props
  const { summary } = detail
  const others = detail.sameBoxClaims ?? []
  const collection = summary.collection
  return (
    <MBox
      title="회수 박스"
      note={`신청 ${others.length + 1}건 · 한 박스로 회수`}
    >
      {collection && (
        <div className="mb-2 text-[12px] tabular-nums text-sz-n-600">
          {collection.carrierLabel ?? ""} {collection.trackingNumber ?? ""}
          {summary.receivedAt &&
            ` · 입고 ${formatFullDateTime(summary.receivedAt)}`}
          {summary.inspectDueAt &&
            ` · 검수 기한 ${formatFullDateTime(summary.inspectDueAt)}`}
        </div>
      )}
      <div className="overflow-hidden rounded-[6px] border border-sz-n-200 text-[12px]">
        <div className="flex items-center justify-between gap-3 bg-sz-n-50 px-3 py-2">
          <span>
            {summary.productLabel}{" "}
            <span className="tabular-nums text-sz-n-500">
              {summary.claimNumber}
            </span>
          </span>
          <span className="text-[11px] text-sz-n-500">지금 보는 건</span>
        </div>
        {others.map(item => {
          const label = `${item.productName}${
            item.optionName ? ` / ${item.optionName}` : ""
          } · ${item.quantity}개`
          const canOpen = !!onOpenClaim
          return (
            <div
              key={item.claimNumber}
              className="flex items-center justify-between gap-3 border-t border-sz-n-100 px-3 py-2"
            >
              <span>
                {label}{" "}
                <span className="tabular-nums text-sz-n-500">
                  {item.claimNumber}
                </span>
              </span>
              {canOpen ? (
                <button
                  type="button"
                  className={FLINK_CLASS}
                  onClick={() => onOpenClaim?.(item.claimId)}
                >
                  {item.statusLabel} ›
                </button>
              ) : (
                <span className="text-[11px] text-sz-n-500">
                  {item.statusLabel}
                </span>
              )}
            </div>
          )
        })}
      </div>
      <Hint>
        검수는 건마다 따로 해요 · 귀책과 착불 운임은 박스 하나로 같이 바뀌어요 ·
        둘 다 재발송 대기면 한 송장으로 묶어 보낼 수 있어요
      </Hint>
    </MBox>
  )
}

function Thumbs(props: { urls: Array<string> }) {
  return (
    <div className="flex flex-wrap gap-2">
      {props.urls.map((url, index) => (
        <a
          key={url}
          href={url}
          target="_blank"
          rel="noreferrer"
          className="block size-[104px] overflow-hidden rounded-[6px] border border-sz-n-200 bg-sz-n-100"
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

/**
 * 시안 B1r — 검수 반려(요청서 M · 12.11 대표 확정). 왼쪽 맨 위 카드로 펼친다.
 * 입력 = 반려 사유(법적 근거는 사유별 자동) · 반려 범위(수량 2개 이상일 때만) · 소비자에게 보낼 메시지 ·
 * 내부 메모 · 「배송비는 브랜드가 부담」 체크(API faultChangedToSeller · 기본 꺼짐) · 증빙 사진(최대 5장).
 * 미입력은 에러 문구 없이 버튼만 비활성이다(전역 규칙). 제출 = 즉시 확정.
 * 기-93: 착불(브랜드 귀책)로 신청한 건을 소비자 귀책으로 반려하면 브랜드가 낸 착불 운임을 소비자에게 청구한다.
 */
function RejectForm(props: {
  detail: ClaimDetailResponse
  onCancel: () => void
}) {
  const { detail, onCancel } = props
  const claimId = detail.summary.claimId
  const claimedQuantity = detail.summary.quantity
  const isExchange = detail.summary.type === "EXCHANGE"
  const sameBox = detail.sameBoxClaims ?? []
  const mutations = useClaimMutations()
  const upload = useEvidenceUpload()
  const [reasonCode, setReasonCode] = useState<ClaimRejectReason | "">("")
  const [detailText, setDetailText] = useState("")
  const [partial, setPartial] = useState(false)
  const [rejectedQuantity, setRejectedQuantity] = useState("")
  const [faultChangedToSeller, setFaultChangedToSeller] = useState(false)
  const [consumerMessage, setConsumerMessage] = useState("")
  const legalBasis = reasonCode
    ? (REJECT_LEGAL_BASIS_BY_REASON[reasonCode] ?? null)
    : null
  const chargesCollectFreight = isSellerBorne(detail) && !faultChangedToSeller
  const { data: preview } = useGetClaimFreightPreview(
    detail,
    isSellerBorne(detail)
  )

  const partialQuantity = Number(rejectedQuantity)
  // 일부 반려는 1 이상 · 신청 수량 미만 — 신청 수량과 같으면 전체 반려와 같다
  const quantityValid =
    !partial ||
    (Number.isInteger(partialQuantity) &&
      partialQuantity >= 1 &&
      partialQuantity < claimedQuantity)
  const canSubmit =
    !!reasonCode &&
    detailText.trim() !== "" &&
    consumerMessage.trim() !== "" &&
    quantityValid &&
    upload.uploadedUrls.length > 0 &&
    !upload.uploading &&
    !mutations.reject.isPending

  const handleSubmit = async () => {
    if (!reasonCode) return
    try {
      await mutations.reject.mutateAsync({
        claimId,
        body: {
          reasonCode,
          detail: detailText.trim(),
          // 법적 근거는 보내지 않는다 — 서버가 사유로 정한다(constants REJECT_LEGAL_BASIS_BY_REASON)
          rejectedQuantity: partial ? partialQuantity : undefined,
          faultChangedToSeller,
          consumerMessage: consumerMessage.trim(),
          evidenceImageUrls: upload.uploadedUrls,
        },
      })
      toast.success("검수를 반려했어요. 소비자에게 사유와 증빙이 전달돼요.")
      onCancel()
    } catch {
      // 토스트는 apiInstance가 띄운다
    }
  }

  return (
    <div>
      <div className="mb-3 flex items-center justify-between text-[13px] font-semibold text-sz-n-900">
        <span>
          검수 반려{" "}
          <span className="text-[11px] font-normal text-sz-n-500">
            제출하면 바로 확정돼요
          </span>
        </span>
        <button
          type="button"
          onClick={onCancel}
          className="cursor-pointer text-[11px] font-normal text-sz-n-500 hover:text-sz-n-700"
        >
          접기
        </button>
      </div>

      <FieldLabel required first>
        반려 사유
      </FieldLabel>
      <select
        value={reasonCode}
        onChange={event =>
          setReasonCode(event.target.value as ClaimRejectReason | "")
        }
        style={FORM_SELECT_CHEVRON_STYLE}
        className={cn(SELECT_CLASS, "w-full")}
      >
        <option value="">반려 사유를 선택해 주세요</option>
        {REJECT_REASON_OPTIONS.map(option => (
          <option key={option.value} value={option.value}>
            {option.label}
          </option>
        ))}
      </select>

      {/* 시안 B1r `.rf-basis` — 법적 근거는 사유가 정한다(서버 ClaimRejectReason.legalBasis · 입력 칸 없음) */}
      {reasonCode && (
        <div className="mt-[5px] text-[11px] text-sz-n-600">
          {legalBasis ? `근거 · ${legalBasis.label}` : "법적 근거 없음"}
          <span className="ml-1 inline-block rounded-[8px] bg-sz-n-100 px-[5px] text-[10px] text-sz-n-500">
            자동
          </span>
        </div>
      )}

      {/* 신청 수량이 1개면 반려 범위 칸을 숨긴다(전체 반려만 · M-7) */}
      {claimedQuantity > 1 && (
        <>
          <FieldLabel required>반려 범위</FieldLabel>
          <div className="flex flex-wrap items-center gap-3.5 text-[12px] text-sz-n-700">
            <label className="flex cursor-pointer items-center gap-[5px]">
              <input
                type="radio"
                name="reject-scope"
                checked={!partial}
                onChange={() => setPartial(false)}
              />
              전체 반려 · {claimedQuantity}개
            </label>
            <label className="flex cursor-pointer items-center gap-[5px]">
              <input
                type="radio"
                name="reject-scope"
                checked={partial}
                onChange={() => setPartial(true)}
              />
              일부 반려
            </label>
            {partial && (
              <span className="flex items-center gap-1.5">
                <input
                  type="text"
                  inputMode="numeric"
                  aria-label="반려 수량"
                  value={rejectedQuantity}
                  onChange={event =>
                    setRejectedQuantity(
                      event.target.value.replace(/[^0-9]/g, "")
                    )
                  }
                  className={cn(INPUT_CLASS, "h-8 w-16 text-right")}
                />
                <span className="text-sz-n-500">/ {claimedQuantity}개</span>
              </span>
            )}
          </div>
          {partial && rejectedQuantity !== "" && !quantityValid && (
            <p className={ERR_CLASS}>
              반려 수량은 1개 이상, 신청 수량({claimedQuantity}개)보다 적어야
              해요.
            </p>
          )}
          {partial && (
            <Hint>
              반려하지 않은 수량은 바로 검수 통과돼요
              {!isExchange && " · PG 자동 환불"} · 반려 수량은 새 접수번호로
              분리돼 반송돼요
            </Hint>
          )}
        </>
      )}

      <FieldLabel required>소비자에게 보낼 메시지</FieldLabel>
      <textarea
        value={consumerMessage}
        maxLength={REJECT_CONSUMER_MESSAGE_MAX}
        onChange={event => setConsumerMessage(event.target.value)}
        className={cn(TEXTAREA_CLASS, "min-h-16")}
        placeholder="소비자 화면에 그대로 보여요"
      />

      <FieldLabel
        required
        extra={
          <span className="ml-1.5 font-normal text-sz-n-500">
            소비자에게 안 보여요 · 브랜드 · 운영팀 기록용
          </span>
        }
      >
        내부 메모
      </FieldLabel>
      <textarea
        value={detailText}
        onChange={event => setDetailText(event.target.value)}
        className={cn(TEXTAREA_CLASS, "min-h-16")}
      />

      <label className="mt-4 flex cursor-pointer items-start gap-1.5 text-[12px] text-sz-n-700">
        <input
          type="checkbox"
          className="mt-0.5"
          checked={faultChangedToSeller}
          onChange={event => setFaultChangedToSeller(event.target.checked)}
        />
        <span>
          <b className="font-semibold text-sz-n-900">배송비는 브랜드가 부담</b>
          {sameBox.length > 0 && (
            <span className="text-sz-n-500"> · 같은 박스 전체에 적용</span>
          )}
          <span className="block text-[11px] text-sz-n-500">
            반려는 그대로 · 반품 운임과 반려 재발송비를 브랜드가 내요
          </span>
        </span>
      </label>

      <FieldLabel required>증빙 사진</FieldLabel>
      <EvidenceField title="개봉 · 사용 흔적이 보이는 사진" upload={upload} />

      {chargesCollectFreight && (
        <>
          <CollectFreightNotice />
          {preview && (
            <div className="mt-1">
              <AmountRow
                label="착불 운임(회수)"
                sub="브랜드가 낸 금액(정액 · 권역 추가비 포함) · 소비자 청구"
              >
                {formatWon(preview.collectFreight)}
              </AmountRow>
              {!isExchange && (
                <AmountRow
                  label="환불액에서 차감"
                  sub="일부 반려면 환불분에서 · 전체 반려면 재발송 때 청구"
                >
                  <b className="font-semibold">
                    −{formatWon(preview.collectFreight)}
                  </b>
                </AmountRow>
              )}
            </div>
          )}
        </>
      )}

      <div className={cn(MWARN_CLASS, "mt-3")}>
        제출과 동시에 반려가 확정되고 <b>사유 · 증빙이 소비자에게 전달</b>돼요 ·
        소비자가 재발송비를 결제하면 상품을 다시 보내야 해요
      </div>
      <div className="mt-3 flex gap-2">
        <Btn variant="secondary" className="flex-1" onClick={onCancel}>
          취소
        </Btn>
        <Btn
          variant="dangerSolid"
          className="flex-1"
          disabled={!canSubmit}
          isLoading={mutations.reject.isPending}
          onClick={handleSubmit}
        >
          반려 제출
        </Btn>
      </div>
    </div>
  )
}

/** 재발송 송장 등록·수정 — 우 레일 인라인 */
function ReshipBox(props: { detail: ClaimDetailResponse }) {
  const { detail } = props
  const { summary, actions } = detail
  const mutations = useClaimMutations()
  const isUpdate = actions.canUpdateReshipment && !actions.canRegisterReshipment
  const [carrier, setCarrier] = useState<DeliveryCarrier | "">(
    summary.reshipCarrier ?? ""
  )
  const [tracking, setTracking] = useState(summary.reshipTrackingNumber ?? "")
  const [error, setError] = useState<string | null>(null)
  const [editing, setEditing] = useState(!isUpdate)

  useEffect(() => {
    setCarrier(summary.reshipCarrier ?? "")
    setTracking(summary.reshipTrackingNumber ?? "")
  }, [summary.reshipCarrier, summary.reshipTrackingNumber])

  const filled = !!carrier && tracking !== ""
  const pending =
    mutations.registerReshipments.isPending ||
    mutations.updateReshipment.isPending

  const handleSubmit = async () => {
    if (!carrier) return
    setError(null)
    try {
      if (isUpdate) {
        await mutations.updateReshipment.mutateAsync({
          claimId: summary.claimId,
          carrier,
          trackingNumber: tracking,
        })
        toast.success("재발송 송장을 수정했어요.")
        setEditing(false)
        return
      }
      const result = await mutations.registerReshipments.mutateAsync([
        { claimId: summary.claimId, carrier, trackingNumber: tracking },
      ])
      if (result.skipped.length > 0) {
        setError(result.skipped[0].message)
        return
      }
      toast.success("재발송 송장을 등록했어요.")
    } catch (caught) {
      setError(errorMessage(caught, "송장을 등록하지 못했어요."))
    }
  }

  const isRejectReturn = summary.reshipReason === "REJECT_RETURN"

  return (
    <MBox title={isUpdate ? "재발송 중" : "재발송"} tight>
      <FRow label="보낼 상품">{summary.shipLabel ?? summary.productLabel}</FRow>
      <FRow label="재발송 사유">{summary.reshipReasonLabel ?? "—"}</FRow>
      {isRejectReturn && (
        <Notice tone="neutral" className="my-2">
          반려 반송은 교환 옵션이 아니라 <b>회수한 원래 상품</b>을 그대로 보내야
          해요.
        </Notice>
      )}
      {editing ? (
        <div className="mt-3 rounded-[6px] border border-sz-accent-100 bg-sz-accent-50 p-3">
          <div className="mb-2 text-[12px] font-semibold text-sz-accent-600">
            {isUpdate ? "송장 수정" : "재발송 송장 등록"}
          </div>
          <label className="mb-[3px] block text-[11px] text-sz-n-600">
            택배사
          </label>
          <select
            value={carrier}
            onChange={event =>
              setCarrier(event.target.value as DeliveryCarrier | "")
            }
            style={FORM_SELECT_CHEVRON_STYLE}
            className="h-8 w-full cursor-pointer appearance-none rounded-[6px] border border-sz-n-300 bg-white pl-2.5 pr-8 text-[13px] text-sz-n-900 outline-none focus:border-sz-accent-500"
          >
            <option value="">택배사를 선택해 주세요</option>
            {CARRIER_OPTIONS.map(option => (
              <option key={option.value} value={option.value}>
                {option.label}
              </option>
            ))}
          </select>
          <label className="mb-[3px] mt-2 block text-[11px] text-sz-n-600">
            송장번호
          </label>
          <input
            value={tracking}
            inputMode="numeric"
            placeholder="숫자만 입력"
            onChange={event => setTracking(digitsOnly(event.target.value))}
            className={cn(
              "h-8 w-full rounded-[6px] border border-sz-n-300 bg-white px-[9px] text-[13px] tabular-nums outline-none focus:border-sz-accent-500",
              error && "border-sz-danger-text"
            )}
          />
          {error ? (
            <div className="mt-1 text-[10px] leading-[1.5] text-sz-danger-text">
              {error}
            </div>
          ) : (
            <div className="mt-1 text-[10px] leading-[1.5] text-sz-n-500">
              공백 · 하이픈은 자동으로 지워져요
            </div>
          )}
          <div className="mt-3 flex gap-1.5">
            {isUpdate && (
              <Btn
                variant="ghost"
                className="h-7 flex-1 px-3"
                onClick={() => setEditing(false)}
              >
                취소
              </Btn>
            )}
            <Btn
              variant="primary"
              className="h-7 flex-1 px-3"
              disabled={!filled}
              isLoading={pending}
              onClick={handleSubmit}
            >
              {isUpdate ? "수정" : "등록"}
            </Btn>
          </div>
        </div>
      ) : (
        <>
          <FRow label="재발송 송장">
            <span className="tabular-nums">
              {summary.reshipCarrierLabel} {summary.reshipTrackingNumber}
            </span>
          </FRow>
          <Btn
            variant="secondary"
            className="mt-3 w-full"
            onClick={() => setEditing(true)}
          >
            송장 수정
          </Btn>
        </>
      )}
      <Hint>
        {isUpdate
          ? "재발송 송장은 도착 전까지 수정할 수 있어요 · 수정 내역은 이력에 남아요"
          : "송장을 등록하면 재발송 중으로 바뀌고 도착하면 완료돼요"}
      </Hint>
    </MBox>
  )
}

/**
 * 반려 보류 — 고지 회차 · 보관 기한. 고지는 시스템 발송이라 브랜드 조치가 없다.
 * 보관 기한이 지나면(서버 `actions.canDispose`) 브랜드가 [폐기 완료 기록]으로 건을 종결한다(12-03_1 C-2) —
 * 서버는 기한이 지나도 자동으로 닫지 않고, 기록 전까지는 소비자가 재발송비를 결제할 수 있다.
 */
function StorageBox(props: { detail: ClaimDetailResponse }) {
  const { detail } = props
  const storage = detail.summary.storage
  const mutations = useClaimMutations()
  const reshipFeeDueAt = detail.summary.reshipFee?.dueAt ?? null

  if (detail.inspection?.result === "REASON_OVERTURNED") {
    return <OverturnPaymentBox detail={detail} />
  }

  const canDispose = detail.actions.canDispose === true
  const isExpired = storage?.phase === "EXPIRED"
  // 반려 이의(A6 · N-3 · 서버 dispute) — 운영팀 확인 중에는 고지 · 보관 대신 「이의 접수」를 보여 준다. 브랜드 버튼은 없다.
  // 멈춤은 박스 단위다 — 이 건엔 이의가 없는데(filed=false) 멈췄으면 같은 박스의 다른 건 이의 때문이다
  const dispute = detail.summary.dispute
  const disputeOpen =
    !!dispute && dispute.filed && dispute.deadlinePaused && !dispute.accepted
  const pausedByBox = !!dispute && !dispute.filed && dispute.deadlinePaused
  const rejection = detail.rejection ?? null

  const handleDispose = async () => {
    if (mutations.dispose.isPending) return
    const ok = await confirm({
      type: "warn",
      title: "폐기 완료를 기록할까요?",
      content:
        "보관 기한이 지난 반려 상품을 폐기했다고 기록하고 이 건을 종결해요. 기록하면 소비자는 더 이상 재발송비를 결제할 수 없고, 되돌릴 수 없어요. 실제로 상품을 폐기한 뒤에 기록해 주세요.",
      confirmText: "폐기 완료 기록",
    })
    if (!ok) return
    try {
      await mutations.dispose.mutateAsync(detail.summary.claimId)
      toast.success("폐기 완료를 기록했어요. 이 건은 종결돼요.")
    } catch {
      // 토스트는 apiInstance가 띄운다(409 보관 기한 전 등)
    }
  }

  return (
    <MBox title="반려 보류" tight>
      <FRow label="반려 사유" sub={rejection?.legalBasisLabel ?? undefined}>
        {detail.summary.rejectReasonLabel ?? "—"}
      </FRow>
      <FRow label="반려일시">
        <span className="tabular-nums">
          {formatFullDateTime(detail.summary.rejectedAt)}
        </span>
      </FRow>
      {disputeOpen && (
        <FRow
          label="소비자 이의"
          sub={`${dispute.filedAt ? `${formatFullDateTime(dispute.filedAt)} 접수 · ` : ""}운영팀 확인 중 · 결제 기한 멈춤`}
        >
          <StatusBadge variant="info">이의 접수</StatusBadge>
        </FRow>
      )}
      {pausedByBox && (
        <FRow
          label="기한 멈춤"
          sub="같은 박스의 다른 신청에 소비자 이의가 접수됐어요 · 이의가 끝나면 멈춘 날수만큼 기한이 늘어나요"
        >
          <StatusBadge variant="info">결제 · 보관 기한 멈춤</StatusBadge>
        </FRow>
      )}
      {reshipFeeDueAt && (
        <FRow
          label="결제 기한"
          sub={
            dispute?.deadlinePaused
              ? "소비자 재발송비 · 멈춘 동안은 멈추기 전 기한이에요"
              : "소비자 재발송비"
          }
        >
          <span className="tabular-nums">
            {formatFullDateTime(reshipFeeDueAt)}
          </span>
        </FRow>
      )}
      {!disputeOpen && (
        <>
          <FRow label="미결제 고지">
            {detail.notices.length === 0
              ? "아직 고지 전"
              : detail.notices.map(notice => (
                  <div key={notice.seq} className="tabular-nums">
                    {notice.seq}회 · {formatFullDateTime(notice.notifiedAt)}
                    {notice.channel && (
                      <span className="text-sz-n-500"> · {notice.channel}</span>
                    )}
                  </div>
                ))}
          </FRow>
          <FRow label="보관 기한">
            <span
              className={cn(
                "tabular-nums",
                isExpired && "font-medium text-sz-warning-text"
              )}
            >
              {storage?.storageDueAt
                ? `${formatFullDateTime(storage.storageDueAt)}${isExpired ? " · 기한 경과" : "까지"}`
                : "고지 2회 후 확정"}
            </span>
          </FRow>
        </>
      )}
      {canDispose && (
        <Btn
          variant="secondary"
          className="mt-4 w-full"
          isLoading={mutations.dispose.isPending}
          onClick={handleDispose}
        >
          폐기 완료 기록
        </Btn>
      )}
      <Hint>
        {disputeOpen ? (
          <>
            소비자가 반려에 이의를 냈어요 · 운영팀이 받아들이면 환불로 닫히고,
            받아들이지 않으면 반려가 유지돼요 · 브랜드가 할 일은 없어요
          </>
        ) : (
          <>
            소비자가 <b>재발송비를 결제하면 재발송 탭으로 이동</b>해요 · 결제가
            없으면 SHOWROOMZ가 <b>2회 고지</b>(앱 알림 · 이메일)하고{" "}
            <b>최종 고지일로부터 3개월간</b> 보관해요 ·{" "}
            {canDispose
              ? "보관 기한이 지났어요 · 상품을 폐기했다면 [폐기 완료 기록]으로 종결해 주세요(기록 전까지는 소비자가 결제할 수 있어요)"
              : "보관 기한이 지나면 폐기 완료를 기록해 종결할 수 있어요"}
          </>
        )}
      </Hint>
    </MBox>
  )
}

/**
 * 교환 사유 번복 뒤 결제 대기(B2b → A6 재사용) — 서버는 반려 보류 상태에 사유 번복 청구를 건다.
 * 브랜드 조치는 없다. 결제가 확인되면 재발송 탭으로 넘어간다.
 */
function OverturnPaymentBox(props: { detail: ClaimDetailResponse }) {
  const { detail } = props
  const inspection = detail.inspection
  const fee = inspection?.overturnFee ?? detail.summary.reshipFee?.amount
  const dueAt = detail.summary.reshipFee?.dueAt ?? null
  return (
    <MBox title="사유 번복 · 결제 대기" tight>
      <FRow label="판정" sub={inspection?.explanation ?? undefined}>
        {inspection?.resultLabel ?? "사유 번복"}
      </FRow>
      {fee !== undefined && fee !== null && (
        <FRow label="소비자 결제 합계" sub="재발송 배송비 + 착불 운임">
          <span className="font-semibold tabular-nums">{formatWon(fee)}</span>
        </FRow>
      )}
      {dueAt && (
        <FRow label="결제 기한">
          <span className="tabular-nums">{formatFullDateTime(dueAt)}</span>
        </FRow>
      )}
      <Hint>
        소비자에게 <b>재발송비 + 착불 운임 결제</b>를 요청했어요 · 결제가
        확인되면 <b>재발송</b> 탭으로 넘어가요
      </Hint>
    </MBox>
  )
}

/**
 * 운임 정산 행의 환원 줄 — 차감했던 반품 배송비 · 최초 배송비를 소비자에게 돌려준 금액(서버 5fe54620
 * `SellerClaimDetailResponse` freight `returnFeeRestored` · `initialFeeRestored`). 표시용이라 정산 금액(signedAmount)에는 들어가지 않는다.
 */
function restoredFeeText(row: ClaimFreightRow) {
  const parts = [
    row.returnFeeRestored > 0 &&
      `반품 배송비 ${formatWon(row.returnFeeRestored)}`,
    row.initialFeeRestored > 0 &&
      `최초 배송비 ${formatWon(row.initialFeeRestored)}`,
  ].filter(Boolean)
  return parts.length > 0
    ? `차감했던 ${parts.join(" · ")}을 환불에 더했어요`
    : null
}

/** 운임 정산 행(기-93) — 브랜드 정산 「± 운임 정산」과 같은 행. 1021 서버부터 내려온다 */
function FreightRows(props: { detail: ClaimDetailResponse }) {
  const rows = props.detail.inspection?.freight ?? []
  if (rows.length === 0) return null
  return (
    <FRow label="운임 정산" sub="브랜드 정산 「± 운임 정산」에 반영">
      {rows.map((row, index) => {
        const restored = restoredFeeText(row)
        return (
          <div key={`${row.trigger}-${index}`} className="tabular-nums">
            {row.triggerLabel} · {row.signedAmount > 0 ? "+" : "−"}
            {formatWon(Math.abs(row.signedAmount))}
            {restored && (
              <span className="mt-0.5 block text-[11px] text-sz-n-500">
                {restored}
              </span>
            )}
          </div>
        )
      })}
    </FRow>
  )
}

/** 완료 탭 — 환불 완료 · 교환 완료 · 반려 종결(D1~D3) · 환불 대기 · 재발송 중 */
function ResultBox(props: { detail: ClaimDetailResponse }) {
  const { detail } = props
  const { summary, result } = detail
  const code = summary.outcome?.code
  // 반려 → 소비자 이의 → 운영팀 인용으로 환불된 건(D4 · N-2)
  const disputeAccepted = summary.dispute?.accepted ? summary.dispute : null

  return (
    <MBox title="처리 결과" tight>
      <FRow label="결과">
        {headerBadge(detail)}
        {disputeAccepted && (
          <span className="ml-1.5 text-[12px] text-sz-n-700">
            · 반려 이의 인용
          </span>
        )}
      </FRow>
      {disputeAccepted && (
        <>
          <FRow label="귀책">브랜드</FRow>
          <FRow label="상품">브랜드 보관 · 다시 보내지 않아요</FRow>
          <FRow label="재발송비">청구 취소</FRow>
          <FRow label="소비자 이의">
            {disputeAccepted.filedAt && (
              <div className="tabular-nums">
                접수 {formatFullDateTime(disputeAccepted.filedAt)} · 1:1 문의
              </div>
            )}
            {disputeAccepted.acceptedAt && (
              <div className="tabular-nums">
                인용 {formatFullDateTime(disputeAccepted.acceptedAt)} · 운영팀
              </div>
            )}
          </FRow>
          {summary.rejectReasonLabel && (
            <FRow
              label="반려 사유"
              sub={detail.rejection?.legalBasisLabel ?? undefined}
            >
              {summary.rejectReasonLabel}
            </FRow>
          )}
        </>
      )}
      {detail.inspection?.result === "REASON_OVERTURNED" && (
        <FRow label="판정" sub={detail.inspection.explanation ?? undefined}>
          {detail.inspection.resultLabel ?? "사유 번복"}
        </FRow>
      )}
      <FreightRows detail={detail} />

      {(code === "REFUNDED" || code === "REFUND_PENDING") && (
        <>
          <FRow label="환불 금액" sub={detail.refund?.basisLabel}>
            <span className="font-semibold tabular-nums">
              {summary.amount !== null
                ? formatWon(summary.amount)
                : detail.refund
                  ? formatWon(detail.refund.requestExpectedAmount)
                  : "—"}
            </span>
          </FRow>
          <FRow label="집행">
            {code === "REFUNDED" ? (
              <span className="tabular-nums">
                {formatFullDateTime(summary.completedAt)} · PG 자동 환불
              </span>
            ) : (
              "환불 대기"
            )}
          </FRow>
          <Hint>
            {code === "REFUNDED" ? (
              <>
                {disputeAccepted
                  ? "이의가 받아들여져 환불됐어요 · 상품은 브랜드가 보관해요 · "
                  : ""}
                환불은 <b>PG가 자동으로 처리</b>했어요 · 환불 금액은 정산에서
                빠져요
              </>
            ) : (
              <>
                같은 박스 판정이 모두 끝나면 <b>PG가 자동으로 환불</b>해요 ·
                브랜드가 할 일은 없어요
              </>
            )}
          </Hint>
        </>
      )}

      {(code === "EXCHANGED" || code === "RESHIPPING") && (
        <>
          <FRow label="보낸 옵션">
            {summary.shipLabel ?? summary.productLabel}
          </FRow>
          <FRow label="재발송 송장">
            <span className="tabular-nums">
              {summary.reshipCarrierLabel ?? "—"}{" "}
              {summary.reshipTrackingNumber ?? ""}
            </span>
          </FRow>
          <FRow
            label="도착"
            sub={
              result?.confirmDueAt
                ? `구매확정 7일 재시작 · ${formatFullDateTime(result.confirmDueAt)} 예정`
                : undefined
            }
          >
            <span className="tabular-nums">
              {result?.reshipDeliveredAt
                ? formatFullDateTime(result.reshipDeliveredAt)
                : "배송 중"}
            </span>
          </FRow>
          <Hint>
            {SELLER_BORNE_REASONS.includes(summary.reasonCode) ? (
              <>
                {summary.reasonLabel} 사유라 교환 배송비는 <b>브랜드 부담</b>
                이고 정산 금액은 바뀌지 않아요.
              </>
            ) : (
              <>
                소비자 귀책 교환이라 재발송비는 소비자가 신청 때 결제했어요 ·
                재발송비는 <b>브랜드 수취액에 더해져요.</b>
              </>
            )}
          </Hint>
        </>
      )}

      {code === "REJECTED" && (
        <>
          <FRow
            label="반려 사유"
            sub={`브랜드 증빙 ${summary.sellerEvidenceCount}장 · ${formatFullDateTime(summary.rejectedAt)} 제출`}
          >
            {summary.rejectReasonLabel ?? "—"}
          </FRow>
          {result?.rejectionEnd === "DISPOSED" ? (
            <FRow label="종결">
              <span className="tabular-nums">
                보관 기간 만료 · 폐기 기록{" "}
                {formatFullDateTime(result.disposedAt)}
              </span>
            </FRow>
          ) : (
            <>
              <FRow label="반송 송장" sub="소비자 재발송 배송비 결제 후 발송">
                <span className="tabular-nums">
                  {summary.reshipCarrierLabel ?? "—"}{" "}
                  {summary.reshipTrackingNumber ?? ""}
                </span>
              </FRow>
              <FRow label="반송 완료">
                <span className="tabular-nums">
                  {formatFullDateTime(
                    result?.reshipDeliveredAt ?? summary.completedAt
                  )}
                </span>
              </FRow>
            </>
          )}
          <Hint>
            반려로 종결돼 <b>환불은 없어요</b> · 소비자 이의는 1:1 문의 → 운영팀
            중재로 처리돼요
          </Hint>
        </>
      )}

      {code === "CANCELLED" && (
        <Hint>
          검수 전에 요청이 사라져 종결됐어요(소비자 철회 · 회수 송장 미등록 ·
          운영팀 직권) · 환불도 반송도 없어요
        </Hint>
      )}
    </MBox>
  )
}
