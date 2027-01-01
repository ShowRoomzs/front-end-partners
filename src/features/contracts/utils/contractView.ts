import type { PanelStepState } from "@/common/components/DetailLayout/DetailLayout"
import type { ContractDetailResponse } from "@/features/contracts/types"
import {
  formatMonthDay,
  formatMonthDayTime,
} from "@/features/contracts/utils/datetime"

/**
 * 상세 화면 14종의 분기(설계서 4-5). 상태 하나에 서명 조합·지급 여부를 곱해 화면을 고른다.
 * **버튼은 여기서 정하지 않는다** — `permissions`가 정한다. 이 값은 패널 문장·단계·
 * 안내 문구처럼 레이아웃과 문구만 고른다.
 */
export type ContractViewState =
  | "draft" // B1·B2·B3·B2a — 작성 폼
  | "reviewPending" // B3c
  | "reviewRejected" // B3d
  | "signingNone" // B4 — 양측 미서명
  | "signingMine" // B4a — 내 서명 완료 · 상대 대기
  | "signingTheirs" // B4c — 상대 서명 완료 · 내 서명 필요
  | "conclusionPending" // B4b
  | "concludedNoFee" // B5 — 원고료(고정 지급) 0원
  | "concludedPaid" // B5a — 지급 완료 기록됨
  | "concludedFeeDue" // B5b — 브랜드가 직접 지급(지급 여부는 모른다)
  | "declined" // B6
  | "expired" // B7
  | "canceled" // B8
  | "terminated" // B9 — 성립 뒤 · 공구 오픈 전 해지(기-05)

export function deriveContractView(
  detail: ContractDetailResponse
): ContractViewState {
  const { status, signature, fixedFee, history } = detail

  switch (status) {
    case "DRAFT":
      return "draft"
    case "REVIEW_PENDING":
      return "reviewPending"
    case "REVIEW_REJECTED":
      return "reviewRejected"
    case "SIGNING":
      if (signature.brandSignedAt && signature.creatorSignedAt) {
        // 양측 서명이 다 찼는데 아직 상태가 넘어가지 않은 찰나 — 공구 생성 대기로 그린다
        return "conclusionPending"
      }
      if (signature.brandSignedAt) {
        return "signingMine"
      }
      if (signature.creatorSignedAt) {
        return "signingTheirs"
      }
      return "signingNone"
    case "CONCLUSION_PENDING":
      return "conclusionPending"
    case "CONCLUDED":
      if (!fixedFee.amount) {
        return "concludedNoFee"
      }
      // 지급 여부를 주는 값은 없다(플랫폼이 확인하지 않는다) — 옛 계약의 지급 기록은 이력에만 남아 있다
      return history.some(entry => entry.eventType === "FIXED_FEE_PAID")
        ? "concludedPaid"
        : "concludedFeeDue"
    case "DECLINED":
      return "declined"
    case "EXPIRED":
      return "expired"
    case "CANCELED":
      return "canceled"
    case "TERMINATED":
      return "terminated"
  }
}

export const CLOSED_VIEWS: ReadonlyArray<ContractViewState> = [
  "declined",
  "expired",
  "canceled",
  "terminated",
]

export const CONCLUDED_VIEWS: ReadonlyArray<ContractViewState> = [
  "concludedNoFee",
  "concludedPaid",
  "concludedFeeDue",
]

export const SIGNING_VIEWS: ReadonlyArray<ContractViewState> = [
  "signingNone",
  "signingMine",
  "signingTheirs",
  "conclusionPending",
]

/**
 * 오른쪽 패널의 단계 4개(시안 08 `.ck-steps`) — 운영팀 검토 · 서명 요청 · 양측 서명 · 공구 생성.
 * 종결은 멈춘 단계를 회색으로 남기고 그 뒤는 「—」. 날짜는 서버 값에서만 뽑는다.
 */
