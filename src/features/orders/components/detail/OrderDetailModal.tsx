import { usePolicyValues } from "@/common/hooks/usePolicyValues"
import { confirm } from "@/common/components/ConfirmModal/confirm"
import Notice from "@/common/components/Notice/Notice"
import "dayjs/locale/ko"
import { parseServerDateTime } from "@/common/utils/formatDate"
import StatusBadge, {
  type StatusBadgeVariant,
} from "@/common/components/StatusBadge/StatusBadge"
import Btn from "@/features/contracts/components/shared/Btn"
import { FLINK_CLASS } from "@/features/contracts/components/shared/styles"
import { B, FRow, FSub } from "@/features/groupBuy/components/shared/GbParts"
import {
  ApproveCancelModal,
  DirectCancelModal,
  PrepareStartModal,
  RejectCancelModal,
} from "@/features/orders/components/modals/OrderActionModals"
import {
  Cb,
  MBox,
  MRow,
  OrderBadge,
  SelectSm,
  ShipRow,
  TrackBox,
} from "@/features/orders/components/shared/OrderParts"
import {
  CARRIERS,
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
  useUpdateShipment,
} from "@/features/orders/hooks/useOrderMutations"
import { useGetOrderDetail } from "@/features/orders/hooks/useOrderQueries"
import { errorMessageOf } from "@/features/orders/services/orderService"
import type {
  DeliveryCarrier,
  FulfillmentStatus,
  OrderDetailResponse,
  OrderHistoryItem,
  OrderShipment,
  OrderStallChoice,
} from "@/features/orders/types"
import {
  addBusinessDays,
  formatDateTime,
  formatRemainingMinutes,
  formatShortDate,
  formatShortDateTime,
  formatElapsedHours,
  formatNumber,
  formatWon,
  hoursSince,
  itemBadge,
  optionText,
  sanitizeTrackingNumber,
  formatTrackingNumber,
  statusLabelOf,
  trackingAlertLabelOf,
} from "@/features/orders/utils/view"
import { cn } from "@/lib/utils"
import { Loader2, X } from "lucide-react"
import { useCallback, useEffect, useState, type ReactNode } from "react"
import toast from "@/common/lib/toast"
import { Link, useNavigate } from "react-router-dom"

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
}) {
  const { deliveryGroupId, navigationIds, onNavigate, onClose } = props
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
      if (event.key === "Escape" && subModal === null) {
        event.preventDefault()
        onClose()
      }
    },
    [onClose, subModal]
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
              <X className="size-3.5" aria-hidden />
            </button>
          </span>
        </div>

        <div className="min-h-0 overflow-y-auto">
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
                <ShippingBox detail={detail} />
                <RecipientBox detail={detail} />
                <OrderInfoBox detail={detail} onClose={onClose} />
              </div>
              <div className="sticky top-0 flex min-w-0 flex-col gap-3">
                <StatusBox
                  key={detail.deliveryGroupId}
                  detail={detail}
                  onOpen={setSubModal}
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
              productSummary: summarizeItems(detail),
              totalQuantity: detail.items
                .filter(item => !item.cancelled)
                .reduce((sum, item) => sum + item.quantity, 0),
              refundAmount:
                detail.amounts.totalAmount - detail.amounts.cancelledAmount,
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
  line.items
    .map(item =>
      [item.productName, item.optionName].filter(Boolean).join(" · ")
    )
    .join(", ") || "취소된 상품"

function summarizeItems(detail: OrderDetailResponse) {
  const live = detail.items.filter(item => !item.cancelled)
  if (live.length === 0) {
    return "—"
  }
  return live.length === 1
    ? live[0].productName
    : `${live[0].productName} 외 ${live.length - 1}건`
}

/** 헤더 배지 — 이행 상태 + 오버레이(취소 요청 · 배송 이상). 오버레이는 상태가 아니라 덧붙는다 */
function HeaderBadges(props: { detail: OrderDetailResponse }) {
  const { detail } = props
  return (
    <>
      <OrderBadge tone={detail.statusTone}>{statusLabelOf(detail)}</OrderBadge>
      {detail.overlays.cancelRequested && (
        <StatusBadge variant="warning">취소 요청</StatusBadge>
      )}
      {detail.overlays.trackingAlert && (
        <StatusBadge
          variant={
            detail.overlays.trackingAlert === "STALLED" ? "danger" : "warning"
          }
        >
          {trackingAlertLabelOf(detail.overlays)}
        </StatusBadge>
      )}
    </>
  )
}

// ── 좌 본문 ──────────────────────────────────────────

