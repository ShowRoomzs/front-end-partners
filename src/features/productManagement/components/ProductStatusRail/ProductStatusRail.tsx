import { formatDateTimeShort } from "@/common/utils/formatDate"
import {
  DisplayStatusBadge,
  GroupBuyStatusBadge,
} from "@/features/productManagement/components/StatusBadge/StatusBadge"
import type {
  ProductDetailResponse,
  ProductHideReasonType,
  ProductHistoryItem,
} from "@/features/productManagement/services/productService"
import { getHideReasonLabel } from "@/features/productManagement/utils/productPermission"
import { cn } from "@/lib/utils"

function Card(props: {
  title: string
  note?: string
  tone?: "default" | "danger" | "neutral"
  children: React.ReactNode
}) {
  const { title, note, tone = "default", children } = props

  return (
    <section className="overflow-hidden rounded-[8px] border border-sz-n-200 bg-white">
      <div className="flex items-center justify-between border-b border-sz-n-200 bg-sz-n-50 px-4 py-3.5">
        <h2
          className={cn(
            "flex items-center gap-1.5 text-[13px] font-semibold",
            tone === "danger" ? "text-sz-danger-text" : "text-sz-n-900",
            tone === "neutral" && "text-sz-n-700"
          )}
        >
          {tone === "danger" && <span>⚠</span>}
          {tone === "neutral" && <span>ⓘ</span>}
          {title}
        </h2>
        {note && <span className="text-[11px] text-sz-n-500">{note}</span>}
      </div>
      <div className="px-4 py-4">{children}</div>
    </section>
  )
}

const DOT_CLASS: Record<string, string> = {
  accent: "bg-sz-accent-500",
  success: "bg-sz-success-text",
  muted: "bg-sz-n-500",
  warn: "bg-sz-warning-text",
}

function historyTone(item: ProductHistoryItem) {
  if (item.historyType === "HIDDEN" || item.historyType === "HIDE_REQUESTED") {
    return "muted"
  }
  if (item.historyType === "PENDING_REVIEW") {
    return "warn"
  }
  if (
    item.historyType === "REDISPLAYED" ||
    item.historyType === "PRODUCT_CREATED"
  ) {
    return "success"
  }
  return "accent"
}

/**
 * 처리한 사람 표시 — 운영팀 담당자 이름 · 이메일은 보이지 않고 「운영팀」으로(04 rev.34 ②).
 * 서버는 미진열(HIDDEN)엔 운영자 이메일, 그 밖엔 「{이름} 운영자」를 준다. 브랜드 쪽 이름은 그대로 둔다.
 */
function displayActor(name: string | null, isAdminAction: boolean) {
  if (!name) return isAdminAction ? "운영팀" : null
  if (isAdminAction || name.includes("@") || name.endsWith("운영자")) {
    return "운영팀"
  }
  return name
}

interface HideReasonView {
  reasonType: ProductHideReasonType
  detail: string | null
  at: string | null
  actor: string | null
}

/**
 * 미진열 사유를 뽑아낸다.
 *
 * ⚠️ 서버의 `latestHideInfo`는 **displayStatus가 HIDDEN일 때만** 채워진다
 * (ProductProcessingHistoryService.getLatestHideInfo). 브랜드 요청으로 내려간
 * HIDE_REQUEST 상태에서는 항상 null이라, 그 경우엔 처리 이력에서 직접 찾아야 한다.
 */
function resolveHideReason(
  detail: ProductDetailResponse
): HideReasonView | null {
  if (
    detail.displayStatus !== "HIDDEN" &&
    detail.displayStatus !== "HIDE_REQUEST"
  ) {
    // 재검토 대기는 "브랜드의 정보 수정"이 트리거라 새로 지적된 사유가 없다(§11-11)
    return null
  }

  if (detail.latestHideInfo) {
    const info = detail.latestHideInfo
    return {
      reasonType: info.hideReasonType,
      detail: info.hideDetail,
      at: info.hiddenAt,
      actor: displayActor(
        info.processorName,
        info.hideReasonType !== "BRAND_REQUEST"
      ),
    }
  }

  const fromHistory = (detail.processingHistory ?? []).find(
    item =>
      item.historyType === "HIDE_REQUESTED" || item.historyType === "HIDDEN"
  )
  if (!fromHistory) {
    return null
  }

  return {
    reasonType: fromHistory.hideReason?.reasonType ?? "BRAND_REQUEST",
    detail: fromHistory.hideReason?.detail ?? null,
    at: fromHistory.createdAt,
    actor: displayActor(
      fromHistory.processorName,
      fromHistory.historyType === "HIDDEN"
    ),
  }
}

