import { usePolicyValues } from "@/common/hooks/usePolicyValues"
import { confirm } from "@/common/components/ConfirmModal/confirm"
import {
  DueBadge,
  PanelActions,
  PanelCard,
  PanelFine,
  PanelHistory,
  PanelQuietAction,
  PanelStatus,
  PanelSteps,
  type PanelStepState,
} from "@/common/components/DetailLayout/DetailLayout"
import "dayjs/locale/ko"
import { parseServerDateTime } from "@/common/utils/formatDate"
import StatusBadge from "@/common/components/StatusBadge/StatusBadge"
import {
  DetailCard,
  InfoRow,
} from "@/features/claims/components/detail/DetailParts"
import Btn from "@/features/contracts/components/shared/Btn"
import InvoiceInput from "@/features/orders/components/shared/InvoiceInput"
import { FORM_SELECT_CHEVRON_STYLE } from "@/features/contracts/constants/params"
import { B } from "@/features/groupBuy/components/shared/GbParts"
import {
  ApproveCancelModal,
  DirectCancelModal,
  PrepareStartModal,
  RejectCancelModal,
} from "@/features/orders/components/modals/OrderActionModals"
import { Cb, OrderBadge } from "@/features/orders/components/shared/OrderParts"
import {
  CARRIERS,
  CLAIM_LIST_PATH,
  isOperatorDelivered,
  trackingUrlOf,
} from "@/features/orders/constants/params"
import {
  useApproveCancelRequest,
  useDirectCancel,
  usePrepareStart,
  useRefundStallChoice,
  useRegisterShipments,
  useRejectCancelRequest,
  useUnshipItems,
  useUpdateShipment,
} from "@/features/orders/hooks/useOrderMutations"
import { useGetOrderClaims } from "@/features/claims/hooks/useClaimQueries"
import { useGetOrderDetail } from "@/features/orders/hooks/useOrderQueries"
import { errorMessageOf } from "@/features/orders/services/orderService"
import type {
  DeliveryCarrier,
  FulfillmentStatus,
  InvoiceLine,
  OrderDetailResponse,
  OrderHistoryItem,
  OrderItem,
  OrderShipment,
  OrderStallChoice,
} from "@/features/orders/types"
import {
  addBusinessDays,
  cancelTypeLabelOf,
  detailStatusLabelOf,
  formatDateTime,
  formatRemainingMinutes,
  formatShortDate,
  formatShortDateTime,
  formatElapsedHours,
  formatNumber,
  formatWon,
  hoursSince,
  invoiceErrorOf,
  optionText,
  requestedItemsText,
  formatTrackingNumber,
} from "@/features/orders/utils/view"
import {
  isInvoiceFilled,
  itemNoOf,
  linesAfterRegister,
  patchInvoice,
  segmentsOf,
  toggleSameInvoice,
  toLines,
  toShipmentRows,
  unsentCancelSummary,
  unsentItemsOf,
} from "@/features/orders/utils/invoiceDraft"
import { cn } from "@/lib/utils"
import { Loader2, X } from "lucide-react"
import { useCallback, useEffect, useState, type ReactNode } from "react"
import toast from "@/common/lib/toast"
import { useNavigate } from "react-router-dom"

/** 카드 안 파란 글 링크 — 「공구 보기 ›」 · 「택배사에서 조회 ↗」 */
const ALINK_CLASS =
  "cursor-pointer whitespace-nowrap text-[12px] font-medium text-sz-accent-600 hover:underline"

type SubModal = "prepare" | "cancel" | "approve" | "reject" | null

/**
 * 주문 상세 모달(C1~C13) — 전체 페이지가 아니라 모달이다(rev.2). 목록의 스크롤 위치·필터·체크박스 선택을
 * 잃지 않고, 헤더 [‹ 이전][다음 ›]로 연속 처리한다. 폭 1040px · 좌 본문 + 우 레일.
 *
 * 모달 안에서 또 모달을 띄우지 않는다 — 송장 등록·수정은 필드가 2개라 우 레일 인라인으로 펼친다.
 * 준비 시작·브랜드 취소·취소 요청 승인/거절은 확인 한 번이라 작은 다이얼로그로 겹친다.
 * 어떤 버튼을 보일지는 서버의 `actions`가 정한다.
 */
export default function OrderDetailModal(props: {
  deliveryGroupId: number
  /** 열 때의 목록 순서 — 처리 뒤 행이 목록에서 빠져도 이전/다음이 흔들리지 않게 고정한다 */
  navigationIds: Array<number>
  onNavigate: (deliveryGroupId: number) => void
  onClose: () => void
  /** 신규 주문의 [발주서 다운로드] — 목록과 같은 창을 이 주문 하나로 연다 */
  onPurchaseOrder: (detail: OrderDetailResponse) => void
  /** 위에 다른 창(발주서)이 떠 있으면 Esc는 그 창만 닫는다 */
  isCovered?: boolean
}) {
  const {
    deliveryGroupId,
    navigationIds,
    onNavigate,
    onClose,
    onPurchaseOrder,
    isCovered = false,
  } = props
  const {
    data: detail,
    isLoading,
    isError,
  } = useGetOrderDetail(deliveryGroupId)
  const [subModal, setSubModal] = useState<SubModal>(null)

  const prepareStart = usePrepareStart()
  const directCancel = useDirectCancel()
  const approve = useApproveCancelRequest()
  const reject = useRejectCancelRequest()

  const index = navigationIds.indexOf(deliveryGroupId)
  const prevId = index > 0 ? navigationIds[index - 1] : null
  const nextId =
    index >= 0 && index < navigationIds.length - 1
      ? navigationIds[index + 1]
      : null

  const handleKeyDown = useCallback(
    (event: KeyboardEvent) => {
      // 겹친 확인창이 떠 있으면 그 창만 닫는다(그쪽이 Esc를 처리한다)
      if (event.key === "Escape" && subModal === null && !isCovered) {
        event.preventDefault()
        onClose()
      }
    },
    [onClose, subModal, isCovered]
  )

  useEffect(() => {
    document.addEventListener("keydown", handleKeyDown)
    return () => document.removeEventListener("keydown", handleKeyDown)
  }, [handleKeyDown])

  const showBatchResult = (
    action: string,
    result: { succeeded: number; skipped: Array<{ message: string }> }
  ) => {
    if (result.succeeded > 0) {
      toast.success(action)
    } else if (result.skipped[0]) {
      toast.error(result.skipped[0].message)
    }
  }

  return (
    <div className="fixed inset-0 z-40 flex items-center justify-center bg-[rgba(26,27,31,0.4)]">
      <div
        role="dialog"
        aria-modal="true"
        aria-label="주문 상세"
        className="flex max-h-[92vh] w-[1040px] max-w-[calc(100vw-32px)] flex-col overflow-hidden rounded-[8px] bg-white shadow-[0_8px_24px_rgba(26,27,31,0.12),0_2px_6px_rgba(26,27,31,0.08)]"
      >
        <div className="flex shrink-0 items-center justify-between border-b border-sz-n-200 px-5 py-3.5">
          <span className="flex items-center gap-2.5 text-[13px] font-semibold text-sz-n-900">
            {detail?.orderNumber ?? "주문 상세"}
            {detail && <HeaderBadges detail={detail} />}
          </span>
          <span className="ml-auto flex items-center gap-1.5">
            <NavButton
              disabled={prevId === null}
              onClick={() => prevId !== null && onNavigate(prevId)}
            >
              ‹ 이전
            </NavButton>
            <NavButton
              disabled={nextId === null}
              onClick={() => nextId !== null && onNavigate(nextId)}
            >
              다음 ›
            </NavButton>
            <button
              type="button"
              onClick={onClose}
              aria-label="닫기"
              className="ml-1.5 cursor-pointer text-sz-n-400 hover:text-sz-n-600"
            >
              <X className="-my-1 -mr-1 size-[19px]" aria-hidden />
            </button>
          </span>
        </div>

        <div className="min-h-0 overflow-y-auto bg-sz-n-50">
          {isLoading ? (
            <div className="flex justify-center py-24 text-sz-n-400">
              <Loader2 className="size-5 animate-spin" aria-hidden />
            </div>
          ) : isError || !detail ? (
            <div className="py-24 text-center text-[12px] text-sz-n-500">
              주문을 불러오지 못했어요. 목록을 새로고침한 뒤 다시 열어 주세요.
            </div>
          ) : (
            <div className="grid grid-cols-[minmax(0,1fr)_300px] items-start gap-4 px-5 pb-5 pt-4">
              {/* 왼쪽 카드(할 일이 있는 카드가 맨 위) + 오른쪽 고정 패널 — DS v1.4 K3 · 10a ~ 10d A안 */}
              <div className="flex min-w-0 flex-col gap-3">
                {detail.cancelRequest && <CancelRequestBox detail={detail} />}
                <ItemsBox detail={detail} />
                <ClaimBox detail={detail} />
                <ShippingBox detail={detail} />
                <RecipientBox detail={detail} />
                <OrderInfoBox detail={detail} onClose={onClose} />
              </div>
              <div className="sticky top-4 flex min-w-0 flex-col gap-3">
                <StatusBox
                  key={detail.deliveryGroupId}
                  detail={detail}
                  onOpen={setSubModal}
                  onPurchaseOrder={() => onPurchaseOrder(detail)}
                />
                <HistoryBox history={detail.history} />
              </div>
            </div>
          )}
        </div>
      </div>

      {detail && subModal === "prepare" && (
        <PrepareStartModal
          count={1}
          isLoading={prepareStart.isPending}
          onClose={() => setSubModal(null)}
          onConfirm={() =>
            prepareStart.mutate([detail.deliveryGroupId], {
              onSuccess: result => {
                showBatchResult(
                  "준비를 시작했어요. 상품준비중에서 송장을 등록해 주세요.",
                  result
                )
                setSubModal(null)
              },
            })
          }
        />
      )}
      {detail && subModal === "cancel" && (
        <DirectCancelModal
          target={{
            ids: [detail.deliveryGroupId],
            single: {
              orderNumber: detail.orderNumber,
              recipientName: detail.recipient.name,
              ...(isPartlySent(detail)
                ? unsentCancelSummary(detail)
                : {
                    productSummary: summarizeItems(detail),
                    totalQuantity: detail.items
                      .filter(item => !item.cancelled)
                      .reduce((sum, item) => sum + item.quantity, 0),
                    refundAmount:
                      detail.amounts.totalAmount -
                      detail.amounts.cancelledAmount,
                  }),
            },
          }}
          isLoading={directCancel.isPending}
          onClose={() => setSubModal(null)}
          onConfirm={(reasonCode, consumerMessage) =>
            directCancel.mutate(
              {
                deliveryGroupIds: [detail.deliveryGroupId],
                reasonCode,
                consumerMessage,
              },
              {
                onSuccess: result => {
                  showBatchResult(
                    "주문을 취소했어요. 환불은 PG가 자동으로 처리해요.",
                    result
                  )
                  setSubModal(null)
                },
              }
            )
          }
        />
      )}
      {detail && subModal === "approve" && detail.cancelRequest && (
        <ApproveCancelModal
          detail={detail}
          isLoading={approve.isPending}
          onClose={() => setSubModal(null)}
          onConfirm={() =>
            approve.mutate(detail.cancelRequest!.cancelRequestId, {
              onSuccess: () => {
                toast.success(
                  "취소 요청을 승인했어요. 환불은 PG가 자동으로 처리해요."
                )
                setSubModal(null)
              },
            })
          }
        />
      )}
      {detail && subModal === "reject" && detail.cancelRequest && (
        <RejectCancelModal
          detail={detail}
          isLoading={reject.isPending}
          onClose={() => setSubModal(null)}
          onConfirm={reason =>
            reject.mutate(
              {
                cancelRequestId: detail.cancelRequest!.cancelRequestId,
                reason,
              },
              {
                onSuccess: () => {
                  toast.success(
                    "취소 요청을 거절했어요. 사유가 소비자에게 전달돼요."
                  )
                  setSubModal(null)
                },
              }
            )
          }
        />
      )}
    </div>
  )
}

