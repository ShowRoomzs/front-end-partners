import {
  formatDateTimeShort,
  parseServerDateTime,
} from "@/common/utils/formatDate"
import { POST_STATUS_LABEL_OVERRIDE } from "@/features/groupBuy/constants/params"
import type {
  GroupBuyDetailResponse,
  GroupBuyPostStatus,
  GroupBuyStatus,
} from "@/features/groupBuy/types"
import type { SettlementDetail } from "@/features/settlement/types"
import dayjs from "dayjs"

export type Detail = GroupBuyDetailResponse

/*
  상세 화면 분기 — 서버가 상태·권한을 판정해 내려주고, FE는 그 값으로 시안 B1~B7a 중
  어느 화면인지를 고른다. 조건을 새로 만들지 않고 응답에 있는 값만 읽는다.
*/

/** "08.14 10:00" */
export function md(value: string | null | undefined): string {
  return value ? parseServerDateTime(value).format("MM.DD HH:mm") : "—"
}

/** "08.19" */
export function mdDate(value: string | null | undefined): string {
  return value ? parseServerDateTime(value).format("MM.DD") : "—"
}

const WEEKDAY = "일월화수목금토"

/** "08.14 (금) 10:00" — 기한 · 시작 · 종료 */
export function mdwt(value: string | null | undefined): string {
  if (!value) {
    return "—"
  }
  const date = parseServerDateTime(value)
  return `${date.format("MM.DD")} (${WEEKDAY[date.day()]}) ${date.format("HH:mm")}`
}

/** "09.08 (화)" — 시각 없이 날만 말하는 기한 */
export function mdw(value: string | null | undefined): string {
  return value ? mdwt(value).slice(0, -6) : "—"
}

export const dt = (value: string | null | undefined) =>
  formatDateTimeShort(value ?? null)
/** 기한까지 남은 날 — 「D-3」 · 당일 「D-day」 · 지나면 null */
export function dDay(value: string | null | undefined): string | null {
  if (!value) {
    return null
  }
  const diff = parseServerDateTime(value)
    .startOf("day")
    .diff(dayjs().startOf("day"), "day")
  if (diff < 0) {
    return null
  }
  return diff === 0 ? "D-day" : `D-${diff}`
}

/** 운영자 노출 중지 — 옛 서버 `HIDDEN` · 새 서버 `EXPOSURE_SUSPENDED` 둘 다(기-08) */
export function isExposureSuspended(status: GroupBuyPostStatus): boolean {
  return status === "EXPOSURE_SUSPENDED" || status === "HIDDEN"
}

const GROUP_BUY_STATUS_LABEL: Partial<Record<GroupBuyStatus, string>> = {
  PREPARING: "준비 중",
  READY: "준비 완료",
  IN_PROGRESS: "판매 중",
  SETTLED: "정산 완료",
}

/** 공구 상태 배지 문구 — 서버 라벨을 쓰되 용어 표(AK-51)와 다른 말만 덮는다 */
export function groupBuyStatusLabel(
  status: GroupBuyStatus,
  serverLabel: string
): string {
  return GROUP_BUY_STATUS_LABEL[status] ?? serverLabel
}

/** 게시물 배지 문구 — 서버 라벨을 쓰되 옛 「숨김」과 용어 표와 다른 말만 덮는다 */
export function postStatusLabel(
  status: GroupBuyPostStatus,
  serverLabel: string
): string {
  return POST_STATUS_LABEL_OVERRIDE[status] ?? serverLabel
}

/** 상품명 끝의 용량·구성 표기 — 「50ml」 「120매」 「2개입」 「SPF50+」 「기획」 「리필」 */
const NAME_TAIL_TOKEN =
  /^(\d+(\.\d+)?\s*(ml|l|g|kg|mg|매|개입|개|입|ea|p)|spf\d+\+*|pa\+*|기획|세트|리필|단품|본품|대용량|미니)$/i

/** 두 단어가 한 품목인 이름 — 「클렌징 폼」을 「폼」으로 줄이면 무슨 상품인지 알 수 없다 */
const COMPOUND_ITEM_NAMES = new Set([
  "클렌징 폼",
  "클렌징 오일",
  "클렌징 워터",
  "클렌징 밤",
  "토너 패드",
  "선 크림",
  "선 스틱",
  "선 쿠션",
  "아이 크림",
  "핸드 크림",
  "립 밤",
  "립 틴트",
  "시트 마스크",
  "슬리핑 마스크",
  "바디 로션",
  "바디 워시",
])