export function buildPanelSteps(
  view: ContractViewState,
  detail: ContractDetailResponse
): Array<{ label: string; meta: string; state: PanelStepState }> {
  const { review, signature, closure } = detail
  const reviewDone = {
    label: "운영팀 검토",
    meta: formatMonthDay(review.approvedAt),
    state: "done" as const,
  }
  const requestDone = {
    label: "서명 요청",
    meta: formatMonthDay(signature.requestedAt),
    state: "done" as const,
  }
  const signed = {
    label: "양측 서명",
    meta: formatMonthDay(signedAt(detail)),
    state: "done" as const,
  }
  const todo = (label: string, meta = "—") => ({
    label,
    meta,
    state: "todo" as const,
  })

  switch (view) {
    case "draft":
      return []
    case "reviewPending":
      return [
        {
          label: "운영팀 검토",
          meta: `${formatMonthDay(review.requestedAt)} 제출 · 확인 중`,
          state: "current",
        },
        todo("서명 요청", "통과 시 양측 발송"),
        todo("양측 서명"),
        todo("공구 생성"),
      ]
    case "reviewRejected":
      return [
        {
          label: "운영팀 검토",
          meta: `${formatMonthDay(review.rejectedAt)} 반려`,
          state: "current",
        },
        todo("서명 요청"),
        todo("양측 서명"),
        todo("공구 생성"),
      ]
    case "signingNone":
    case "signingMine":
    case "signingTheirs":
      return [
        reviewDone,
        requestDone,
        {
          label: "양측 서명",
          meta: view === "signingNone" ? "0 / 2" : "1 / 2",
          state: "current",
        },
        todo("공구 생성", "성립 후"),
      ]
    case "conclusionPending":
      return [
        reviewDone,
        requestDone,
        signed,
        { label: "공구 생성", meta: "확인 중", state: "current" },
      ]
    case "concludedNoFee":
    case "concludedPaid":
    case "concludedFeeDue":
      return [
        reviewDone,
        requestDone,
        signed,
        {
          label: "공구 생성",
          meta: formatMonthDay(detail.concludedAt),
          state: "done",
        },
        // 해지 요청 중(B5r · AK-129) — 처리되거나 반려되면 이 단계가 사라진다
        ...(detail.terminationRequest?.status === "PENDING"
          ? [
              {
                label: "해지 요청 검토 중",
                meta: formatMonthDay(detail.terminationRequest.requestedAt),
                state: "current" as const,
              },
            ]
          : []),
      ]
    case "declined":
    case "expired":
    case "canceled":
      return [
        reviewDone,
        requestDone,
        {
          label: "양측 서명",
          meta:
            view === "declined"
              ? `${formatMonthDay(closure.closedAt)} 거절`
              : view === "expired"
                ? `${formatMonthDay(signature.deadlineAt)} 기한 지남`
                : `${formatMonthDay(closure.closedAt)} 취소`,
          state: "stopped",
        },
        todo("공구 생성"),
      ]
    case "terminated": {
      const request = handledTermination(detail)
      return [
        reviewDone,
        signed,
        // 요청 없이 운영팀이 직권으로 해지했으면 이 줄이 없다
        ...(request
          ? [
              {
                label: "해지 요청",
                meta: formatMonthDay(request.requestedAt),
                state: "done" as const,
              },
            ]
          : []),
        {
          label: "해지 처리",
          meta: formatMonthDay(closure.closedAt),
          state: "stopped",
        },
      ]
    }
  }
}

/** 해지로 이어진 요청 — 반려 · 철회된 옛 요청 뒤에 운영팀이 직권으로 해지했으면 없다 */
export function handledTermination(detail: ContractDetailResponse) {
  const request = detail.terminationRequest
  return request &&
    request.status !== "REJECTED" &&
    request.status !== "WITHDRAWN"
    ? request
    : null
}

/** 계약 성립(양측 서명) 시각 — 옛 계약은 `establishedAt`이 비어 늦은 쪽 서명 시각으로 본다 */
export function signedAt(detail: ContractDetailResponse): string | null {
  if (detail.establishedAt) return detail.establishedAt
  const { brandSignedAt, creatorSignedAt } = detail.signature
  if (!brandSignedAt || !creatorSignedAt) return null
  return brandSignedAt > creatorSignedAt ? brandSignedAt : creatorSignedAt
}

/** 상세 머리 둘째 줄(시안 `.page-d`) — 「상대 · 계약번호 · 날짜 사건」 */
export function headerMeta(
  detail: ContractDetailResponse,
  view: ContractViewState
): string {
  const { review, signature, closure } = detail
  const event = (() => {
    switch (view) {
      case "declined":
        return `${formatMonthDay(closure.closedAt)} 거절`
      case "expired":
        return `${formatMonthDay(closure.closedAt)} 만료`
      case "canceled":
        return `${formatMonthDay(closure.closedAt)} 취소`
      case "terminated":
        return `${formatMonthDay(closure.closedAt)} 해지`
      case "concludedNoFee":
      case "concludedFeeDue":
      case "concludedPaid":
        // 게시물 공개가 지급 시점이면 그날도 적는다
        return view === "concludedFeeDue" &&
          detail.fixedFee.trigger === "POST_REGISTERED" &&
          detail.fixedFee.paymentBaseDate
          ? `${formatMonthDay(signedAt(detail) ?? detail.concludedAt)} 계약 성립 · 게시물 공개 ${formatMonthDay(detail.fixedFee.paymentBaseDate)}`
          : `${formatMonthDayTime(signedAt(detail) ?? detail.concludedAt)} 계약 성립`
      case "conclusionPending":
        return `${formatMonthDayTime(signedAt(detail))} 양측 서명`
      case "reviewRejected":
        return `${formatMonthDayTime(review.rejectedAt)} 반려`
      case "signingNone":
      case "signingMine":
      case "signingTheirs":
        return `${formatMonthDayTime(signature.requestedAt)} 서명 요청`
      default:
        return review.requestedAt
          ? `${formatMonthDayTime(review.requestedAt)} 검토 요청`
          : null
    }
  })()
  return [detail.counterparty.showroomName, detail.contractNumber, event]
    .filter(Boolean)
    .join(" · ")
}