function NavButton(props: {
  disabled: boolean
  onClick: () => void
  children: ReactNode
}) {
  return (
    <button
      type="button"
      disabled={props.disabled}
      onClick={props.onClick}
      className="inline-flex h-8 cursor-pointer items-center whitespace-nowrap rounded-[6px] border border-sz-n-300 bg-white px-3 text-[12px] font-medium text-sz-n-700 hover:border-sz-n-400 hover:bg-sz-n-100 hover:text-sz-n-900 disabled:cursor-not-allowed disabled:border-sz-n-200 disabled:bg-sz-n-100 disabled:text-sz-n-400"
    >
      {props.children}
    </button>
  )
}

/** 상품마다 다른 송장으로 보낸 주문 — 송장 한 장이면 주문 단위 값(타임라인)만 쓴다 */
const hasManyShipments = (detail: OrderDetailResponse) =>
  detail.shipments.length > 1

/** 상품 일부만 보낸 상품준비중(10b C2e) */
const isPartlySent = (detail: OrderDetailResponse) =>
  detail.status === "PREPARING" && detail.shipments.length > 0

const shipmentOfItem = (detail: OrderDetailResponse, item: OrderItem) =>
  detail.shipments.find(line =>
    line.items.some(shipped => shipped.orderProductId === item.orderProductId)
  )

/** 지금 할 일에 가까운 순서 — 소비자가 고른 송장이 먼저다 */
const STALL_RANK = (stall: NonNullable<OrderShipment["stall"]>) =>
  stall.choice === "REFUND"
    ? 0
    : stall.choice === "RESHIP"
      ? 1
      : stall.state === "OPEN"
        ? 2
        : 3

/** 배송 조회 멈춤 · 소비자 선택 — 송장이 여러 장이면 소비자가 송장마다 고른다 */
function stallOf(
  detail: OrderDetailResponse
): (OrderStallChoice & { shipmentId?: number }) | null {
  if (!hasManyShipments(detail)) return detail.stallChoice ?? null
  const [first] = detail.shipments
    .flatMap(line =>
      line.stall && line.status !== "DELIVERED" && line.status !== "CLOSED"
        ? [{ ...line.stall, shipmentId: line.shipmentId }]
        : []
    )
    .sort((a, b) => STALL_RANK(a) - STALL_RANK(b))
  return first ? { ...first, canRefund: first.choice === "REFUND" } : null
}

/** 고칠 수 있는 송장 — 도착 · 반송 · 환불된 송장과 소비자가 환불을 고른 송장은 뺀다 */
const editableShipmentsOf = (detail: OrderDetailResponse) =>
  detail.shipments.filter(
    line =>
      !["DELIVERED", "RETURNING", "CLOSED"].includes(line.status) &&
      line.stall?.choice !== "REFUND"
  )

const shipmentItemsText = (line: OrderShipment) =>
  line.items.map(itemText).join(", ") || "취소된 상품"

function summarizeItems(detail: OrderDetailResponse) {
  const live = detail.items.filter(item => !item.cancelled)
  if (live.length === 0) {
    return "—"
  }
  return live.length === 1
    ? live[0].productName
    : `${live[0].productName} 외 ${live.length - 1}건`
}

/** 구매확정 뒤 열린 반품 · 교환 — 정산이 멈추므로 「정산 대상」 대신 클레임으로 보인다(10c C10b) */
function hasConfirmedClaim(detail: OrderDetailResponse) {
  return detail.status === "CONFIRMED" && detail.overlays.openClaimCount > 0
}

/** 헤더 배지 — 이행 상태 + 취소 요청 · 택배 수거 확인(C6). 나머지 이상 · 기한 경과는 오른쪽 패널의 칩이 말한다 */
function HeaderBadges(props: { detail: OrderDetailResponse }) {
  const { detail } = props
  if (hasConfirmedClaim(detail)) {
    return (
      <span
        title={`구매확정 ${formatDateTime(detail.timeline.confirmedAt)} 이후 접수`}
      >
        <StatusBadge variant="neutral">클레임</StatusBadge>
      </span>
    )
  }
  return (
    <>
      <OrderBadge tone={detail.statusTone}>
        {detailStatusLabelOf(detail)}
      </OrderBadge>
      {detail.overlays.cancelRequested && (
        <StatusBadge variant="warning">취소 요청</StatusBadge>
      )}
      {detail.status === "SHIPPING" &&
        detail.overlays.trackingAlert === "PICKUP_UNCONFIRMED" && (
          <StatusBadge variant="warning">택배 수거 확인 필요</StatusBadge>
        )}
    </>
  )
}

// ── 좌 본문 ──────────────────────────────────────────

/** C11 — 판단 근거를 한 카드에. 설명은 ⓘ 안에 둔다 */
function CancelRequestBox(props: { detail: OrderDetailResponse }) {
  const { detail } = props
  const request = detail.cancelRequest!
  // 멈춤 · 남은 시간은 주문(타임라인)에 있다 — 취소 요청 블록에는 없다(서버 SellerOrderDetailResponse.Timeline)
  const { shipDuePaused, shipDueRemainingMinutes } = detail.timeline
  const liveCount = detail.items.filter(item => !item.cancelled).length
  return (
    <DetailCard title="취소 요청" note="소비자 요청 · 응답 필요" rows>
      {request.requesterName && (
        <InfoRow label="요청자">
          {request.requesterName}
          {request.requesterIsRecipient && " (받는 사람과 동일)"}
        </InfoRow>
      )}
      <InfoRow label="사유">
        {request.reasonLabel}
        {request.reasonDetail && ` · ${request.reasonDetail}`}
      </InfoRow>
      <InfoRow label="요청 항목">
        {requestedItemsText(request.items)}
        {" · "}
        {request.remainingItemCount === 0
          ? "전 항목"
          : `${liveCount}건 중 ${request.items.length}건`}
      </InfoRow>
      <InfoRow
        label="요청 일시"
        tip={
          request.hoursSincePrepareStart !== null
            ? `준비 시작 ${formatElapsedHours(request.hoursSincePrepareStart)} 후 접수`
            : "준비 시작 전 접수"
        }
      >
        {formatShortDateTime(request.requestedAt)}
      </InfoRow>
      <InfoRow
        label="응답 기한"
        tip="요청일부터 2영업일 · 지나도 자동 승인되지 않아요"
      >
        {formatShortDateTime(request.respondDueAt ?? null)}
      </InfoRow>
      {shipDuePaused && (
        <InfoRow
          label="발송 기한"
          tip="요청을 받은 순간부터 승인 · 거절할 때까지 발송 기한이 멈춰요 · 거절하면 남은 시간부터 다시 흘러요(영업일 기준)"
        >
          <StatusBadge variant="neutral">멈춤</StatusBadge>
          {typeof shipDueRemainingMinutes === "number" &&
            ` 남은 ${formatRemainingMinutes(shipDueRemainingMinutes)}`}
        </InfoRow>
      )}
    </DetailCard>
  )
}

