import type { StatusBadgeVariant } from "@/common/components/StatusBadge/StatusBadge"
import type {
  InquiryAnswerStatus,
  InquiryExposureStatus,
} from "@/features/productInquiry/types"

/**
 * 상태 배지 색 (§23-1) — 어드민 §18과 같은 매핑이다.
 *
 * - 답변 대기 = 정보(진행 중). 브랜드가 답할 차례지만 아직 문제가 생긴 건 아니다 —
 *   지연 관리는 목록 정렬(답변 기한 순)과 툴바 건수가 맡는다.
 * - 답변 완료 = 중립(종료)
 * - 삭제 요청 = 경고(운영자 검토 대기 — 결과에 따라 게시물이 내려간다)
 * - 삭제 = 위험. "종료는 중립"의 의도적 예외다 — 소비자 노출이 실제로 막힌 상태는
 *   목록에서 즉시 눈에 띄어야 한다.
 *
 * 문구는 `inquiryStatusLabel`이 정한다.
 */
export function getInquiryStatusVariant(
  status: InquiryAnswerStatus,
  exposureStatus: InquiryExposureStatus
): StatusBadgeVariant {
  if (exposureStatus === "DELETED") {
    return "danger"
  }

  if (exposureStatus === "DELETE_REQUESTED") {
    return "warning"
  }

  return status === "ANSWERED" ? "neutral" : "info"
}

/** 답변 축 이름(AK-51) — 서버 라벨은 붙여 쓴 「답변대기」라 화면에서 맞춘다 */
export const ANSWER_STATUS_LABEL: Record<InquiryAnswerStatus, string> = {
  WAITING: "답변 대기",
  ANSWERED: "답변 완료",
}

/** 배지 글자 — 서버는 「삭제요청」도 붙여 쓴다. 모르는 값은 서버 라벨 그대로 */
export function inquiryStatusLabel(
  status: InquiryAnswerStatus,
  exposureStatus: InquiryExposureStatus,
  serverLabel: string
): string {
  if (exposureStatus === "DELETE_REQUESTED") return "삭제 요청"
  return exposureStatus === "NORMAL"
    ? (ANSWER_STATUS_LABEL[status] ?? serverLabel)
    : serverLabel
}