interface ProductStatusRailProps {
  detail: ProductDetailResponse
}

/**
 * 수정 화면 우측 레일 — 미진열 사유 + 상태 관리 + 처리 이력.
 *
 * ⚠️ **액션 버튼이 없다.** 진열 상태 전환은 운영자 전용 권한이라 브랜드 화면에는
 * 조회만 노출한다(§11-2·§11-12). 어드민 상세와 구성은 같되 버튼만 빠진 형태다.
 * 사유 패널이 맨 위인 것도 시안 그대로다 — 브랜드가 가장 먼저 봐야 할 정보다.
 */
export default function ProductStatusRail({ detail }: ProductStatusRailProps) {
  const history = detail.processingHistory ?? []
  const hideReason = resolveHideReason(detail)
  const isBrandRequest = hideReason?.reasonType === "BRAND_REQUEST"

  return (
    // 폭은 부모 격자의 300px 컬럼이 정한다
    <div className="flex flex-col gap-4">
      {hideReason && (
        <Card title="미진열 사유" tone={isBrandRequest ? "neutral" : "danger"}>
          <div className="mb-3">
            <div className="mb-1 text-[11px] text-sz-n-500">사유</div>
            <div className="text-[12px] font-medium text-sz-n-900">
              {getHideReasonLabel(hideReason.reasonType)}
            </div>
          </div>
          {hideReason.detail && (
            <div className="mb-3">
              <div className="mb-1 text-[11px] text-sz-n-500">상세 내용</div>
              <div className="rounded-[6px] border border-sz-n-200 bg-sz-n-50 px-3 py-[9px] text-[11px] leading-[1.7] text-sz-n-600">
                {hideReason.detail}
              </div>
            </div>
          )}
          <div className="text-[11px] text-sz-n-500">
            {[formatDateTimeShort(hideReason.at), hideReason.actor]
              .filter(Boolean)
              .join(" · ")}
          </div>
        </Card>
      )}

      <Card title="상태 관리">
        <div className="flex items-center justify-between gap-2.5 border-b border-sz-n-100 pb-3">
          <span className="shrink-0 text-[12px] text-sz-n-500">진열 상태</span>
          <DisplayStatusBadge status={detail.displayStatus} />
        </div>
        <div className="flex items-center justify-between gap-2.5 pt-3">
          <span className="shrink-0 text-[12px] text-sz-n-500">공구 상태</span>
          <GroupBuyStatusBadge status={detail.groupBuyStatus} />
        </div>
      </Card>

      <Card title="처리 이력" note="최신순">
        {history.length === 0 ? (
          <p className="text-[12px] text-sz-n-500">처리 이력이 없어요</p>
        ) : (
          <div>
            {history.map(item => (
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
                  {/* title은 서버가 historyType.description으로 채워 내려준다 */}
                  <div className="text-[12px] text-sz-n-900">{item.title}</div>
                  <div className="text-[11px] text-sz-n-500">
                    {[
                      formatDateTimeShort(item.createdAt),
                      displayActor(
                        item.processorName,
                        item.historyType === "HIDDEN"
                      ),
                    ]
                      .filter(Boolean)
                      .join(" · ")}
                  </div>
                  {item.hideReason && (
                    <div className="mt-1.5 rounded-[6px] border border-sz-n-200 bg-sz-n-50 px-3 py-[9px] text-[11px] leading-[1.7] text-sz-n-600">
                      <b className="font-semibold text-sz-n-700">사유</b> —{" "}
                      {item.hideReason.reasonDescription}
                      {item.hideReason.detail && ` · ${item.hideReason.detail}`}
                    </div>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
      </Card>
    </div>
  )
}
