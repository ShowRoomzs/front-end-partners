import type { ContractListItem } from "@/features/contracts/types"
import { formatMonthDayTime } from "@/features/contracts/utils/datetime"
import { holdShortLabel } from "@/features/suspension"
import { parseServerDateTime } from "@/common/utils/formatDate"

/**
 * 목록 「다음 할 일」(시안 08 A1 · 요청서 AK-21) — 내가 움직여야 하면 경고색(`urgent`), 아니면 회색.
 * 서버는 판정(`deadline`)만 주고 글은 화면이 고른다. 기한을 모르는 행은 상태로만 말한다.
 *
 * 정지 보류(시안 15 S4)는 여기서 말한다 — 검토 · 서명 중이면 「검토 보류」 「성립 보류」,
 * 내 정지로 못 고치는 초안 · 반려 건은 할 수 있는 일만 회색으로. 공구 생성 대기는 그대로 둔다.
 */
export function nextActionOf(record: ContractListItem): {
  text: string
  urgent: boolean
} {
  const { status, deadline, sanctionHold: hold } = record
  if (hold) {
    if (status === "REVIEW_PENDING" || status === "SIGNING") {
      return { text: holdShortLabel(hold), urgent: true }
    }
    if (status === "REVIEW_REJECTED") {
      return { text: "정지 해제 후 수정", urgent: false }
    }
    if (status === "DRAFT") {
      return { text: "보기 · 삭제만", urgent: false }
    }
  }
  switch (status) {
    case "DRAFT":
      return { text: "이어 작성", urgent: false }
    case "REVIEW_PENDING":
      return { text: "운영팀 검토 중", urgent: false }
    case "REVIEW_REJECTED":
      return { text: "수정 후 다시 요청", urgent: true }
    case "SIGNING":
      if (deadline?.type === "MY_SIGNED") {
        return { text: "내 서명 완료", urgent: false }
      }
      return deadline?.deadlineAt
        ? {
            text: `서명 ${formatMonthDayTime(deadline.deadlineAt)}`,
            urgent: true,
          }
        : { text: "서명 대기", urgent: false }
    case "CONCLUSION_PENDING":
      return { text: "양측 서명 완료", urgent: false }
    case "CONCLUDED":
      // 해지 요청 중이면 원고료 안내보다 먼저(AK-129)
      if (record.terminationRequested) {
        return { text: "해지 요청 검토 중", urgent: false }
      }
      return deadline?.deadlineAt
        ? {
            text: `원고료(고정 지급) ${parseServerDateTime(deadline.deadlineAt).format("MM.DD")}까지`,
            urgent: false,
          }
        : { text: "서명 완료", urgent: false }
    case "EXPIRED":
      return { text: "기한 지남", urgent: false }
    default:
      return { text: "—", urgent: false }
  }
}