function OrderInfoBox(props: {
  detail: OrderDetailResponse
  onClose: () => void
}) {
  const { detail, onClose } = props
  const navigate = useNavigate()
  return (
    <DetailCard title="주문 정보" rows>
      <InfoRow
        label="주문번호"
        tip="이 공구 몫만 표시돼요 · 다른 브랜드 몫은 보이지 않아요"
      >
        {detail.orderNumber} · 하위주문 {detail.subOrderNumber}
      </InfoRow>
      <InfoRow label="주문 일시">{formatDateTime(detail.orderedAt)}</InfoRow>
      <InfoRow label="공구">
        {detail.groupBuyName ?? "—"}
        {detail.groupBuyId !== null && (
          <button
            type="button"
            className={cn(ALINK_CLASS, "ml-1.5")}
            onClick={() => {
              onClose()
              navigate(`/group-buy/${detail.groupBuyId}`)
            }}
          >
            공구 보기 ›
          </button>
        )}
      </InfoRow>
      <InfoRow label="결제수단">{detail.paymentMethod ?? "—"}</InfoRow>
    </DetailCard>
  )
}

/** 배송지 — 마스킹 해제. 브랜드가 실제 송장을 찍는 주체다 */
function RecipientBox(props: { detail: OrderDetailResponse }) {
  const { recipient, status, cancelRequest } = props.detail
  // 물건을 싸기 전에는 요청사항을 굵게(10a C1 · 10b C2) — 보낸 뒤에는 보통 글
  const isPacking =
    (status === "NEW" || status === "PREPARING") && !cancelRequest
  return (
    <DetailCard title="배송지" note="소비자 입력 · 브랜드는 수정 불가" rows>
      <InfoRow label="받는 사람">{recipient.name}</InfoRow>
      <InfoRow label="연락처">{recipient.phone}</InfoRow>
      <InfoRow label="주소">
        ({recipient.zipCode}) {recipient.address}
        {recipient.detailAddress && `, ${recipient.detailAddress}`}
      </InfoRow>
      <InfoRow label="배송 요청사항">
        {recipient.deliveryMemo && isPacking ? (
          <B>{recipient.deliveryMemo}</B>
        ) : (
          recipient.deliveryMemo || "없음"
        )}
      </InfoRow>
    </DetailCard>
  )
}

/**
 * 구매확정 뒤 열린 클레임 — 사유 · 증빙 · 접수 경로는 주문 상세 응답에 없어 반품 · 교환 목록에서
 * 이 주문번호로 찾는다(10c C10b).
 */
function useOpenClaims(detail: OrderDetailResponse) {
  const { data } = useGetOrderClaims(
    detail.orderNumber,
    detail.orderedAt,
    hasConfirmedClaim(detail)
  )
  return (data?.content ?? []).filter(
    claim =>
      claim.stage !== "DONE" &&
      // 같은 주문번호의 다른 하위주문에 열린 건은 뺀다 — 옛 서버는 `claims`가 없어 상품 이름으로 가린다
      (detail.claims
        ? detail.claims.some(item => item.claimId === claim.claimId)
        : detail.items.some(
            item =>
              item.productName === claim.productName &&
              (item.optionName ?? null) === (claim.optionName ?? null)
          ))
  )
}

/** C10b — 클레임 카드. 처리는 반품 · 교환 관리에서 한다 */
function ClaimBox(props: { detail: OrderDetailResponse }) {
  const { detail } = props
  const claims = useOpenClaims(detail)
  const navigate = useNavigate()
  return claims.map(claim => (
    <DetailCard
      key={claim.claimId}
      title="클레임"
      note={
        <button
          type="button"
          className={ALINK_CLASS}
          onClick={() => navigate(claimListPathOf(detail.orderNumber))}
        >
          반품·교환 관리 ›
        </button>
      }
      rows
    >
      <InfoRow label="접수번호">{claim.claimNumber}</InfoRow>
      <InfoRow label="유형">
        {claim.typeLabel} · {formatNumber(claim.quantity)}개
      </InfoRow>
      <InfoRow label="사유">
        {claim.reasonLabel}
        {claim.consumerAttachmentCount > 0 &&
          ` · 증빙 ${claim.consumerAttachmentCount}장`}
      </InfoRow>
      <InfoRow
        label="접수"
        tip={
          claim.openedByOperator
            ? "구매확정 후 하자는 소비자 1:1 문의를 받은 운영팀이 대신 열어요"
            : undefined
        }
      >
        {claim.openedByOperator ? "운영팀 개설" : "소비자 신청"} ·{" "}
        {formatShortDateTime(claim.requestedAt)}
      </InfoRow>
      <InfoRow label="진행">
        <StatusBadge variant="neutral">{claim.statusLabel}</StatusBadge>
      </InfoRow>
    </DetailCard>
  ))
}

const claimListPathOf = (orderNumber: string) =>
  `${CLAIM_LIST_PATH}?searchType=ORDER_NUMBER&keyword=${encodeURIComponent(orderNumber)}`

/**
 * 항목 상태 이름 — 서버 문구 그대로, 「반송중」만 띄어 쓴다.
 * 서버 문구는 주문 상태라, 상품마다 송장이 다르면 그 상품의 송장 상태로 적는다(10b C2e · 10c C5s).
 */
function itemStatusText(detail: OrderDetailResponse, item: OrderItem) {
  const shipment = shipmentOfItem(detail, item)
  if (
    shipment &&
    (isPartlySent(detail) ||
      (detail.status === "SHIPPING" && hasManyShipments(detail))) &&
    item.itemStatusLabel === detail.statusLabel
  ) {
    return shipment.status === "DELIVERED" ? "배송완료" : "배송중"
  }
  return item.itemStatusLabel === "반송중" ? "반송 중" : item.itemStatusLabel
}

/** 「주문 항목」 오른쪽 배지 — 항목을 상태별로 센다(「배송완료 1 · 배송중 1」) */
function ItemCountBadges(props: { detail: OrderDetailResponse }) {
  const { detail } = props
  const cancelled = detail.items.filter(item => item.cancelled).length
  const requested = detail.items.filter(item => item.cancelRequested).length
  const rest = detail.items.filter(
    item => !item.cancelled && !item.cancelRequested
  )

  if (hasConfirmedClaim(detail)) {
    return (
      <StatusBadge variant="neutral">
        클레임 {detail.overlays.openClaimCount}
      </StatusBadge>
    )
  }

  const isNew = detail.status === "NEW"
  const isPlainNew = isNew && cancelled === 0 && requested === 0
  const counts = new Map<string, number>()
  rest.forEach(item => {
    const label = isNew
      ? isPlainNew
        ? "결제 완료"
        : "준비 대기"
      : itemStatusText(detail, item)
    counts.set(label, (counts.get(label) ?? 0) + 1)
  })

  return (
    <span className="flex gap-1.5">
      {requested > 0 && (
        <StatusBadge variant="warning">요청 {requested}</StatusBadge>
      )}
      {counts.size > 0 && (
        <OrderBadge tone={isNew && !isPlainNew ? "INFO" : detail.statusTone}>
          {[...counts].map(([label, count]) => `${label} ${count}`).join(" · ")}
        </OrderBadge>
      )}
      {cancelled > 0 && (
        <StatusBadge variant="neutral">취소 {cancelled}</StatusBadge>
      )}
    </span>
  )
}

/**
 * 주문 항목 · 금액 — 취소·반품·교환은 항목 단위다. 취소 항목은 회색 바탕 + 취소선(준비하지 말라는 신호),
 * 요청 대상 항목은 경고 바탕. 뺀 배송비 줄은 서버가 값을 주면 붙인다(1229 AH-23).
 */