/** C11 — 판단 근거를 한 카드에. 요청자 · 사유 · 항목 · 요청 일시 · 응답 기한 · 멈춘 발송 기한 */
function CancelRequestBox(props: { detail: OrderDetailResponse }) {
  const { detail } = props
  const request = detail.cancelRequest!
  // 멈춤 · 남은 시간은 주문(타임라인)에 있다 — 취소 요청 블록에는 없다(서버 SellerOrderDetailResponse.Timeline)
  const { shipDuePaused, shipDueRemainingMinutes } = detail.timeline
  const liveCount = detail.items.filter(item => !item.cancelled).length
  return (
    <MBox title="취소 요청" sub="소비자 요청 · 응답 필요">
      {request.requesterName && (
        <FRow label="요청자">
          {request.requesterName}
          {request.requesterIsRecipient && " (받는 사람과 동일)"}
        </FRow>
      )}
      <FRow label="사유">
        {request.reasonLabel}
        {request.reasonDetail && ` · ${request.reasonDetail}`}
      </FRow>
      <FRow label="요청 항목">
        {request.items
          .map(
            item =>
              `${item.productName}(${optionText(item.optionName)}) ${item.quantity}개`
          )
          .join(", ")}
        {" · "}
        {request.remainingItemCount === 0
          ? "전 항목"
          : `${liveCount}건 중 ${request.items.length}건`}
      </FRow>
      <FRow label="요청 일시">
        <span className="tabular-nums">
          {formatShortDateTime(request.requestedAt)}
        </span>
        <FSub>
          {request.hoursSincePrepareStart !== null
            ? `준비 시작 ${formatElapsedHours(request.hoursSincePrepareStart)} 후 접수`
            : "준비 시작 전 접수"}
        </FSub>
      </FRow>
      <FRow label="응답 기한">
        <span className="tabular-nums">
          {formatShortDateTime(request.respondDueAt ?? null)}
        </span>
        <FSub>요청일부터 2영업일 · 지나도 자동 승인되지 않아요</FSub>
      </FRow>
      {shipDuePaused && (
        <FRow label="발송 기한">
          <StatusBadge variant="neutral">멈춤</StatusBadge>
          {typeof shipDueRemainingMinutes === "number" && (
            <>
              {" "}
              남은 <B>{formatRemainingMinutes(shipDueRemainingMinutes)}</B>
            </>
          )}
          <FSub>
            취소 요청 중에는 발송 기한이 흐르지 않아요 · 거절하면 남은 시간부터
            다시 흘러요(영업일 기준)
          </FSub>
        </FRow>
      )}
    </MBox>
  )
}

function OrderInfoBox(props: {
  detail: OrderDetailResponse
  onClose: () => void
}) {
  const { detail, onClose } = props
  const navigate = useNavigate()
  return (
    <MBox title="주문 정보">
      <FRow label="주문번호">
        <span className="tabular-nums">{detail.orderNumber}</span>
        <FSub>
          하위주문 {detail.subOrderNumber} · <B>이 공구 몫만</B> 보여요
        </FSub>
      </FRow>
      <FRow label="주문 일시">
        <span className="tabular-nums">{formatDateTime(detail.orderedAt)}</span>
      </FRow>
      <FRow label="공구명">
        {detail.groupBuyName ?? "—"}{" "}
        {detail.groupBuyId !== null && (
          <button
            type="button"
            className={FLINK_CLASS}
            onClick={() => {
              onClose()
              navigate(`/group-buy/${detail.groupBuyId}`)
            }}
          >
            공구 상세
          </button>
        )}
      </FRow>
      <FRow label="결제수단">{detail.paymentMethod ?? "—"}</FRow>
    </MBox>
  )
}

/** 배송지 — 마스킹 해제. 브랜드가 실제 송장을 찍는 주체다(소비자 입력 · 브랜드는 수정 불가) */
function RecipientBox(props: { detail: OrderDetailResponse }) {
  const { recipient } = props.detail
  return (
    <MBox
      title="배송지"
      sub={
        <>
          소비자 입력 · <B>실명·연락처 전체 표기</B> · 브랜드는 수정 불가
        </>
      }
    >
      <FRow label="받는 사람">{recipient.name}</FRow>
      <FRow label="연락처">
        <span className="tabular-nums">{recipient.phone}</span>
      </FRow>
      <FRow label="주소">
        ({recipient.zipCode}) {recipient.address}
        {recipient.detailAddress && `, ${recipient.detailAddress}`}
      </FRow>
      <FRow label="배송 요청사항">
        {recipient.deliveryMemo ? (
          <B className="text-sz-warning-text">{recipient.deliveryMemo}</B>
        ) : (
          "없음"
        )}
      </FRow>
    </MBox>
  )
}

/**
 * 주문 항목 · 금액 — 취소·반품·교환은 항목 단위다. 취소 항목은 취소선(준비하지 말라는 신호),
 * 요청 대상 항목은 경고 톤. 뺀 배송비 줄은 서버가 값을 주면 붙인다(1229 AH-23).
 */
