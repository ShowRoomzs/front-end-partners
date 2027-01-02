import { formatDateTimeShort } from "@/common/utils/formatDate"
import { ACTOR_LABEL, EVENT_LABEL } from "@/features/contracts/constants/labels"
import type {
  ContractEventType,
  ContractHistoryEntry,
} from "@/features/contracts/types"
import { formatMonthDayTime } from "@/features/contracts/utils/datetime"
import { formatKRW } from "@/features/contracts/utils/format"

/**
 * 서버 이력 → 상세 패널 「이력」(시안 08 `.ck-hist` · 최신순) — 왼쪽 사건 · 오른쪽 「날짜 · 주체」 한 줄.
 *
 * 브랜드·인플루언서는 표시명 스냅샷을, 운영자·시스템은 호칭을 쓴다(§25-10).
 */
export function toHistoryItems(
  history: Array<ContractHistoryEntry>,
  signature: { brandSignedAt: string | null; creatorSignedAt: string | null },
  fixedFeeAmount: number | null = null,
  isSigning = false,
  /** 공구가 열린 기록 — 계약 이력에는 쌓이지 않아 공구 상세에서 읽는다(시안 08 B5b) */
  opened: { label: string; occurredAt: string } | null = null
): Array<{ label: string; at: string }> {
  // 서버 정렬에 기대지 않는다 — 스튜디오 응답은 최신순, 셀러 응답은 오래된순으로 온다
  const entries = newestFirst(withCurrentSignatures(history, signature)).filter(
    entry => !HIDDEN_EVENTS.has(entry.eventType)
  )
  const openedIndex = opened
    ? entries.findIndex(entry => entry.occurredAt <= opened.occurredAt)
    : -1
  const items = entries.map(entry => {
    const label =
      entry.eventType === "FIXED_FEE_PAID" && fixedFeeAmount
        ? `원고료(고정 지급) ${formatKRW(fixedFeeAmount)} 지급 완료 기록 · 브랜드 직접 지급`
        : (!isSigning && AFTER_SIGNING_LABEL[entry.eventType]) ||
          (EVENT_LABEL[entry.eventType] ?? entry.eventType)
    const detail = DETAIL_HIDDEN_EVENTS.has(entry.eventType)
      ? null
      : humanizeHistoryDetail(entry.detail)
    const text = detail ? `${label} · ${detail}` : label
    const actor =
      // 성립은 운영팀이 전자계약 서비스에서 확인한 서명 시각이다(시안 B5 · B9)
      entry.eventType === "ESTABLISHED"
        ? "전자계약 확인"
        : (entry.actorDisplayName ?? ACTOR_LABEL[entry.actorType])
    return {
      // 시안 B8 「계약 취소 · 조건 재협의 필요 · 상대 통지」 · B9 「해지 처리 · 상대 통지」
      label:
        entry.eventType === "CANCELED" || entry.eventType === "TERMINATED"
          ? `${text} · 상대 통지`
          : text,
      at: `${formatMonthDayTime(entry.occurredAt)} · ${actor}`,
    }
  })
  if (opened) {
    items.splice(openedIndex < 0 ? items.length : openedIndex, 0, {
      label: opened.label,
      at: `${formatMonthDayTime(opened.occurredAt)} · ${ACTOR_LABEL.SYSTEM}`,
    })
  }
  return items
}

/** 서명 대기(B4 ~ B4c)가 지난 계약은 검토 통과 · 서명 요청 줄을 짧게 적는다(B5 ~ B8) */
const AFTER_SIGNING_LABEL: Partial<Record<ContractEventType, string>> = {
  REVIEW_APPROVED: "운영팀 검토 통과",
  SIGNATURE_SENT: "양측에 전자서명 요청 발송",
}

/**
 * 서버 `detail`을 붙이지 않는 이벤트 — 반려 사유는 왼쪽 카드가, 만료 이유는 문구가 이미 말하고,
 * 검토 요청에는 확인한 경고 코드(W1…)가 그대로 온다.
 */
const DETAIL_HIDDEN_EVENTS = new Set<string>([
  "REVIEW_REJECTED",
  "REVIEW_REQUESTED",
  "EXPIRED",
])

/**
 * 어드민이 운영하며 남기는 장부성 이벤트 — 시안 이력(B3c~B8)에 한 번도 나오지 않고,
 * 같은 사실을 「브랜드 서명 완료」·「체결완료」 같은 이벤트가 이미 말한다.
 */
const HIDDEN_EVENTS = new Set<string>([
  "SIGNATURE_UPDATED",
  "BOTH_SIGNED_CONFIRMED",
  "CONTRACT_PDF_GENERATED",
  "DOCUMENT_UPLOADED",
  "DOCUMENT_DELETED",
  // 「공구 생성 · PDF · 인증서 업로드」(CONCLUDED)와 같은 순간이다
  "GROUP_BUY_CREATED",
])

/**
 * 서명 기록 정리 — 어드민이 서명 현황을 정정(체크 해제·일시 수정)해도 서버는 이전 「서명 완료」
 * 이벤트를 지우지 않는다. 지금 서명 칸이 비어 있는 쪽의 기록은 빼고, 여러 번이면 마지막 하나만 둔다.
 */
function withCurrentSignatures<T extends { eventType: string | null }>(
  history: Array<T>,
  signature: { brandSignedAt: string | null; creatorSignedAt: string | null }
) {
  const lastIndex = (type: string) =>
    history.map(entry => entry.eventType).lastIndexOf(type)
  const keep = {
    BRAND_SIGNED: signature.brandSignedAt ? lastIndex("BRAND_SIGNED") : -1,
    CREATOR_SIGNED: signature.creatorSignedAt
      ? lastIndex("CREATOR_SIGNED")
      : -1,
  }
  return history.filter((entry, index) =>
    entry.eventType === "BRAND_SIGNED" || entry.eventType === "CREATOR_SIGNED"
      ? keep[entry.eventType] === index
      : true
  )
}

/** 이력 상세 문자열에 서버 시각(ISO)·null이 그대로 섞여 오면 화면 표기로 바꾼다 */
const ISO_IN_TEXT =
  /\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(?::\d{2}(?:\.\d+)?)?(?:Z|[+-]\d{2}:?\d{2})?/g

export function humanizeHistoryDetail(detail: string | null) {
  return detail
    ? detail
        .replace(ISO_IN_TEXT, match => formatDateTimeShort(match))
        // 「브랜드 서명: null → …」처럼 빈 값이 서버 표기 그대로 온다
        .replace(/\bnull\b/g, "없음")
    : detail
}

/**
 * 최신순으로 맞춘다. 같은 분에 찍힌 이벤트(검토 통과 → 서명 요청 발송)는 서버가 준 순서의
 * 역순이 곧 최신순이므로, 먼저 서버 방향을 최신순으로 뒤집은 뒤 시각으로 안정 정렬한다.
 */
function newestFirst<T extends { occurredAt: string }>(history: Array<T>) {
  const ascending =
    history.length > 1 &&
    history[0].occurredAt <= history[history.length - 1].occurredAt
  const base = ascending ? [...history].reverse() : [...history]
  return base.sort((a, b) => b.occurredAt.localeCompare(a.occurredAt))
}