/**
 * KPI 한 줄용 짧은 상품명 — 시안 「크림 130 · 세럼 88」(글로우 크림 50ml → 크림).
 * 서버는 전체 상품명만 내리므로 끝의 용량·구성 표기를 떼고 품목 단어만 남긴다.
 */
export function shortProductName(name: string): string {
  const words = name
    .replace(/\[[^\]]*\]|\([^)]*\)/g, " ")
    .trim()
    .split(/\s+/)
    .filter(Boolean)
  while (words.length > 1 && NAME_TAIL_TOKEN.test(words[words.length - 1])) {
    words.pop()
  }
  if (words.length === 0) {
    return name
  }
  const lastTwo = words.slice(-2).join(" ")
  if (words.length >= 2 && COMPOUND_ITEM_NAMES.has(lastTwo)) {
    return lastTwo
  }
  return words[words.length - 1]
}

/** 여러 상품의 줄인 이름 — 줄인 이름이 겹치면 어느 상품인지 모르니 전체 이름을 쓴다 */
export function shortProductNames(names: Array<string>): Array<string> {
  const short = names.map(shortProductName)
  return short.map((name, index) =>
    short.indexOf(name) === short.lastIndexOf(name) ? name : names[index]
  )
}

/** 이름 있는 옵션이 있는가 — 옵션 없는 상품은 이름 없는 1행으로 온다 */
export function hasNamedOptions(item: Detail["items"][number]): boolean {
  return (item.options ?? []).some(option => option.variantName !== null)
}

/**
 * 최소 준비 물량(시안 09 B1) — 「크림 단품 200 · 2개 세트 100 · 세럼 단품 200」.
 * 옵션별 최소 물량은 다른 옵션으로 대체 충족할 수 없어(계약서 제5조 제2항) 옵션마다 적는다.
 */
export function minQuantityText(detail: Detail): string {
  const items = detail.items.filter(item => item.minQuantity !== null)
  const names = shortProductNames(items.map(item => item.productName))
  const count = (value: number | null) => (value ?? 0).toLocaleString("ko-KR")
  return items
    .map((item, index) => {
      const quantities = hasNamedOptions(item)
        ? item.options
            .map(
              option =>
                `${option.variantName ?? "단품"} ${count(option.minQuantity)}`
            )
            .join(" · ")
        : count(item.minQuantity)
      return `${names[index]} ${quantities}`
    })
    .join(" · ")
}

/**
 * 진행중에 무엇이 걸려 있는지 — 시안 B4 변종을 하나만 고른다.
 * 직권 중단 통지 > 검토 중 요청 > (연장·반려 중 더 최근 것) 순이다.
 */
export type SellingSituation =
  | { kind: "notice" }
  | { kind: "myRequest"; type: "SUSPEND" | "EARLY_CLOSE" }
  | { kind: "theirRequest" }
  | { kind: "decisionRejected"; type: "SUSPEND" | "EARLY_CLOSE" }
  | { kind: "extensionPending" }
  | { kind: "extensionAccepted" }
  | { kind: "extensionRejected" }
  | { kind: "none" }

export function sellingSituation(detail: Detail): SellingSituation {
  const { adminSuspension, activeRequest, lastDecision, extension } = detail
  if (
    detail.groupBuy.status === "SUSPENSION_SCHEDULED" &&
    adminSuspension?.status === "NOTICED"
  ) {
    return { kind: "notice" }
  }
  if (activeRequest) {
    return activeRequest.requesterType === "SELLER"
      ? { kind: "myRequest", type: activeRequest.type }
      : { kind: "theirRequest" }
  }

  const decisionAt =
    lastDecision?.result === "REJECTED" && lastDecision.decidedAt
      ? parseServerDateTime(lastDecision.decidedAt).valueOf()
      : null
  const extensionAt = extension.status
    ? parseServerDateTime(
        extension.respondedAt ?? extension.requestedAt ?? ""
      ).valueOf()
    : null

  if (
    decisionAt !== null &&
    lastDecision &&
    (extensionAt === null || decisionAt >= extensionAt)
  ) {
    return { kind: "decisionRejected", type: lastDecision.type }
  }
  switch (extension.status) {
    case "PENDING":
      return { kind: "extensionPending" }
    case "ACCEPTED":
      return { kind: "extensionAccepted" }
    case "REJECTED":
    case "EXPIRED":
      return { kind: "extensionRejected" }
    default:
      return { kind: "none" }
  }
}