function ItemsBox(props: { detail: OrderDetailResponse }) {
  const { detail } = props
  const { amounts } = detail
  const isWholeCancelled = detail.status === "CANCELLED"
  const cancelledCount = detail.items.filter(item => item.cancelled).length
  const requestedCount = detail.items.filter(
    item => item.cancelRequested
  ).length

  return (
    <MBox
      title="주문 항목"
      sub={
        requestedCount > 0 ? (
          <>
            {detail.items.length}건 중 <B>{requestedCount}건 요청</B> · 취소는{" "}
            <B>항목 단위</B>
          </>
        ) : (
          <>
            {detail.items.length}건 · 취소·반품·교환은 <B>항목 단위</B>
          </>
        )
      }
      tight
    >
      <table className="w-full table-fixed border-collapse text-[12px]">
        <thead>
          <tr className="bg-sz-n-50 text-[11px] font-semibold text-sz-n-600">
            <td className="border-b border-sz-n-200 px-3 py-[9px]">
              상품 · 옵션
            </td>
            <td className="w-[50px] border-b border-sz-n-200 px-3 py-[9px] text-center">
              수량
            </td>
            <td className="w-[88px] border-b border-sz-n-200 px-3 py-[9px] text-center">
              공구가
            </td>
            <td className="w-[90px] border-b border-sz-n-200 px-3 py-[9px] text-center">
              금액
            </td>
            {/* 서버 문구가 「신규(준비 대기)」까지 길어진다 — 배지가 상자 밖으로 나가지 않는 폭 */}
            <td className="w-[120px] border-b border-sz-n-200 px-3 py-[9px] text-center">
              상태
            </td>
          </tr>
        </thead>
        <tbody>
          {detail.items.map((item, index) => {
            const badge = itemBadge(item, detail.statusTone)
            return (
              <tr
                key={item.orderProductId}
                className={cn(
                  item.cancelRequested && "bg-[#FDFAF4]",
                  item.cancelled && "text-sz-n-400"
                )}
              >
                <td
                  className={cn(
                    "px-3 py-[11px] align-middle",
                    index > 0 && "border-t border-sz-n-100"
                  )}
                >
                  <span
                    className={cn(
                      "block",
                      item.cancelled
                        ? "text-sz-n-400 line-through"
                        : "text-sz-n-900"
                    )}
                  >
                    {item.productName}
                  </span>
                  <div className="mt-0.5 text-[11px] text-sz-n-500">
                    옵션: {optionText(item.optionName)}
                    {item.cancelRequested && (
                      <>
                        {" "}
                        · <B className="text-sz-warning-text">취소 요청 대상</B>
                      </>
                    )}
                    {!item.cancelRequested &&
                      !item.cancelled &&
                      detail.overlays.cancelRequested && (
                        <>
                          {" "}
                          ·{" "}
                          <span className="text-sz-n-600">
                            취소 요청 처리 대기
                          </span>
                        </>
                      )}
                  </div>
                </td>
                {[item.quantity, item.price, item.amount].map(
                  (value, cellIndex) => (
                    <td
                      key={cellIndex}
                      className={cn(
                        "px-3 py-[11px] text-center align-middle tabular-nums",
                        index > 0 && "border-t border-sz-n-100"
                      )}
                    >
                      {formatNumber(value)}
                    </td>
                  )
                )}
                <td
                  className={cn(
                    "px-3 py-[11px] text-center align-middle",
                    index > 0 && "border-t border-sz-n-100"
                  )}
                >
                  <StatusBadge variant={badge.variant}>
                    {badge.label}
                  </StatusBadge>
                </td>
              </tr>
            )
          })}
        </tbody>
      </table>

      {/* 결제 금액 명세 — 디자인시스템 v1.3 `.calc`의 선 · 색(n-100 선 · 총계 위 1.5px n-300 · 16px/600). 행 간격은 시안(5px · 11-21 사용자 결정) */}
      <div className="mt-3 border-t border-sz-n-200 pt-3 [&>div:first-child]:border-t-0">
        <SumRow
          label="상품 금액"
          value={formatWon(amounts.productTotal)}
          muted={isWholeCancelled}
        />
        {amounts.cancelRequestedAmount !== null && (
          <SumRow
            label="취소 요청분"
            note={`${requestedCount}개 항목`}
            value={formatWon(amounts.cancelRequestedAmount)}
            tone="warn"
          />
        )}
        {!isWholeCancelled && amounts.cancelledAmount > 0 && (
          <SumRow
            label="취소 환불액"
            note={`${cancelledCount}개 항목`}
            value={`− ${formatWon(amounts.cancelledAmount)}`}
            tone="minus"
          />
        )}
        <SumRow
          label="배송비"
          value={
            amounts.deliveryFee === 0 ? (
              <>
                0원{" "}
                <span className="text-[11px] text-sz-n-500">· 무료배송</span>
              </>
            ) : (
              formatWon(amounts.deliveryFee)
            )
          }
          muted={isWholeCancelled}
        />
        {isWholeCancelled && (
          <SumRow
            label="전액 환불"
            note="배송비 포함"
            value={`− ${formatWon(amounts.totalAmount)}`}
            tone="minus"
          />
        )}
        <div className="mt-1.5 flex justify-between border-t-[1.5px] border-sz-n-300 pt-2.5 text-[16px] font-semibold text-sz-n-900">
          <span>
            {isWholeCancelled || amounts.cancelledAmount > 0
              ? "실 결제 금액"
              : "총 결제 금액"}
          </span>
          <span className="tabular-nums">
            {formatWon(
              isWholeCancelled
                ? 0
                : amounts.totalAmount - amounts.cancelledAmount
            )}
          </span>
        </div>
      </div>
    </MBox>
  )
}

