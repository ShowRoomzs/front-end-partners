import { operatorThreadPath } from "@/features/connections/utils/operatorRequest"
import { formatDateTimeShort } from "@/common/utils/formatDate"
import BoldText from "@/features/productManagement/components/BoldText/BoldText"
import { RailCard } from "@/features/productManagement/components/ProductStatusRail/RailCard"
import {
  DisplayStatusBadge,
  GroupBuyStatusBadge,
} from "@/features/productManagement/components/StatusBadge/StatusBadge"
import type {
  ProductDetailResponse,
  ProductHistoryItem,
} from "@/features/productManagement/services/productService"
import {
  displayActor,
  type HideReasonView,
} from "@/features/productManagement/utils/hideReason"
import { getHideReasonLabel } from "@/features/productManagement/utils/productPermission"
import { cn } from "@/lib/utils"

const DOT_CLASS: Record<string, string> = {
  plain: "bg-sz-n-500",
  success: "bg-sz-success-text",
  muted: "bg-sz-n-500",
  warn: "bg-sz-warning-text",
}

/**
 * 미진열 상품의 정보를 고쳐 재검토 대기가 된 줄(시안 04 B14 · B15).
 * 서버는 「재검토 대기」 이력을 따로 쌓지 않고 정보 수정 · 재고 변경 이력에 바뀐 진열 상태로 남긴다
 * (ProductService.updateProduct). `PENDING_REVIEW` 유형은 예전에 쌓인 이력이다.
 */
const movedToReview = (item: ProductHistoryItem) =>
  item.historyType === "PENDING_REVIEW" ||
  (item.newDisplayStatus === "PENDING_REVIEW" &&
    item.previousDisplayStatus !== "PENDING_REVIEW")

function historyTitle(item: ProductHistoryItem) {
  const stock =
    item.historyType === "STOCK_UPDATED" && item.stockQuantity != null
      ? `(${item.stockQuantity.toLocaleString()})`
      : ""
  if (!movedToReview(item)) return `${item.title}${stock}`
  return item.historyType === "STOCK_UPDATED"
    ? `${item.title}${stock} · 재검토 대기로 전환`
    : "브랜드가 상품 정보 수정(재검토 대기로 전환)"
}

function historyTone(item: ProductHistoryItem) {
  if (
    item.historyType === "HIDDEN" ||
    item.historyType === "HIDE_KEPT" ||
    item.historyType === "HIDE_REQUESTED"
  ) {
    return "muted"
  }
  if (movedToReview(item)) {
    return "warn"
  }
  if (
    item.historyType === "REDISPLAYED" ||
    item.historyType === "PRODUCT_CREATED"
  ) {
    return "success"
  }
  return "plain"
}

interface ProductStatusCardProps {
  detail: ProductDetailResponse
  hideReason: HideReasonView | null
  /** 상태 설명 — `**` 안은 굵게 */
  description: string | null
}

/**
 * 시안 04 오른쪽 「상태」 카드 — 진열 · 공구 상태, 미진열 사유, 상태 설명.
 *
 * ⚠️ **액션 버튼이 없다.** 진열 상태 전환은 운영자 전용 권한이라 브랜드 화면에는
 * 조회만 노출한다(§11-2·§11-12).
 */
export function ProductStatusCard(props: ProductStatusCardProps) {
  const { detail, hideReason, description } = props
  return (
    <RailCard title="상태">
      <div className="p-4">
        <div className="flex items-center justify-between gap-2.5 border-b border-sz-n-100 pb-3">
          <span className="shrink-0 text-[12px] text-sz-n-500">진열 상태</span>
          <DisplayStatusBadge status={detail.displayStatus} />
        </div>
        <div className="flex items-center justify-between gap-2.5 pt-3">
          <span className="shrink-0 text-[12px] text-sz-n-500">공구 상태</span>
          <GroupBuyStatusBadge status={detail.groupBuyStatus} />
        </div>
      </div>

      {hideReason && (
        <div className="border-t border-sz-n-100 px-4 py-3">
          <div className="mb-2 text-[11px] font-semibold text-sz-n-700">
            미진열 사유
          </div>
          <div className="mb-3">
            <div className="mb-1 text-[11px] text-sz-n-500">사유</div>
            <div className="text-[12px] font-medium text-sz-n-900">
              {getHideReasonLabel(hideReason.reasonType)}
            </div>
          </div>
          {hideReason.detail && (
            <div>
              <div className="mb-1 text-[11px] text-sz-n-500">상세 내용</div>
              <div className="rounded-[6px] border border-sz-n-200 bg-sz-n-50 px-3 py-2.5 text-[12px] leading-[1.65] whitespace-pre-wrap text-sz-n-700">
                {hideReason.detail}
              </div>
            </div>
          )}
          <div className="mt-2 text-[11px] text-sz-n-500">
            {[formatDateTimeShort(hideReason.at), hideReason.actor]
              .filter(Boolean)
              .join(" · ")}
          </div>
        </div>
      )}

      {description && (
        <p className="border-t border-sz-n-100 px-4 py-3 text-[11px] leading-[1.7] text-sz-n-600">
          <BoldText
            text={description}
            links={{
              "연결·소통의 SHOWROOMZ 운영팀 스레드": operatorThreadPath(
                detail.displayStatus === "DISPLAY"
                  ? "PRODUCT_STOP_SALE"
                  : "PRODUCT_RELIST",
                { id: detail.productId, name: detail.name }
              ),
            }}
          />
        </p>
      )}
    </RailCard>
  )
}

/** 시안 04 「처리 이력 · 최신순」 */
export function ProductHistoryCard(props: {
  history: Array<ProductHistoryItem>
  /** 위 상태 카드에 이미 보이는 상세 내용 — 이력에서 되풀이하지 않는다 */
  shownReasonDetail?: string | null
}) {
  const { history, shownReasonDetail } = props
  return (
    <RailCard title="처리 이력" note="· 최신순">
      <div className="px-4 pt-2 pb-3">
        {history.length === 0 ? (
          <p className="py-2 text-[12px] text-sz-n-500">처리 이력이 없어요</p>
        ) : (
          history.map(item => {
            const reason = item.hideReason
            return (
              <div
                key={item.historyId}
                className="flex gap-2.5 border-b border-sz-n-100 py-[9px] last:border-b-0"
              >
                <span
                  className={cn(
                    "mt-[6px] h-[7px] w-[7px] shrink-0 rounded-full",
                    DOT_CLASS[historyTone(item)]
                  )}
                />
                <div className="min-w-0">
                  <div className="text-[12px] text-sz-n-900">
                    {historyTitle(item)}
                    {reason && ` — 사유: ${reason.reasonDescription}`}
                  </div>
                  <div className="text-[11px] text-sz-n-500">
                    {[
                      formatDateTimeShort(item.createdAt),
                      displayActor(
                        item.processorName,
                        item.historyType === "HIDDEN" ||
                          item.historyType === "HIDE_KEPT"
                      ),
                    ]
                      .filter(Boolean)
                      .join(" · ")}
                  </div>
                  {reason?.detail && reason.detail !== shownReasonDetail && (
                    <div className="mt-1.5 rounded-[6px] bg-sz-n-50 px-2.5 py-2 text-[11px] leading-[1.6] text-sz-n-600">
                      {reason.detail}
                    </div>
                  )}
                </div>
              </div>
            )
          })
        )}
      </div>
    </RailCard>
  )
}