function ItemsBox(props: { detail: OrderDetailResponse }) {
  const { detail } = props
  const { amounts } = detail
  const isWholeCancelled = detail.status === "CANCELLED"
  // 상태 열이 없다 — 항목마다 상태가 다르거나(10c C5s), 송장 한 장에서 상품을 골라 고칠 수 있을 때(C6s)만
  // 옵션 옆에 적는다
  const showsItemStatus =
    (detail.status === "SHIPPING" &&
      detail.items.length > 1 &&
      detail.overlays.trackingAlert !== "STALLED") ||
    new Set(
      detail.items
        .filter(item => !item.cancelled && !item.cancelRequested)
        .map(item => itemStatusText(detail, item))
    ).size > 1

  return (
    <DetailCard title="주문 항목" note={<ItemCountBadges detail={detail} />}>
      <table className="w-full table-fixed border-collapse text-[12px]">
        <colgroup>
          <col />
          <col className="w-[80px]" />
          <col className="w-[152px]" />
          <col className="w-[164px]" />
        </colgroup>
        <thead>
          <tr className="[&>th]:border-b [&>th]:border-sz-n-200 [&>th]:py-2 [&>th]:text-[12px] [&>th]:font-medium [&>th]:text-sz-n-500">
            <th className="text-left">상품 · 옵션</th>
            <th className="text-right">수량</th>
            <th className="text-right">공구가</th>
            <th className="text-right">금액</th>
          </tr>
        </thead>
        <tbody>
          {detail.items.map(item => {
            const isPartCancelled = item.cancelled && !isWholeCancelled
            const struck = item.cancelled && "text-sz-n-400 line-through"
            return (
              <tr
                key={item.orderProductId}
                className={cn(
                  "text-sz-n-900 [&>td]:border-b [&>td]:border-sz-n-100 [&>td]:py-[11px]",
                  (item.cancelRequested || isPartCancelled) &&
                    "[&>td:first-child]:rounded-l-[6px] [&>td:first-child]:pl-3 [&>td:last-child]:rounded-r-[6px] [&>td:last-child]:pr-3",
                  item.cancelRequested &&
                    "font-semibold [&>td]:bg-sz-warning-bg",
                  isPartCancelled && "text-sz-n-500 [&>td]:bg-sz-n-100"
                )}
              >
                <td>
                  <span className={cn("block", struck)}>
                    {item.productName}
                  </span>
                  <span className="block text-[11px] font-normal text-sz-n-500">
                    {optionText(item.optionName)}
                    {item.cancelRequested && (
                      <>
                        {" · "}
                        <B className="text-sz-warning-text">취소 요청</B>
                      </>
                    )}
                    {isPartCancelled && (
                      <>
                        {" · "}
                        <B className="text-sz-n-700">취소</B>
                      </>
                    )}
                    {showsItemStatus &&
                      !item.cancelRequested &&
                      !item.cancelled &&
                      (!isPartlySent(detail)
                        ? ` · ${itemStatusText(detail, item)}`
                        : // 아직 보내지 않은 상품은 주문 상태와 같아 적지 않는다(C2e)
                          shipmentOfItem(detail, item) && (
                            <>
                              {" · "}
                              <B className="text-sz-info-text">
                                {itemStatusText(detail, item)}
                              </B>
                            </>
                          ))}
                  </span>
                </td>
                <td className="text-right tabular-nums">
                  {formatNumber(item.quantity)}
                </td>
                <td className="text-right tabular-nums">
                  {formatWon(item.price)}
                </td>
                <td className={cn("text-right tabular-nums", struck)}>
                  {formatWon(item.amount)}
                </td>
              </tr>
            )
          })}
        </tbody>
        <tfoot className="text-[12px] text-sz-n-600 [&_td]:py-1 [&_td:last-child]:text-right [&_td:last-child]:tabular-nums [&>tr:first-child>td]:pt-3">
          <SumRow label="상품 금액">{formatWon(amounts.productTotal)}</SumRow>
          {amounts.cancelRequestedAmount !== null && (
            <SumRow label="취소 요청분">
              {formatWon(amounts.cancelRequestedAmount)}
            </SumRow>
          )}
          {!isWholeCancelled && amounts.cancelledAmount > 0 && (
            <SumRow label="취소 환불액">
              − {formatWon(amounts.cancelledAmount)}
            </SumRow>
          )}
          <SumRow label="배송비">
            {amounts.deliveryFee === 0
              ? "0원 · 무료배송"
              : formatWon(amounts.deliveryFee)}
          </SumRow>
          {isWholeCancelled && (
            <SumRow label="전액 환불 · 배송비 포함">
              − {formatWon(amounts.totalAmount)}
            </SumRow>
          )}
          <tr className="text-[13px] font-semibold text-sz-n-900 [&>td]:border-t [&>td]:border-sz-n-200 [&>td]:pt-2.5">
            <td colSpan={2}>
              {isWholeCancelled || amounts.cancelledAmount > 0
                ? "실 결제 금액"
                : "총 결제 금액"}
            </td>
            <td colSpan={2}>
              {formatWon(
                isWholeCancelled
                  ? 0
                  : amounts.totalAmount - amounts.cancelledAmount
              )}
            </td>
          </tr>
        </tfoot>
      </table>
      <div className="mt-2.5 text-[12px] text-sz-n-500">
        취소 · 반품 · 교환은 항목 단위로 처리돼요
      </div>
    </DetailCard>
  )
}

function SumRow(props: { label: string; children: ReactNode }) {
  return (
    <tr>
      <td colSpan={2}>{props.label}</td>
      <td colSpan={2}>{props.children}</td>
    </tr>
  )
}

// ── 오른쪽 고정 패널(K3 · DS v1.4 4) ────────────────────
// 상태 문장 → 진행 단계 → 버튼 → 회색 한 줄. 행동 버튼은 패널에만 둔다(10a ~ 10d A안 · 12.11).

/** 송장 등록 + N일 — 배송 조회 멈춤 뒤 소비자가 고르지 않으면 자동 구매확정(소비자 약관 제16조①2 · 10c C7b) */
const STALL_AUTO_CONFIRM_DAYS = 28
/** 소비자가 환불을 고른 날 + N영업일 내에 처리(소비자 약관 제25조② · 10c C7e) */
const STALL_REFUND_BUSINESS_DAYS = 3

/** 「08.20 (목) 18:00」 */
function dueText(value: string | null) {
  return value
    ? parseServerDateTime(value).locale("ko").format("MM.DD (dd) HH:mm")
    : "—"
}

function stallRefundDue(choice: OrderStallChoice | null | undefined) {
  if (choice?.choice !== "REFUND" || !choice.chosenAt) return null
  return addBusinessDays(
    parseServerDateTime(choice.chosenAt),
    STALL_REFUND_BUSINESS_DAYS
  )
}

function stallAutoConfirmAt(detail: OrderDetailResponse) {
  const shippedAt = detail.timeline.shippedAt
  return shippedAt
    ? parseServerDateTime(shippedAt).add(STALL_AUTO_CONFIRM_DAYS, "day")
    : null
}

/** 마지막 추적 — 「대전 허브 출발」 · 위치를 모르면 null */
function lastTrackingText(detail: OrderDetailResponse) {
  const { lastTrackingLocation, lastTrackingDescription } = detail.timeline
  return lastTrackingLocation
    ? [lastTrackingLocation, lastTrackingDescription].filter(Boolean).join(" ")
    : null
}

/** 구매확정 예정 — 상품마다 도착일이 다를 수 있으면 마지막 도착부터 센다(10b C2e · 10c C6s) */
const isByLastArrival = (detail: OrderDetailResponse) =>
  detail.shipments.length > 0 &&
  detail.itemCount > 1 &&
  (hasManyShipments(detail) || detail.overlays.trackingAlert !== "STALLED")

interface PanelHead {
  chip?: { label: string; tone: "warning" | "danger" | "muted" }
  title: string
  sub?: ReactNode
}

/** 상태 문장 — 시안 `.ck-st`(칩 · 16px 제목 · 12px 보조 줄) */
function panelHeadOf(detail: OrderDetailResponse): PanelHead {
  const { status, timeline, overlays, cancelRequest } = detail
  const stall = stallOf(detail)

  if (overlays.cancelRequested && cancelRequest) {
    return {
      chip: { label: "취소 요청", tone: "warning" },
      title: "취소 요청에 답해 주세요",
      sub: `응답 기한 ${formatShortDateTime(cancelRequest.respondDueAt ?? null)}${
        timeline.shipDuePaused ? " · 발송 기한 멈춤" : ""
      }`,
    }
  }

  const overdueChip = overlays.shipOverdue
    ? { label: "발송 기한 지남", tone: "danger" as const }
    : undefined
  const overdueSub = () =>
    `발송 기한 ${dueText(timeline.shipDueAt)} · ${formatElapsedHours(
      hoursSince(timeline.shipDueAt) ?? 0
    )} 지남`

  switch (status) {
    case "NEW": {
      const cancelled = detail.items.filter(item => item.cancelled).length
      if (cancelled > 0) {
        return {
          title: "준비를 시작해 주세요",
          sub: `취소 ${cancelled}건은 자동 환불 · 남은 ${detail.items.length - cancelled}건 준비`,
        }
      }
      const elapsed = `주문 후 ${formatElapsedHours(hoursSince(detail.orderedAt) ?? 0)}`
      return {
        chip: overdueChip,
        title: "준비를 시작해 주세요",
        sub: overlays.shipOverdue
          ? overdueSub()
          : timeline.shipDueAt
            ? `발송 기한 ${dueText(timeline.shipDueAt)} · ${elapsed}`
            : elapsed,
      }
    }
    case "PREPARING":
      return {
        chip: overdueChip,
        title: isPartlySent(detail)
          ? `남은 상품 ${detail.itemCount - detail.shippedItemCount}개를 보내 주세요`
          : "송장을 등록해 주세요",
        sub: overlays.shipOverdue
          ? overdueSub()
          : isPartlySent(detail)
            ? `발송 기한 ${dueText(timeline.shipDueAt)} · ${detail.itemCount}개 중 ${detail.shippedItemCount}개 보냄`
            : `발송 기한 ${dueText(timeline.shipDueAt)} · 준비 시작 후 ${formatElapsedHours(
                hoursSince(timeline.prepareStartedAt) ?? 0
              )}`,
      }
    case "SHIPPING":
      if (overlays.trackingAlert === "PICKUP_UNCONFIRMED") {
        return {
          chip: { label: "택배 수거 확인 필요", tone: "warning" },
          title: "송장번호를 확인해 주세요",
          sub: `등록 후 ${formatElapsedHours(hoursSince(timeline.shippedAt) ?? 0)} · 택배사 조회 안 됨`,
        }
      }
      if (overlays.trackingAlert === "STALLED") {
        const chip = { label: "배송 조회 멈춤", tone: "danger" as const }
        if (stall?.state === "CHOSEN" && stall.choice === "RESHIP") {
          return {
            chip,
            title: "소비자가 재발송을 골랐어요",
            sub: "상품을 다시 보내고 새 송장으로 수정해 주세요",
          }
        }
        if (stall?.state === "CHOSEN" && stall.choice === "REFUND") {
          return {
            chip,
            title: "소비자가 환불을 골랐어요",
            sub: `${formatShortDate(stallRefundDue(stall))}까지 처리해 주세요 · 고른 날부터 ${STALL_REFUND_BUSINESS_DAYS}영업일`,
          }
        }
        return {
          chip,
          title: `${stall?.daysStalled ?? 7}일째 배송 기록이 없어요`,
          sub: "택배사에 직접 조회해 주세요",
        }
      }
      if (hasManyShipments(detail)) {
        const arrived = detail.shipments
          .filter(line => line.status === "DELIVERED")
          .reduce((sum, line) => sum + line.items.length, 0)
        if (arrived > 0) {
          return {
            title: "배송중이에요",
            sub: `상품 ${detail.itemCount}개 중 ${arrived}개가 도착했어요`,
          }
        }
      }
      return {
        title: "배송중이에요",
        sub: timeline.lastTrackingAt
          ? `${[
              lastTrackingText(detail),
              formatShortDateTime(timeline.lastTrackingAt),
            ]
              .filter(Boolean)
              .join(" · ")} 갱신`
          : "택배사가 아직 가져가지 않았어요",
      }
    case "RETURNING":
      return {
        chip: { label: "반송 중", tone: "danger" },
        title: "구매확정되지 않아요",
        sub: "환불로 종료 · PG가 자동 환불",
      }
    case "DELIVERED":
      return {
        title: "배송이 완료됐어요",
        sub: timeline.confirmDueAt
          ? `${formatShortDateTime(timeline.confirmDueAt)} 구매확정 예정`
          : overlays.openClaimCount > 0
            ? "반품·교환 진행 중 · 구매확정 보류"
            : undefined,
      }
    case "CONFIRMED":
      if (overlays.openClaimCount > 0) {
        // 유형 · 진행 단계는 상세 응답에 없다 — 목록에서 찾으면 `StatusBox`가 바꿔 적는다
        return {
          chip: { label: "클레임", tone: "muted" },
          title: "클레임이 접수됐어요",
          sub: "반품·교환 진행 중",
        }
      }
      return {
        title: "정산 대상이에요",
        sub: "공구 종료 후 한 번에 정산돼요",
      }
    case "CANCELLED":
      return {
        title: "취소된 주문이에요",
        sub: `${formatShortDateTime(timeline.cancelledAt)} ${cancelTypeLabelOf(timeline.cancelTypeLabel) ?? ""}`.trim(),
      }
  }
}