function SumRow(props: {
  label: string
  note?: string
  value: ReactNode
  tone?: "warn" | "minus"
  muted?: boolean
}) {
  const { label, note, value, tone, muted = false } = props
  return (
    <div
      className={cn(
        "flex justify-between border-t border-sz-n-100 py-[5px] text-[12px]",
        tone === "warn" && "text-sz-warning-text"
      )}
    >
      <span className={tone === "warn" ? undefined : "text-sz-n-600"}>
        {label}
        {note && <span className="ml-1 text-[11px] text-sz-n-500">{note}</span>}
      </span>
      <span
        className={cn(
          "tabular-nums",
          muted
            ? "text-sz-n-400"
            : tone === "warn"
              ? undefined
              : "text-sz-n-900"
        )}
      >
        {value}
      </span>
    </div>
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

interface PanelHead {
  chip?: { label: string; variant: StatusBadgeVariant }
  title: string
  sub?: ReactNode
}

/** 상태 문장 — 시안 `.ck-st`(칩 · 16px 제목 · 12px 보조 줄) */
function panelHeadOf(detail: OrderDetailResponse): PanelHead {
  const { status, timeline, overlays, cancelRequest } = detail
  const stall = stallOf(detail)

  if (overlays.cancelRequested && cancelRequest) {
    return {
      chip: { label: "취소 요청", variant: "warning" },
      title: "취소 요청에 답해 주세요",
      sub: `응답 기한 ${formatShortDateTime(cancelRequest.respondDueAt ?? null)}${
        timeline.shipDuePaused ? " · 발송 기한 멈춤" : ""
      }`,
    }
  }

  const overdueChip = overlays.shipOverdue
    ? { label: "발송 기한 지남", variant: "danger" as const }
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
        title: "송장을 등록해 주세요",
        sub: overlays.shipOverdue
          ? overdueSub()
          : detail.shippedItemCount > 0
            ? `상품 ${detail.itemCount}개 중 ${detail.shippedItemCount}개 보냄 · 발송 기한 ${dueText(timeline.shipDueAt)}`
            : `발송 기한 ${dueText(timeline.shipDueAt)} · 준비 시작 후 ${formatElapsedHours(
                hoursSince(timeline.prepareStartedAt) ?? 0
              )}`,
      }
    case "SHIPPING":
      if (overlays.trackingAlert === "PICKUP_UNCONFIRMED") {
        return {
          chip: { label: "택배 수거 확인 필요", variant: "warning" },
          title: "송장번호를 확인해 주세요",
          sub: `등록 후 ${formatElapsedHours(hoursSince(timeline.shippedAt) ?? 0)} · 택배사 조회 안 됨`,
        }
      }
      if (overlays.trackingAlert === "STALLED") {
        const chip = { label: "배송 조회 멈춤", variant: "danger" as const }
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
          ? `${[timeline.lastTrackingLocation, timeline.lastTrackingDescription]
              .filter(Boolean)
              .join(" ")}${
              timeline.lastTrackingLocation ? " · " : ""
            }${formatShortDateTime(timeline.lastTrackingAt)} 갱신`
          : "택배사가 아직 가져가지 않았어요",
      }
    case "RETURNING":
      return {
        chip: { label: "반송 중", variant: "danger" },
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
      return {
        title: "정산 대상이에요",
        sub: "공구 종료 후 한 번에 정산돼요",
      }
    case "CANCELLED":
      return {
        title: "취소된 주문이에요",
        sub: `${formatShortDateTime(timeline.cancelledAt)} ${timeline.cancelTypeLabel ?? ""}`.trim(),
      }
  }
}

type StepState = "done" | "current" | "todo"

/** 진행 단계 — 시안 `.ck-steps`(완료 초록 점 · 지금 인디고 · 남은 회색 테두리) */
function stepsOf(
  detail: OrderDetailResponse
): Array<{ label: string; value: string; state: StepState }> {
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
  const stateOf = (index: number): StepState =>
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
      value: timeline.shippedAt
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
              : "배송완료 + 7일",
      state: stateOf(4),
    },
  ]
}

function Steps(props: { detail: OrderDetailResponse }) {
  return (
    <ol className="mt-3.5 flex flex-col gap-0.5">
      {stepsOf(props.detail).map(step => (
        <li
          key={step.label}
          className={cn(
            "relative flex justify-between gap-2 py-1 pl-5 text-[12px]",
            step.state === "done" && "text-sz-n-700",
            step.state === "current" && "font-semibold text-sz-accent-600",
            step.state === "todo" && "text-sz-n-500"
          )}
        >
          <span
            aria-hidden
            className={cn(
              "absolute left-0.5 top-2.5 size-[9px] rounded-full border-[1.5px]",
              step.state === "done" &&
                "border-sz-success-text bg-sz-success-text",
              step.state === "current" &&
                "border-sz-accent-500 bg-sz-accent-500",
              step.state === "todo" && "border-sz-n-300 bg-white"
            )}
          />
          {step.label}
          <span className="text-right text-[11px] font-normal tabular-nums">
            {step.value}
          </span>
        </li>
      ))}
    </ol>
  )
}