/** 정산이 만들어진 뒤 공구 화면이 읽는 단계 — 금액 · 조정은 정산 관리 소관이다 */
export type EndedStage = "closing" | "reviewing" | "adjusting" | "confirmed"

export function endedStage(settlement: SettlementDetail | null): EndedStage {
  switch (settlement?.status) {
    case undefined:
      return "closing"
    case "REVIEWING":
      return "reviewing"
    case "ADJUSTING":
      return "adjusting"
    default:
      return "confirmed"
  }
}

export const ENDED_STAGE_LABEL: Record<EndedStage, string> = {
  closing: "주문 완료 대기",
  reviewing: "정산 확인 중",
  adjusting: "정산 보류",
  confirmed: "정산 확정",
}

/** 상세 머리 아래 한 줄(시안 09 B1~B7a `.page-d`) — 「글로우 지민 · GB-… · 시작까지 8일」 */
export function headerMeta(
  detail: Detail,
  situation: SellingSituation | null,
  settlement: SettlementDetail | null
): string {
  const { groupBuy, timeline, counterparty, afterEnd, post } = detail
  const parts: Array<string | null> = [
    counterparty.name,
    groupBuy.groupBuyNumber,
  ]

  switch (groupBuy.status) {
    case "PREPARING":
    case "READY":
      parts.push(
        timeline.daysUntilStart !== null
          ? `시작까지 ${timeline.daysUntilStart}일`
          : "시작 시각 지남",
        post.status === "REJECTED" ? "게시물 반려" : null
      )
      break
    case "IN_PROGRESS":
    case "SUSPENSION_SCHEDULED":
      parts.push(`진행 ${timeline.elapsedDays}일차`)
      if (situation?.kind === "notice") {
        parts.push(
          `${md(detail.adminSuspension?.executeScheduledAt)} 운영팀 중단 예정`
        )
        break
      }
      parts.push(
        timeline.daysUntilEnd !== null
          ? `종료까지 ${timeline.daysUntilEnd}일`
          : null,
        isExposureSuspended(post.status)
          ? "게시물 노출 중지"
          : situationTail(situation)
      )
      break
    case "ENDED":
      parts.push(
        `${mdDate(groupBuy.endedAt)} ${groupBuy.closeType === "EARLY_CLOSED" ? "조기 마감" : "종료"}`,
        ENDED_STAGE_LABEL[endedStage(settlement)]
      )
      break
    case "SETTLED":
      parts.push(`${mdDate(afterEnd?.settledAt ?? groupBuy.endedAt)} 정산 완료`)
      break
    case "SUSPENDED":
      parts.push(
        `${mdDate(groupBuy.endedAt)} ${isAdminClosure(detail) ? "운영팀 중단" : "중단"}`
      )
      break
    case "TERMINATED":
      parts.push(`${mdDate(groupBuy.endedAt)} 계약 해지`)
      break
  }
  return parts.filter(Boolean).join(" · ")
}

/** 내 요청(중단 · 조기 마감 · 해지)은 오른쪽 단계의 「○○ 요청 검토 중」이 말한다(AK-129) */
function situationTail(situation: SellingSituation | null): string | null {
  switch (situation?.kind) {
    case "theirRequest":
      return "인플루언서 중단 요청"
    case "extensionPending":
      return "연장 요청 중"
    case "extensionAccepted":
      return "연장 1회"
    default:
      return null
  }
}

/** 운영팀 직권 중단(B7a) — 요청 승인으로 끝난 중단(B7)과 가른다 */
export function isAdminClosure(detail: Detail): boolean {
  const source = detail.closure?.source
  return source === "ADMIN_NOTICE" || source === "ADMIN_EMERGENCY"
}

/** 이력에서 특정 사건의 가장 최근 시각 — 응답에 전용 필드가 없는 시각(반려·실적 확정)을 찾는다 */
export function lastEventAt(
  detail: Detail,
  eventType: Detail["history"][number]["eventType"]
): string | null {
  return (
    detail.history.find(entry => entry.eventType === eventType)?.occurredAt ??
    null
  )
}

/** 공구 상품의 리워드 값 — 공용 표시 함수(`common/utils/unitReward`)가 읽는 모양 */
export function rewardSourceOf(item: Detail["items"][number]) {
  return {
    rewardRate: item.rewardRate,
    unitReward: item.expectedUnitReward,
    options: item.options,
  }
}