/**
 * 진행 단계 — 시안 `.ck-steps`(완료 초록 점 · 지금 인디고 · 남은 회색 테두리).
 * 아직 오지 않은 단계는 언제 바뀌는지를 적는다(10b · 10c · 10d). 반송 중은 「—」(10c C7c).
 */
function stepsOf(
  detail: OrderDetailResponse
): Array<{ label: string; value: string; state: PanelStepState }> {
  const { status, timeline } = detail
  if (status === "CANCELLED") {
    return [
      {
        label: "결제 완료",
        value: formatShortDateTime(detail.orderedAt),
        state: "done",
      },
      {
        label: "취소",
        value: formatShortDateTime(timeline.cancelledAt),
        state: "current",
      },
    ]
  }
  const order: Array<FulfillmentStatus> = [
    "NEW",
    "PREPARING",
    "SHIPPING",
    "DELIVERED",
    "CONFIRMED",
  ]
  const at = order.indexOf(status === "RETURNING" ? "SHIPPING" : status)
  const stateOf = (index: number): PanelStepState =>
    index < at ? "done" : index === at ? "current" : "todo"
  const isStalled = detail.overlays.trackingAlert === "STALLED"
  const stallChosen = stallOf(detail)?.state === "CHOSEN"
  const autoConfirm = stallAutoConfirmAt(detail)
  const returning = status === "RETURNING"

  return [
    {
      label: "신규",
      value: formatShortDateTime(detail.orderedAt),
      state: stateOf(0),
    },
    {
      label: "상품준비중",
      value: timeline.prepareStartedAt
        ? formatShortDateTime(timeline.prepareStartedAt)
        : "준비 시작 시",
      state: stateOf(1),
    },
    {
      label: "배송중",
      value:
        // 일부만 보낸 주문은 마지막 상품까지 등록해야 배송중이다
        timeline.shippedAt && status !== "PREPARING"
          ? formatShortDateTime(timeline.shippedAt)
          : "송장 등록 시",
      state: stateOf(2),
    },
    {
      label: "배송완료",
      value: returning
        ? "—"
        : timeline.deliveredAt
          ? formatShortDateTime(timeline.deliveredAt)
          : "추적 자동",
      state: stateOf(3),
    },
    {
      label: "구매확정",
      value: returning
        ? "—"
        : timeline.confirmedAt
          ? formatShortDateTime(timeline.confirmedAt)
          : timeline.confirmDueAt
            ? formatShortDateTime(timeline.confirmDueAt)
            : isStalled && !stallChosen && autoConfirm
              ? `배송완료 + 7일 · 미확인이면 ${formatShortDate(autoConfirm)}`
              : isByLastArrival(detail)
                ? "마지막 도착 + 7일"
                : "배송완료 + 7일",
      state: stateOf(4),
    },
  ]
}

function StatusBox(props: {
  detail: OrderDetailResponse
  onOpen: (modal: SubModal) => void
  onPurchaseOrder: () => void
}) {
  const { detail, onOpen, onPurchaseOrder } = props
  const { status, actions } = detail
  const navigate = useNavigate()
  const head = panelHeadOf(detail)
  const stall = stallOf(detail)
  const [claim, ...otherClaims] = useOpenClaims(detail)
  const claimText =
    claim &&
    `${claim.typeLabel} · ${claim.statusLabel}${
      otherClaims.length > 0 ? ` 외 ${otherClaims.length}건` : ""
    }`

  return (
    <PanelCard>
      <PanelStatus
        due={
          head.chip && (
            <DueBadge tone={head.chip.tone}>{head.chip.label}</DueBadge>
          )
        }
        title={head.title}
        sub={claimText ?? head.sub}
      />

      <PanelSteps
        steps={stepsOf(detail).map(step => ({
          label: step.label,
          meta: step.value,
          state: step.state,
        }))}
      />

      {/* 브랜드가 취소한 건은 고른 사유를 남긴다(소비자 취소는 상태 문장에 이미 있다) */}
      {status === "CANCELLED" && detail.timeline.cancelReasonLabel && (
        <div className="mt-3 flex justify-between gap-2.5 border-t border-sz-n-100 pt-2.5 text-[12px]">
          <span className="shrink-0 text-sz-n-500">취소 사유</span>
          <span className="text-right font-medium text-sz-n-900">
            {detail.timeline.cancelReasonLabel}
          </span>
        </div>
      )}

      {actions.canPrepareStart && (
        <PanelActions>
          <Btn variant="primary" onClick={() => onOpen("prepare")}>
            준비 시작
          </Btn>
          <Btn variant="secondary" onClick={onPurchaseOrder}>
            발주서 다운로드
          </Btn>
        </PanelActions>
      )}

      {actions.canDecideCancelRequest && (
        <PanelActions>
          <Btn variant="primary" onClick={() => onOpen("approve")}>
            취소 요청 승인
          </Btn>
          <Btn variant="secondary" onClick={() => onOpen("reject")}>
            취소 요청 거절
          </Btn>
        </PanelActions>
      )}

      {actions.canRegisterInvoice && <InvoiceRegisterForm detail={detail} />}

      {stall?.canRefund && (
        <StallRefundButton detail={detail} shipmentId={stall.shipmentId} />
      )}

      {actions.canUpdateInvoice &&
        (hasManyShipments(detail)
          ? editableShipmentsOf(detail).length > 0
          : !stall?.canRefund) && <InvoiceUpdateForm detail={detail} />}

      {actions.canCancelDirectly && (
        // [주문 취소]는 위험색이 아니라 회색 글자 버튼 — 품절 대응은 정상 업무다
        <div className="mt-2 text-center">
          <PanelQuietAction onClick={() => onOpen("cancel")}>
            {status === "NEW"
              ? "판매 취소"
              : isPartlySent(detail)
                ? "남은 상품 취소"
                : "주문 취소"}
          </PanelQuietAction>
        </div>
      )}

      {status === "CONFIRMED" && (
        <PanelActions>
          {hasConfirmedClaim(detail) ? (
            <Btn
              variant="secondary"
              onClick={() => navigate(claimListPathOf(detail.orderNumber))}
            >
              반품·교환 관리에서 보기
            </Btn>
          ) : (
            <Btn
              variant="secondary"
              onClick={() => navigate("/settlement/history")}
            >
              정산 관리
            </Btn>
          )}
        </PanelActions>
      )}

      <StatusFine detail={detail} />
    </PanelCard>
  )
}