function StatusBox(props: {
  detail: OrderDetailResponse
  onOpen: (modal: SubModal) => void
}) {
  const { detail, onOpen } = props
  const { status, actions } = detail
  const head = panelHeadOf(detail)
  const stall = stallOf(detail)

  return (
    <div className="rounded-[8px] border border-sz-n-200 bg-white px-[18px] py-4">
      <div className="flex flex-col items-start gap-1">
        {head.chip && (
          <StatusBadge variant={head.chip.variant}>
            {head.chip.label}
          </StatusBadge>
        )}
        <b className="mt-1 text-[16px] font-semibold text-sz-n-900">
          {head.title}
        </b>
        {head.sub && (
          <span className="text-[12px] text-sz-n-600">{head.sub}</span>
        )}
      </div>

      <Steps detail={detail} />

      {status === "CANCELLED" && <CancelledMeta detail={detail} />}

      {actions.canPrepareStart && (
        <div className="mt-3.5 flex flex-col gap-2">
          <Btn variant="primary" onClick={() => onOpen("prepare")}>
            준비 시작
          </Btn>
        </div>
      )}

      {actions.canDecideCancelRequest && (
        <div className="mt-3.5 flex flex-col gap-2">
          <Btn variant="primary" onClick={() => onOpen("approve")}>
            취소 요청 승인
          </Btn>
          <Btn variant="secondary" onClick={() => onOpen("reject")}>
            취소 요청 거절
          </Btn>
        </div>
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
          <Btn
            variant="ghost"
            className="w-full"
            onClick={() => onOpen("cancel")}
          >
            {status === "NEW" ? "판매 취소" : "주문 취소"}
          </Btn>
        </div>
      )}

      <PanelFine detail={detail} />
    </div>
  )
}

/** 취소 주문의 남은 기록 — 주체 · 사유 · 환불 */
function CancelledMeta(props: { detail: OrderDetailResponse }) {
  const { timeline } = props.detail
  return (
    <div className="mt-3 border-t border-sz-n-100 pt-1">
      <MRow label="취소 주체">{timeline.cancelTypeLabel ?? "—"}</MRow>
      {timeline.cancelReasonLabel && (
        <MRow label="취소 사유">{timeline.cancelReasonLabel}</MRow>
      )}
      <MRow label="환불">전액 · PG 자동</MRow>
    </div>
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
    <div className="mt-3.5 flex flex-col gap-2">
      <Btn
        variant="primary"
        isLoading={refund.isPending}
        onClick={() => void handleRefund()}
      >
        소비자 환불 처리
      </Btn>
    </div>
  )
}

/** 패널 아래 회색 한 줄 — 시안 `.ck-fine` 문구 */
function PanelFine(props: { detail: OrderDetailResponse }) {
  const { detail } = props
  const { status, overlays, timeline } = detail
  const stall = stallOf(detail)
  const isOperator = isOperatorDelivered(timeline.deliveredSourceLabel)

  let text: ReactNode = null
  if (overlays.cancelRequested && detail.cancelRequest) {
    text = (
      <>
        출고했다면 거절하고 반품으로 안내해 주세요 · 처리하면{" "}
        {status === "NEW" ? "신규" : "상품준비중"}으로 돌아가요 · 기한이 지나도
        자동 승인되지 않아요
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
        text =
          "반송 건은 송장을 수정할 수 없어요 · 반송 완료도 자동으로 감지되고 이 주문으로는 다시 보내지 않아요"
        break
      case "DELIVERED":
        text = isOperator
          ? "운영팀이 처리한 배송완료예요 · 소비자 이의가 있으면 일정이 조정될 수 있어요"
          : "배송완료 시각은 추적으로 자동 확인됐어요 · 구매확정 · 정산의 기준이에요"
        break
      case "CONFIRMED":
        text = (
          <>
            <Link to="/settlement/history" className={FLINK_CLASS}>
              정산 관리 ↗
            </Link>
            <br />
            확정 후에도 하자 · 오배송 · 광고와 다름 사유로 클레임이 들어올 수
            있어요
          </>
        )
        break
      case "CANCELLED":
        text = timeline.cancelTypeLabel?.startsWith("소비자 취소")
          ? "배송비까지 PG가 자동으로 전액 환불했어요"
          : "환불은 PG가 자동으로 처리해요 · 브랜드가 할 일은 없어요"
        break
    }
  }
  if (!text) return null
  return (
    <div className="mt-2.5 text-[11px] leading-[1.6] text-sz-n-500">{text}</div>
  )
}

/** C2 · C3 — 송장 등록. 별도 모달로 띄우지 않고 우 레일 안에서 펼친다(이중 레이어 방지) */
function InvoiceRegisterForm(props: { detail: OrderDetailResponse }) {
  const { detail } = props
  const register = useRegisterShipments()
  // 먼저 보낸 상품은 뺀다 — 여기서 등록하면 아직 보내지 않은 상품이 모두 이 송장으로 나간다
  const shippedIds = new Set(
    detail.shipments.flatMap(line =>
      line.items.map(item => item.orderProductId)
    )
  )
  const [carrier, setCarrier] = useState<DeliveryCarrier | "">("")
  const [trackingNumber, setTrackingNumber] = useState("")
  const [error, setError] = useState<string | null>(null)

  const handleSubmit = () => {
    if (!carrier || !trackingNumber) {
      return
    }
    register.mutate(
      [{ deliveryGroupId: detail.deliveryGroupId, carrier, trackingNumber }],
      {
        onSuccess: result => {
          const skipped = result.skipped.find(
            row => row.deliveryGroupId === detail.deliveryGroupId
          )
          if (skipped) {
            setError(skipped.message)
            return
          }
          toast.success("송장을 등록했어요. 소비자에게 송장번호가 전달됐어요.")
        },
      }
    )
  }

  return (
    <InlineInvoice
      title="송장 등록"
      carrier={carrier}
      trackingNumber={trackingNumber}
      error={error}
      hint="공백 · 하이픈은 자동으로 지워져요"
      isLoading={register.isPending}
      submitLabel="송장 등록"
      products={detail.items
        .filter(item => !item.cancelled && !shippedIds.has(item.orderProductId))
        .map(item =>
          [item.productName, item.optionName].filter(Boolean).join(" · ")
        )}
      onCarrierChange={value => {
        setCarrier(value)
        setError(null)
      }}
      onTrackingChange={value => {
        setTrackingNumber(value)
        setError(null)
      }}
      onCancel={() => {
        setCarrier("")
        setTrackingNumber("")
        setError(null)
      }}
      onSubmit={handleSubmit}
    />
  )
}

