import {
  K3Group,
  K3Plain,
  K3Row,
} from "@/common/components/DetailLayout/DetailLayout"
import { reviewRejectReasonLabel } from "@/features/contracts/constants/labels"
import type { ContractDetailResponse } from "@/features/contracts/types"
import {
  CONCLUDED_VIEWS,
  handledTermination,
  type ContractViewState,
} from "@/features/contracts/utils/contractView"
import { formatMonthDayTime } from "@/features/contracts/utils/datetime"

interface ReasonCardProps {
  detail: ContractDetailResponse
  view: ContractViewState
  brandName: string
}

/**
 * 왼쪽 맨 위 사유 카드 — 반려(B3d)는 운영팀 사유, 거절(B6)은 상대가 적은 사유, 취소(B8)는 운영팀 기록,
 * 해지 요청 중(B5r)은 브랜드가 보낸 요청, 해지(B9)는 브랜드가 보낸 해지 요청의 사유(요청 없이 직권 해지면 운영팀 기록).
 * 만료는 사유가 없어 카드를 그리지 않는다.
 */
export default function ReasonCard(props: ReasonCardProps) {
  const reason = readReason(props)
  if (!reason) {
    return null
  }
  return (
    <K3Plain>
      <K3Group title={reason.title} note={reason.note}>
        {reason.requester && <K3Row label="요청">{reason.requester}</K3Row>}
        <K3Row label={reason.requester ? "사유" : "사유 구분"}>
          {reason.label ?? "—"}
        </K3Row>
        {/* 해지 요청 카드는 메모가 없으면 줄을 만들지 않는다(AK-129) */}
        {(reason.memo || !reason.requester) && (
          <K3Row label="메모">
            {reason.memo ? (
              <span className="whitespace-pre-line">{reason.memo}</span>
            ) : (
              <span className="font-normal text-sz-n-500">없음</span>
            )}
          </K3Row>
        )}
      </K3Group>
    </K3Plain>
  )
}

function readReason({ detail, view, brandName }: ReasonCardProps): {
  title: string
  note: string
  /** 해지 요청 중(B5r)만 — 「○○ 브랜드 · 08.09 10:20」 */
  requester?: string
  label: string | null
  memo: string | null
} | null {
  const { closure, review } = detail
  const label = closure.reasonLabel ?? closure.reasonCode
  // 해지 요청 중(B5r · AK-129) — 처리되거나 반려되면 카드가 사라진다
  if (
    CONCLUDED_VIEWS.includes(view) &&
    detail.terminationRequest?.status === "PENDING"
  ) {
    const request = detail.terminationRequest
    return {
      title: "해지 요청",
      note: "운영팀 검토 중",
      requester: `${brandName} · ${formatMonthDayTime(request.requestedAt)}`,
      label: request.reasonLabel,
      memo: request.memo,
    }
  }
  switch (view) {
    case "reviewRejected":
      return {
        title: "반려 사유",
        note: `운영팀 · ${formatMonthDayTime(review.rejectedAt)}`,
        label: reviewRejectReasonLabel(review.rejectReason?.code),
        memo: review.rejectReason?.detail ?? null,
      }
    case "declined":
      return {
        title: "거절 사유",
        note: `${detail.counterparty.showroomName ?? "인플루언서"} · ${formatMonthDayTime(closure.closedAt)}`,
        label,
        memo: closure.memo,
      }
    case "canceled":
      return {
        title: "취소 사유",
        note: `운영팀 기록 · ${formatMonthDayTime(closure.closedAt)}`,
        label,
        memo: closure.memo,
      }
    case "terminated": {
      const request = handledTermination(detail)
      return request
        ? {
            title: "해지 사유",
            note: `${brandName} 요청 · ${formatMonthDayTime(request.requestedAt)}`,
            label: request.reasonLabel,
            memo: request.memo,
          }
        : {
            title: "해지 사유",
            note: `운영팀 · ${formatMonthDayTime(closure.closedAt)}`,
            label,
            memo: closure.memo,
          }
    }
    default:
      return null
  }
}