/** 시안 C7e — 소비자가 환불을 골랐을 때의 주 버튼. 주문 취소 · PG 전액 자동 환불 · 재고 복구 없음 */
function StallRefundButton(props: {
  detail: OrderDetailResponse
  /** 송장이 여러 장이면 환불을 고른 송장 — 그 송장의 상품만 환불한다 */
  shipmentId?: number
}) {
  const { detail } = props
  const refund = useRefundStallChoice()

  const handleRefund = async () => {
    if (refund.isPending) return
    const ok = await confirm({
      title: "소비자 환불을 처리할까요?",
      content: props.shipmentId
        ? "소비자가 환불을 고른 송장이에요. 처리하면 이 송장의 상품만 취소되고 PG로 자동 환불돼요. 보낸 상품이 분실돼 재고는 돌아오지 않고, 되돌릴 수 없어요."
        : "소비자가 환불을 고른 주문이에요. 처리하면 이 하위주문이 취소되고 상품과 배송비가 PG로 자동 환불돼요. 보낸 상품이 분실돼 재고는 돌아오지 않고, 되돌릴 수 없어요.",
      confirmText: "소비자 환불 처리",
    })
    if (!ok) return
    refund.mutate(
      { deliveryGroupId: detail.deliveryGroupId, shipmentId: props.shipmentId },
      { onSuccess: () => toast.success("소비자 환불을 처리했어요.") }
    )
  }

  return (
    <PanelActions>
      <Btn
        variant="primary"
        isLoading={refund.isPending}
        onClick={() => void handleRefund()}
      >
        소비자 환불 처리
      </Btn>
    </PanelActions>
  )
}

/** 패널 아래 회색 한 줄 — 시안 `.ck-fine` 문구 */
function StatusFine(props: { detail: OrderDetailResponse }) {
  const { detail } = props
  const { status, overlays, timeline } = detail
  const stall = stallOf(detail)
  const isOperator = isOperatorDelivered(timeline.deliveredSourceLabel)

  let text: ReactNode = null
  if (overlays.cancelRequested && detail.cancelRequest) {
    text = (
      <>
        출고했다면 거절하고 반품으로 안내해 주세요 · 처리하면{" "}
        {status === "NEW" ? "신규" : "상품준비중"}으로 돌아가요
      </>
    )
  } else {
    switch (status) {
      case "NEW":
        text = detail.items.some(item => item.cancelled)
          ? "취소된 항목은 준비하지 마세요"
          : "준비를 시작하면 소비자가 단순 취소할 수 없어요 · 되돌릴 수 없으니 재고를 확인한 뒤 눌러 주세요 · 시작 전 소비자 취소는 PG가 자동으로 처리해요"
        break
      case "PREPARING":
        text = detail.actions.canRegisterInvoice
          ? "송장을 등록하면 배송중으로 바뀌고, 이후 배송 추적과 배송완료 전환은 자동이에요 · 여러 건은 목록에서 입력하거나 일괄 업로드를 써요 · 소비자 취소는 닫혔고 반품으로만 가능해요"
          : null
        break
      case "SHIPPING":
        if (overlays.trackingAlert === "PICKUP_UNCONFIRMED") {
          text =
            "번호가 맞다면 택배 수거가 늦은 것일 수 있어요 · 기다리면 자동으로 갱신돼요"
        } else if (overlays.trackingAlert === "STALLED") {
          if (stall?.state === "CHOSEN" && stall.choice === "RESHIP") {
            text = "새 송장을 등록하면 배송 추적이 다시 시작돼요"
          } else if (stall?.state === "CHOSEN" && stall.choice === "REFUND") {
            text = stall.shipmentId
              ? "이 송장의 상품만 취소되고 PG가 자동으로 환불해요 · 재고는 돌아오지 않아요"
              : "주문이 취소되고 PG가 자동으로 전액 환불해요 · 재고는 돌아오지 않아요"
          } else {
            const autoConfirm = stallAutoConfirmAt(detail)
            text = (
              <>
                분실이면{" "}
                {stall?.opensAt
                  ? `${formatShortDate(parseServerDateTime(stall.opensAt))}부터`
                  : "곧"}{" "}
                소비자가 재발송 · 환불 중에 골라요 · 누락이면 택배사가
                배송완료로 처리해요
                {autoConfirm && (
                  <>
                    <br />
                    소비자가 고르지 않으면 {formatShortDate(autoConfirm)}에 자동
                    구매확정돼요(송장 등록 + {STALL_AUTO_CONFIRM_DAYS}일)
                  </>
                )}
              </>
            )
          }
        } else {
          text =
            "배송완료는 추적으로 자동 전환돼요 · 송장 수정은 배송완료 전까지"
        }
        break
      case "RETURNING":
        text = "반송 건은 송장 수정이 안 돼요 · 반송 도착도 자동으로 감지돼요"
        break
      case "DELIVERED":
        text = isOperator
          ? "운영팀이 처리한 배송완료예요 · 소비자 이의가 있으면 일정이 조정될 수 있어요"
          : "배송완료 시각은 추적으로 자동 확인됐어요 · 구매확정 · 정산의 기준이에요"
        break
      case "CONFIRMED":
        text = hasConfirmedClaim(detail)
          ? "처리는 반품·교환 관리에서 해요 · 정산은 클레임 종료 후 다시 계산돼요"
          : "확정 후에도 하자 · 오배송 · 광고와 다름 사유로 클레임이 들어올 수 있어요"
        break
      case "CANCELLED":
        text = timeline.cancelTypeLabel?.startsWith("소비자 취소")
          ? "배송비까지 PG가 자동으로 전액 환불했어요"
          : "환불은 PG가 자동으로 처리해요 · 브랜드가 할 일은 없어요"
        break
    }
  }
  if (!text) return null
  return <PanelFine>{text}</PanelFine>
}

/**
 * C2 · C2d · C2e — 송장 등록. 별도 모달로 띄우지 않고 우 레일 안에서 펼친다(이중 레이어 방지).
 * 「위와 같은 송장」을 풀면 그 상품부터 다른 송장을 적고, 채운 상품만 등록한다.
 */
function InvoiceRegisterForm(props: { detail: OrderDetailResponse }) {
  const { detail } = props
  const register = useRegisterShipments()
  const [lines, setLines] = useState<Array<InvoiceLine>>([])

  const items = unsentItemsOf(detail)
  const segments = segmentsOf(
    items.map(item => ({ itemNo: itemNoOf(detail, item), sent: null })),
    lines
  )
  const ready = segments.filter(
    segment => isInvoiceFilled(segment) && !segment.serverError
  )
  const isSplit = segments.length > 1
  const readyCount = ready.flatMap(segment => segment.itemNos).length

  const handleSubmit = () => {
    const current = toLines(segments)
    const rows = toShipmentRows(
      detail.deliveryGroupId,
      current.filter(line => !line.serverError)
    )
    if (rows.length === 0 || register.isPending) return
    register.mutate(rows, {
      onSuccess: result => {
        setLines(linesAfterRegister(current, rows, result.failures))
        if (result.failures.length < rows.length) {
          toast.success("송장을 등록했어요. 소비자에게 송장번호가 전달됐어요.")
        }
      },
    })
  }

  return (
    <InvoiceBox>
      {items.map((item, index) => {
        const itemNo = itemNoOf(detail, item)
        const segment = segments.find(line => line.itemNos.includes(itemNo))
        const isHead = segment?.itemNos[0] === itemNo
        return (
          <div
            key={item.orderProductId}
            className={cn(
              index > 0 && "mt-3 border-t border-sz-accent-100 pt-3"
            )}
          >
            {(items.length > 1 || isPartlySent(detail)) && (
              <b className="mb-1.5 block text-[12px] font-semibold text-sz-n-900">
                {itemText(item)}
              </b>
            )}
            {index > 0 && (
              <label
                className={cn(
                  "inline-flex cursor-pointer items-center gap-[7px] text-[12px] leading-none text-sz-n-700",
                  isHead && "mb-3"
                )}
              >
                <Cb
                  label={`${item.productName} 위와 같은 송장`}
                  checked={!isHead}
                  onChange={same =>
                    setLines(toggleSameInvoice(segments, itemNo, same))
                  }
                />
                위와 같은 송장
              </label>
            )}
            {isHead && segment && (
              <InvoiceFields
                value={segment}
                error={segment.serverError}
                hint={isSplit ? undefined : "공백 · 하이픈은 자동으로 지워져요"}
                onChange={patch =>
                  setLines(patchInvoice(segments, itemNo, patch))
                }
                onEnter={handleSubmit}
              />
            )}
          </div>
        )
      })}
      <div className="mt-3 flex">
        <Btn
          variant="primary"
          className={INLINE_BTN_CLASS}
          disabled={readyCount === 0}
          isLoading={register.isPending}
          onClick={handleSubmit}
        >
          {isSplit && readyCount > 0
            ? `${readyCount}개 상품 송장 등록`
            : "송장 등록"}
        </Btn>
      </div>
    </InvoiceBox>
  )
}

/**
 * 송장 수정 — 배송완료 전까지. 「택배 수거 확인 필요」면 주 액션으로 올린다(C6).
 * 배송 조회 멈춤는 분실·누락 판정에 플랫폼이 관여하지 않아 재발송 송장을 넣는 [송장 수정] 하나만 둔다(C7b).
 */