/**
 * 송장 수정 — 배송완료 전까지. 「택배 수거 확인 필요」면 주 액션으로 올린다(C6).
 * 배송 조회 멈춤는 분실·누락 판정에 플랫폼이 관여하지 않아 재발송 송장을 넣는 [송장 수정] 하나만 둔다(C7b).
 */
function InvoiceUpdateForm(props: { detail: OrderDetailResponse }) {
  const { detail } = props
  const update = useUpdateShipment()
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
  const [carrier, setCarrier] = useState<DeliveryCarrier | "">(
    current.carrier ?? ""
  )
  const [trackingNumber, setTrackingNumber] = useState(
    current.trackingNumber ?? ""
  )
  const [error, setError] = useState<string | null>(null)
  const reset = (line: OrderShipment | undefined) => {
    const value = line ?? detail.timeline
    setTarget(line)
    setCarrier(value.carrier ?? "")
    setTrackingNumber(value.trackingNumber ?? "")
    setError(null)
  }
  // 택배 수거 확인 필요(C6) · 소비자가 재발송을 고름(C7d)이면 주 버튼 — 그 외는 보조
  const isPrimary =
    detail.overlays.trackingAlert === "PICKUP_UNCONFIRMED" ||
    (stall?.state === "CHOSEN" && stall.choice === "RESHIP")

  if (!isOpen) {
    return (
      <div className="mt-3.5 flex flex-col gap-2">
        <Btn
          variant={isPrimary ? "primary" : "secondary"}
          onClick={() => {
            reset(initial)
            setIsOpen(true)
          }}
        >
          송장 수정
        </Btn>
      </div>
    )
  }

  const unchanged =
    carrier === current.carrier && trackingNumber === current.trackingNumber

  return (
    <InlineInvoice
      title="송장 수정"
      carrier={carrier}
      trackingNumber={trackingNumber}
      error={error}
      hint="수정 이력이 남고 소비자에게 새 송장번호가 전달돼요"
      isLoading={update.isPending}
      submitLabel="저장"
      submitDisabled={unchanged}
      header={
        choices.length > 0 && (
          <>
            <div className="mb-1.5 text-[11px] text-sz-n-600">고칠 송장</div>
            <div className="mb-2 flex flex-col gap-1.5">
              {choices.map(line => (
                <label
                  key={line.shipmentId}
                  className="flex cursor-pointer items-start gap-[7px] text-[12px] text-sz-n-900"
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
          </>
        )
      }
      onCarrierChange={value => {
        setCarrier(value)
        setError(null)
      }}
      onTrackingChange={value => {
        setTrackingNumber(value)
        setError(null)
      }}
      onCancel={() => {
        setIsOpen(false)
        reset(initial)
      }}
      onSubmit={() => {
        if (!carrier || !trackingNumber) {
          return
        }
        update.mutate(
          {
            deliveryGroupId: detail.deliveryGroupId,
            carrier,
            trackingNumber,
            shipmentId: target?.shipmentId,
          },
          {
            onSuccess: () => {
              toast.success("송장을 수정했어요.")
              setIsOpen(false)
            },
            onError: mutationError =>
              setError(
                errorMessageOf(mutationError, "송장을 수정하지 못했어요.")
              ),
          }
        )
      }}
    />
  )
}

/** 시안 `.inl` — 우 레일 인라인 입력(택배사 · 송장번호). 미입력은 에러 없이 버튼 비활성 */
function InlineInvoice(props: {
  title: string
  carrier: DeliveryCarrier | ""
  trackingNumber: string
  error: string | null
  hint: string
  isLoading: boolean
  submitLabel: string
  submitDisabled?: boolean
  /** 함께 나가는 상품 이름 — 2개 이상이면 둘째부터 「위와 같은 송장」(10b C2c). 따로 보내기는 서버 대기(AH-15) */
  products?: Array<string>
  /** 제목 아래 — 고칠 송장 고르기 */
  header?: ReactNode
  onCarrierChange: (value: DeliveryCarrier | "") => void
  onTrackingChange: (value: string) => void
  onCancel: () => void
  onSubmit: () => void
}) {
  const {
    title,
    carrier,
    trackingNumber,
    error,
    hint,
    isLoading,
    submitLabel,
    submitDisabled = false,
    products = [],
    header,
    onCarrierChange,
    onTrackingChange,
    onCancel,
    onSubmit,
  } = props

  return (
    <div className="mt-3 rounded-[6px] border border-sz-accent-100 bg-sz-accent-50 p-3">
      <div className="mb-2 text-[12px] font-semibold text-sz-accent-600">
        {title}
      </div>
      {header}
      {products.length > 1 && (
        <b className="mb-1.5 block text-[12px] font-semibold text-sz-n-900">
          {products[0]}
        </b>
      )}
      <label className="mb-[3px] block text-[11px] text-sz-n-600">택배사</label>
      <SelectSm
        aria-label="택배사"
        className="w-full"
        value={carrier}
        onChange={event =>
          onCarrierChange(event.target.value as DeliveryCarrier | "")
        }
      >
        <option value="">선택해 주세요</option>
        {CARRIERS.map(item => (
          <option key={item.value} value={item.value}>
            {item.label}
          </option>
        ))}
      </SelectSm>
      <label className="mb-[3px] mt-2 block text-[11px] text-sz-n-600">
        송장번호
      </label>
      <input
        aria-label="송장번호"
        inputMode="numeric"
        placeholder="숫자만 입력"
        value={trackingNumber}
        onChange={event =>
          onTrackingChange(sanitizeTrackingNumber(event.target.value))
        }
        onKeyDown={event => {
          if (event.key === "Enter") {
            onSubmit()
          }
        }}
        className={cn(
          "h-8 w-full rounded-[6px] border bg-white px-[9px] text-[13px] tabular-nums text-sz-n-900 outline-none placeholder:text-sz-n-400 focus:ring-[3px] focus:ring-sz-accent-50",
          error
            ? "border-sz-danger-text"
            : "border-sz-n-300 focus:border-sz-accent-500"
        )}
      />
      {error ? (
        <div
          role="alert"
          className="mt-1 text-[10px] leading-[1.5] text-sz-danger-text"
        >
          {error}
        </div>
      ) : (
        <div className="mt-1 text-[10px] leading-[1.5] text-sz-n-500">
          {hint}
        </div>
      )}
      {products.slice(1).map((name, index) => (
        <div
          key={`${name}-${index}`}
          className="mt-3 border-t border-sz-accent-100 pt-3"
        >
          <b className="mb-1.5 block text-[12px] font-semibold text-sz-n-900">
            {name}
          </b>
          <span
            className="inline-flex items-center gap-[7px] text-[11px] text-sz-n-700"
            title="한 주문의 상품은 같은 송장으로 등록돼요"
          >
            <Cb
              label={`${name} 위와 같은 송장`}
              checked
              disabled
              onChange={() => undefined}
            />
            위와 같은 송장
          </span>
        </div>
      ))}
      <div className="mt-3 flex gap-1.5">
        <Btn variant="ghost" className="h-7 flex-1 px-3" onClick={onCancel}>
          닫기
        </Btn>
        <Btn
          variant="primary"
          className="h-7 flex-1 px-3"
          disabled={
            !carrier || !trackingNumber || Boolean(error) || submitDisabled
          }
          isLoading={isLoading}
          onClick={onSubmit}
        >
          {submitLabel}
        </Btn>
      </div>
    </div>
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

  return (
    <MBox
      title="배송 정보"
      sub={isStalled ? "배송 추적 · 멈춤" : "배송 추적 자동 연동"}
      tight
    >
      {timeline.carrierLabel && (
        <ShipRow label="택배사">{timeline.carrierLabel}</ShipRow>
      )}
      {timeline.trackingNumber && (
        <ShipRow label="송장번호">
          <span className="tabular-nums">
            {formatTrackingNumber(timeline.trackingNumber)}
          </span>
          {trackingUrl && (
            <>
              {" "}
              <a
                href={trackingUrl}
                target="_blank"
                rel="noopener noreferrer"
                className={FLINK_CLASS}
              >
                택배사에서 조회 ↗
              </a>
            </>
          )}
        </ShipRow>
      )}
      {isStalled && (
        <ShipRow label="마지막 갱신">
          {timeline.lastTrackingLocation &&
            `${timeline.lastTrackingLocation} · `}
          <span className="tabular-nums">
            {formatShortDateTime(timeline.lastTrackingAt)}
          </span>{" "}
          이후 없음
        </ShipRow>
      )}
      {choiceText && (
        <ShipRow label="소비자 선택">
          <span
            className={cn(
              stall?.state === "CHOSEN" && "font-medium text-sz-n-900"
            )}
          >
            {choiceText}
          </span>
        </ShipRow>
      )}
      {timeline.deliveredAt && (
        <ShipRow label="배송완료">
          <span className="tabular-nums">
            {formatDateTime(timeline.deliveredAt)}
          </span>{" "}
          {timeline.deliveredSourceLabel && (
            <span
              className={cn(
                "text-[11px]",
                isOperator ? "text-sz-warning-text" : "text-sz-n-500"
              )}
            >
              ({isOperator ? "운영팀 처리" : timeline.deliveredSourceLabel})
            </span>
          )}
        </ShipRow>
      )}
      {status === "RETURNING" ? (
        <TrackBox
          danger
          title="반송 처리"
          meta={`${formatDateTime(timeline.returnDetectedAt)} 감지 · 반송 배송중`}
        />
      ) : overlays.trackingAlert === "PICKUP_UNCONFIRMED" ? (
        <Notice tone="warn" className="mt-3">
          <B>등록 후 24시간이 지났지만 택배사 조회가 되지 않아요.</B> 송장번호를
          확인해 주세요.
        </Notice>
      ) : status === "SHIPPING" && !isStalled ? (
        <TrackBox
          title="배송중"
          meta={
            timeline.lastTrackingAt
              ? `${formatDateTime(timeline.lastTrackingAt)} 갱신`
              : "택배 수거 전 · 배송 기록이 아직 없어요"
          }
        />
      ) : null}
    </MBox>
  )
}

/** 상품마다 다른 송장(10c C5s) — 송장마다 상품 · 상태 · 번호 · 위치를 나눠 적는다 */
function ShipmentsBox(props: { detail: OrderDetailResponse }) {
  const { detail } = props
  const stallChoiceDays = useStallChoiceDays()
  const shippedIds = new Set(
    detail.shipments.flatMap(line =>
      line.items.map(item => item.orderProductId)
    )
  )
  const waiting = detail.items.filter(
    item => !item.cancelled && !shippedIds.has(item.orderProductId)
  )
  return (
    <MBox title="배송 정보" sub="배송 추적 자동 연동" tight>
      {detail.shipments.map((line, index) => {
        const trackingUrl = trackingUrlOf(line.carrier, line.trackingNumber)
        return (
          <div
            key={line.shipmentId}
            className={cn(
              index > 0 && "mt-1.5 border-t border-sz-n-100 pt-1.5"
            )}
          >
            <ShipRow
              label={
                <b className="font-semibold text-sz-n-900">
                  {shipmentItemsText(line)}
                </b>
              }
            >
              {line.statusLabel}
            </ShipRow>
            <ShipRow label="송장번호">
              {line.carrierLabel}{" "}
              <span className="tabular-nums">
                {formatTrackingNumber(line.trackingNumber)}
              </span>
              {trackingUrl && (
                <>
                  {" "}
                  <a
                    href={trackingUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className={FLINK_CLASS}
                  >
                    택배사에서 조회 ↗
                  </a>
                </>
              )}
            </ShipRow>
            {line.deliveredAt ? (
              <ShipRow label="배송완료">
                <span className="tabular-nums">
                  {formatShortDateTime(line.deliveredAt)}
                </span>
              </ShipRow>
            ) : (
              line.lastLocation && (
                <ShipRow label="최근 위치">{line.lastLocation}</ShipRow>
              )
            )}
            {line.stall && (
              <ShipRow label="소비자 선택">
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
              </ShipRow>
            )}
          </div>
        )
      })}
      {waiting.length > 0 && (
        <div className="mt-1.5 border-t border-sz-n-100 pt-1.5">
          <ShipRow
            label={
              <b className="font-semibold text-sz-n-900">
                {waiting
                  .map(item =>
                    [item.productName, item.optionName]
                      .filter(Boolean)
                      .join(" · ")
                  )
                  .join(", ")}
              </b>
            }
          >
            아직 보내지 않았어요
          </ShipRow>
        </div>
      )}
    </MBox>
  )
}

const HISTORY_DOT: Record<string, string> = {
  PAID: "bg-sz-success-text",
  DELIVERED: "bg-sz-success-text",
  PURCHASE_CONFIRMED: "bg-sz-success-text",
  REFUND_EXECUTED: "bg-sz-success-text",
  PREPARE_STARTED: "bg-sz-info-text",
  INVOICE_REGISTERED: "bg-sz-info-text",
  INVOICE_UPDATED: "bg-sz-info-text",
  PICKUP_UNCONFIRMED: "bg-sz-warning-text",
  CANCEL_REQUESTED: "bg-sz-warning-text",
  CANCEL_REQUEST_APPROVED: "bg-sz-warning-text",
  CANCEL_REQUEST_REJECTED: "bg-sz-warning-text",
  CANCELLED_BY_CONSUMER: "bg-sz-warning-text",
  CANCELLED_BY_SELLER: "bg-sz-warning-text",
  TRACKING_STALLED: "bg-sz-danger-text",
  RETURN_DETECTED: "bg-sz-danger-text",
  RETURN_COMPLETED: "bg-sz-danger-text",
}

/** 처리 이력 — 최신순 · 주체 표기(시스템 / 브랜드 / 운영자 / 소비자 / 배송 추적) */
function HistoryBox(props: { history: Array<OrderHistoryItem> }) {
  return (
    <MBox title="처리 이력" tight>
      {props.history.length === 0 ? (
        <div className="py-2 text-[12px] text-sz-n-500">이력이 없어요.</div>
      ) : (
        props.history.map((item, index) => (
          <div
            key={`${item.eventType}-${index}`}
            className="flex gap-2.5 py-[9px]"
          >
            <span
              className={cn(
                "mt-1.5 size-[7px] shrink-0 rounded-full",
                HISTORY_DOT[item.eventType] ?? "bg-sz-n-300"
              )}
            />
            <div className="min-w-0">
              <div className="text-[12px] break-keep [overflow-wrap:anywhere] text-sz-n-900">
                {item.label}
                {item.detail && (
                  <span className="text-sz-n-600"> · {item.detail}</span>
                )}
              </div>
              <div className="truncate text-[11px] tabular-nums text-sz-n-500">
                {formatDateTime(item.occurredAt)} ·{" "}
                {item.actorLabel === "운영자" ? "운영팀" : item.actorLabel}
              </div>
            </div>
          </div>
        ))
      )}
    </MBox>
  )
}