function InvoiceUpdateForm(props: { detail: OrderDetailResponse }) {
  const { detail } = props
  const update = useUpdateShipment()
  const unship = useUnshipItems()
  const [isOpen, setIsOpen] = useState(false)
  // 송장이 여러 장이면 고칠 송장을 고른다 — 서버가 `shipmentId` 없이는 받지 않는다
  const stall = stallOf(detail)
  const choices = hasManyShipments(detail) ? editableShipmentsOf(detail) : []
  const initial =
    choices.find(line => line.shipmentId === stall?.shipmentId) ??
    choices.find(line => line.status === "PICKUP_UNCONFIRMED") ??
    choices[0]
  const [target, setTarget] = useState<OrderShipment | undefined>(initial)
  const current = target ?? detail.timeline
  const [value, setValue] = useState<InvoiceValue>({
    carrier: current.carrier ?? "",
    trackingNumber: current.trackingNumber ?? "",
  })
  const [error, setError] = useState<string | null>(null)
  // 송장 한 장에 상품이 2개 이상이면 고칠 상품을 고른다(C6s) — 처음에는 모두
  const shipment =
    target ?? (detail.shipments.length === 1 ? detail.shipments[0] : undefined)
  const [excluded, setExcluded] = useState<Array<number>>([])
  const pickable = shipment && shipment.items.length > 1 ? shipment.items : []
  const pickedNos = pickable
    .map(item => item.itemNo)
    .filter(itemNo => !excluded.includes(itemNo))
  const isPart = excluded.length > 0

  const reset = (line: OrderShipment | undefined) => {
    const next = line ?? detail.timeline
    setTarget(line)
    setValue({
      carrier: next.carrier ?? "",
      trackingNumber: next.trackingNumber ?? "",
    })
    setError(null)
    setExcluded([])
  }
  const close = () => {
    setIsOpen(false)
    reset(initial)
  }
  // 택배 수거 확인 필요(C6) · 소비자가 재발송을 고름(C7d)이면 주 버튼 — 그 외는 보조
  const isPrimary =
    detail.overlays.trackingAlert === "PICKUP_UNCONFIRMED" ||
    (stall?.state === "CHOSEN" && stall.choice === "RESHIP")

  if (!isOpen) {
    return (
      <PanelActions>
        <Btn
          variant={isPrimary ? "primary" : "secondary"}
          onClick={() => {
            reset(initial)
            setIsOpen(true)
          }}
        >
          송장 수정
        </Btn>
      </PanelActions>
    )
  }

  const unchanged =
    value.carrier === current.carrier &&
    value.trackingNumber === current.trackingNumber
  const canSubmit =
    Boolean(value.carrier && value.trackingNumber) &&
    !error &&
    (pickable.length === 0 || pickedNos.length > 0)
  // 택배사가 가져가기 전이고 송장에 남는 상품이 있을 때만 — 서버는 집화 기록이 있으면 막는다
  const canUnship =
    shipment !== undefined &&
    isPart &&
    pickedNos.length > 0 &&
    UNPICKED_STATUSES.includes(shipment.status)

  const handleSubmit = () => {
    // 바꾼 것이 없으면 버튼은 켜져 있어도(10c C6) 보내지 않는다
    if (!canSubmit || unchanged || !value.carrier || update.isPending) {
      return
    }
    update.mutate(
      {
        deliveryGroupId: detail.deliveryGroupId,
        carrier: value.carrier,
        trackingNumber: value.trackingNumber,
        shipmentId: isPart ? shipment?.shipmentId : target?.shipmentId,
        itemNos: isPart ? pickedNos : undefined,
      },
      {
        onSuccess: () => {
          toast.success("송장을 수정했어요.")
          setIsOpen(false)
        },
        onError: mutationError =>
          setError(errorMessageOf(mutationError, "송장을 수정하지 못했어요.")),
      }
    )
  }

  return (
    <InvoiceBox>
      <div className="mb-2 text-[12px] font-semibold text-sz-accent-600">
        송장 수정
      </div>
      {choices.length > 0 && (
        <div className="mb-2">
          <div className={INLINE_LABEL_CLASS}>고칠 송장</div>
          {choices.map(line => (
            <label
              key={line.shipmentId}
              className="flex cursor-pointer items-start gap-2 py-1 text-[12px] text-sz-n-900"
            >
              <input
                type="radio"
                name={`shipment-${detail.deliveryGroupId}`}
                className="mt-[3px] accent-sz-accent-500"
                checked={line.shipmentId === target?.shipmentId}
                onChange={() => reset(line)}
              />
              {shipmentItemsText(line)}
            </label>
          ))}
        </div>
      )}
      {pickable.length > 0 && (
        <div className="mb-2">
          <div className={INLINE_LABEL_CLASS}>고칠 상품</div>
          {pickable.map(item => (
            <label
              key={item.itemNo}
              className="flex cursor-pointer items-center gap-2 py-1 text-[12px] text-sz-n-900"
            >
              <Cb
                label={itemText(item)}
                checked={!excluded.includes(item.itemNo)}
                onChange={checked =>
                  setExcluded(previous =>
                    checked
                      ? previous.filter(itemNo => itemNo !== item.itemNo)
                      : [...previous, item.itemNo]
                  )
                }
              />
              {itemText(item)}
            </label>
          ))}
        </div>
      )}
      <InvoiceFields
        value={value}
        error={error}
        onChange={patch => {
          setValue(previous => ({ ...previous, ...patch }))
          setError(null)
        }}
        onEnter={handleSubmit}
      />
      <div className="mt-3 flex gap-1.5">
        <Btn variant="secondary" className={INLINE_BTN_CLASS} onClick={close}>
          닫기
        </Btn>
        <Btn
          variant="primary"
          className={INLINE_BTN_CLASS}
          disabled={!canSubmit}
          isLoading={update.isPending}
          onClick={handleSubmit}
        >
          {isPart ? `${pickedNos.length}개 상품 저장` : "저장"}
        </Btn>
      </div>
      {canUnship && (
        <div className="mt-2 text-center">
          <button
            type="button"
            disabled={unship.isPending}
            onClick={() =>
              unship.mutate(
                {
                  deliveryGroupId: detail.deliveryGroupId,
                  shipmentId: shipment.shipmentId,
                  itemNos: pickedNos,
                },
                {
                  onSuccess: () =>
                    toast.success(
                      `상품 ${pickedNos.length}개를 아직 안 보낸 상품으로 되돌렸어요.`
                    ),
                }
              )
            }
            className="cursor-pointer rounded-[6px] px-1.5 py-1 text-[12px] text-sz-accent-600 underline-offset-[3px] hover:bg-sz-accent-50 hover:underline disabled:cursor-not-allowed disabled:text-sz-n-400"
          >
            아직 안 보낸 상품으로 되돌리기
          </button>
        </div>
      )}
    </InvoiceBox>
  )
}

/** 택배사가 아직 가져가지 않은 송장 상태 */
const UNPICKED_STATUSES: Array<OrderShipment["status"]> = [
  "REGISTERED",
  "PICKUP_UNCONFIRMED",
]

type InvoiceValue = Pick<InvoiceLine, "carrier" | "trackingNumber">

const INLINE_LABEL_CLASS = "mb-[3px] block text-[11px] text-sz-n-600"
const INLINE_BTN_CLASS = "h-7 flex-1 px-3 text-[11px]"

const itemText = (item: Pick<OrderItem, "productName" | "optionName">) =>
  [item.productName, item.optionName].filter(Boolean).join(" · ")

/** 시안 `.inl` — 우 레일 인라인 입력 상자 */
function InvoiceBox({ children }: { children: ReactNode }) {
  return (
    <div className="mt-3.5 rounded-[6px] border border-sz-accent-100 bg-sz-accent-50 p-3">
      {children}
    </div>
  )
}

/** 택배사 · 송장번호 칸 — 미입력은 에러 없이 버튼만 비활성이다 */
function InvoiceFields(props: {
  value: InvoiceValue
  /** 서버가 준 사유 */
  error: string | null
  hint?: string
  onChange: (patch: Partial<InvoiceValue>) => void
  onEnter: () => void
}) {
  const { value, error, hint, onChange, onEnter } = props
  const errorText = error ? invoiceErrorOf(error) : null

  return (
    <>
      <span className={INLINE_LABEL_CLASS}>택배사</span>
      <select
        aria-label="택배사"
        className="h-[30px] w-full cursor-pointer appearance-none rounded-[6px] border border-sz-n-300 bg-white px-[9px] pr-[26px] text-[12px] text-sz-n-900 outline-none focus:border-sz-accent-500 focus:ring-[3px] focus:ring-sz-accent-50"
        style={FORM_SELECT_CHEVRON_STYLE}
        value={value.carrier}
        onChange={event =>
          onChange({ carrier: event.target.value as DeliveryCarrier | "" })
        }
      >
        <option value="">선택해 주세요</option>
        {CARRIERS.map(item => (
          <option key={item.value} value={item.value}>
            {item.label}
          </option>
        ))}
      </select>
      <span className={cn(INLINE_LABEL_CLASS, "mt-2")}>송장번호</span>
      <InvoiceInput
        label="송장번호"
        placeholder="숫자만 입력"
        value={value.trackingNumber}
        invalid={Boolean(errorText)}
        onChange={trackingNumber => onChange({ trackingNumber })}
        onEnter={onEnter}
      />
      {errorText ? (
        <div
          role="alert"
          className="mt-1 text-[10px] leading-[1.5] text-sz-danger-text"
        >
          <B>{errorText.title}</B> {errorText.body}
        </div>
      ) : (
        hint && (
          <div className="mt-1 text-[10px] leading-[1.5] text-sz-n-500">
            {hint}
          </div>
        )
      )}
    </>
  )
}

/** 배송 조회 멈춤 뒤 소비자 선택이 열리기까지 — 「7일」 · 값이 없으면 「N일」 */
function useStallChoiceDays() {
  const { data: policy } = usePolicyValues()
  const days = policy?.stallConsumerChoiceDays
  return typeof days === "number" ? `${days}일` : "N일"
}

/**
 * 배송 정보(왼쪽 카드) — 송장 이후. 배송 조회 멈춤면 마지막 갱신 · 「소비자 선택」 줄을 함께 둔다(10c C7b · C7d · C7e).
 * 배송완료일시는 출처를 항상 병기한다(자동 확인 / 운영팀 처리).
 */
function ShippingBox(props: { detail: OrderDetailResponse }) {
  const { detail } = props
  const { timeline, status, overlays } = detail
  const stallChoiceDays = useStallChoiceDays()
  if (
    !timeline.trackingNumber &&
    !timeline.deliveredAt &&
    detail.shipments.length === 0
  ) {
    return null
  }
  if (hasManyShipments(detail) || detail.status === "PREPARING") {
    return <ShipmentsBox detail={detail} />
  }
  const trackingUrl = trackingUrlOf(timeline.carrier, timeline.trackingNumber)
  const isStalled = overlays.trackingAlert === "STALLED"
  const isOperator = isOperatorDelivered(timeline.deliveredSourceLabel)
  const stall = stallOf(detail)

  let choiceText: ReactNode = null
  if (isStalled || stall) {
    if (stall?.state === "CHOSEN") {
      choiceText = `${stall.choiceLabel ?? (stall.choice === "REFUND" ? "환불" : "재발송")}${
        stall.chosenAt
          ? ` · ${formatShortDateTime(stall.chosenAt)}에 골랐어요`
          : ""
      }`
    } else if (stall?.state === "OPEN") {
      choiceText = "열림 · 소비자가 재발송 · 환불 중에 고르는 중이에요"
    } else {
      choiceText = `배송 조회 멈춤 ${stallChoiceDays} 뒤 열림${
        stall?.opensAt ? ` · ${formatShortDateTime(stall.opensAt)}` : ""
      }`
    }
  }

  const isPickupUnconfirmed =
    overlays.trackingAlert === "PICKUP_UNCONFIRMED" && status === "SHIPPING"
  // 구매확정 뒤에는 도착 · 확정 시각만 남긴다(10c C10) — 클레임이 열리면 송장을 다시 보여 준다(C10b)
  const isSettled = status === "CONFIRMED" && !hasConfirmedClaim(detail)

  return (
    <DetailCard
      title="배송 정보"
      note={
        isSettled
          ? undefined
          : isStalled
            ? "배송 추적 · 멈춤"
            : "배송 추적 자동 연동"
      }
      rows
    >
      {!isSettled && timeline.carrierLabel && (
        <InfoRow label="택배사">{timeline.carrierLabel}</InfoRow>
      )}
      {!isSettled && timeline.trackingNumber && (
        <InfoRow label="송장번호">
          {formatTrackingNumber(timeline.trackingNumber)}
          {trackingUrl && (
            <a
              href={trackingUrl}
              target="_blank"
              rel="noopener noreferrer"
              className={cn(ALINK_CLASS, "ml-2")}
            >
              택배사에서 조회 ↗
            </a>
          )}
        </InfoRow>
      )}
      {isStalled && (
        <InfoRow label="마지막 갱신">
          {timeline.lastTrackingLocation &&
            `${timeline.lastTrackingLocation} · `}
          {formatShortDateTime(timeline.lastTrackingAt)} 이후 없음
        </InfoRow>
      )}
      {choiceText && (
        <InfoRow
          label="소비자 선택"
          tip="소비자가 재발송 / 환불을 선택할 수 있어요 · 결과는 처리 이력에 남아요"
        >
          {choiceText}
        </InfoRow>
      )}
      {timeline.deliveredAt && (
        <InfoRow
          label="배송완료"
          tip={
            isOperator
              ? "운영팀이 처리한 건이에요 · 소비자가 실제 수령일로 이의를 제기하면 구매확정일 · 정산 시점이 조정될 수 있어요"
              : undefined
          }
        >
          {formatShortDateTime(timeline.deliveredAt)}
          {timeline.deliveredSourceLabel &&
            ` · ${isOperator ? "운영팀 처리" : timeline.deliveredSourceLabel}`}
        </InfoRow>
      )}
      {isSettled && timeline.confirmedAt && (
        <InfoRow label="구매확정">
          {formatShortDateTime(timeline.confirmedAt)}
        </InfoRow>
      )}
      {status === "RETURNING" ? (
        <InfoRow label="반송 시작">
          {formatShortDateTime(timeline.returnDetectedAt)}
        </InfoRow>
      ) : isPickupUnconfirmed ? (
        <InfoRow label="추적">
          <span className="text-sz-warning-text">조회 안 됨</span> · 등록 후{" "}
          {formatElapsedHours(hoursSince(timeline.shippedAt) ?? 0)}
        </InfoRow>
      ) : status === "SHIPPING" && !isStalled ? (
        <InfoRow label="최근 위치">
          {timeline.lastTrackingAt
            ? [
                lastTrackingText(detail),
                formatShortDateTime(timeline.lastTrackingAt),
              ]
                .filter(Boolean)
                .join(" · ")
            : "택배 수거 전"}
        </InfoRow>
      ) : null}
    </DetailCard>
  )
}

/** 상품마다 다른 송장(10c C5s) — 송장마다 상품 · 상태 · 번호 · 위치를 나눠 적는다 */
function ShipmentsBox(props: { detail: OrderDetailResponse }) {
  const { detail } = props
  const stallChoiceDays = useStallChoiceDays()
  const waiting = detail.items.filter(
    item => !item.cancelled && !shipmentOfItem(detail, item)
  )
  return (
    <DetailCard title="배송 정보" note="배송 추적 자동 연동" rows>
      {detail.shipments.map((line, index) => {
        const trackingUrl = trackingUrlOf(line.carrier, line.trackingNumber)
        const invoice = (
          <>
            {line.carrierLabel} {formatTrackingNumber(line.trackingNumber)}
            {trackingUrl && (
              <a
                href={trackingUrl}
                target="_blank"
                rel="noopener noreferrer"
                className={cn(ALINK_CLASS, "ml-2")}
              >
                택배사에서 조회 ↗
              </a>
            )}
          </>
        )
        // 남은 상품이 있는 동안은 상품마다 한 줄이다(10b C2e)
        if (isPartlySent(detail) && !line.stall) {
          return (
            <InfoRow
              key={line.shipmentId}
              label={shipmentItemsText(line)}
              sub={
                line.deliveredAt
                  ? `배송완료 ${formatShortDateTime(line.deliveredAt)}`
                  : line.lastLocation && `최근 위치 ${line.lastLocation}`
              }
            >
              {invoice}
            </InfoRow>
          )
        }
        return (
          <div
            key={line.shipmentId}
            className={cn(
              index > 0 && "mt-1.5 border-t border-sz-n-100 pt-1.5"
            )}
          >
            <InfoRow
              label={
                <b className="font-semibold text-sz-n-900">
                  {shipmentItemsText(line)}
                </b>
              }
            >
              {line.statusLabel}
            </InfoRow>
            <InfoRow label="송장번호">{invoice}</InfoRow>
            {line.deliveredAt ? (
              <InfoRow label="배송완료">
                <span className="tabular-nums">
                  {formatShortDateTime(line.deliveredAt)}
                </span>
              </InfoRow>
            ) : (
              line.lastLocation && (
                <InfoRow label="최근 위치">{line.lastLocation}</InfoRow>
              )
            )}
            {line.stall && (
              <InfoRow label="소비자 선택">
                {line.stall.state === "CHOSEN"
                  ? `${line.stall.choiceLabel}${
                      line.stall.chosenAt
                        ? ` · ${formatShortDateTime(line.stall.chosenAt)}에 골랐어요`
                        : ""
                    }`
                  : line.stall.state === "OPEN"
                    ? "열림 · 소비자가 재발송 · 환불 중에 고르는 중이에요"
                    : `배송 조회 멈춤 ${stallChoiceDays} 뒤 열림${
                        line.stall.opensAt
                          ? ` · ${formatShortDateTime(line.stall.opensAt)}`
                          : ""
                      }`}
              </InfoRow>
            )}
          </div>
        )
      })}
      {waiting.map(item => (
        <InfoRow key={item.orderProductId} label={itemText(item)}>
          <span className="text-sz-n-500">아직 보내지 않았어요</span>
        </InfoRow>
      ))}
    </DetailCard>
  )
}

/** 처리 이력 — 최신순 · 주체 표기(시스템 / 브랜드 / 운영팀 / 소비자 / 배송 추적) */
function HistoryBox(props: { history: Array<OrderHistoryItem> }) {
  return (
    <PanelHistory
      title="처리 이력"
      items={props.history.map(item => {
        const isOperator = item.actorLabel === "운영자"
        return {
          label: [item.label, item.detail]
            .filter(Boolean)
            .join(" · ")
            .replace("운영자 처리", "운영팀 처리"),
          // 운영팀이 배송완료를 대신 적은 건은 적은 시각이다(배송완료 시각이 아니다)
          at: `${formatShortDateTime(item.occurredAt)}${
            isOperator && item.eventType === "DELIVERED" ? " 입력" : ""
          } · ${isOperator ? "운영팀" : item.actorLabel}`,
        }
      })}
    />
  )
}
