import type { StatusBadgeVariant } from "@/common/components/StatusBadge/StatusBadge"
import { parseServerDateTime } from "@/common/utils/formatDate"
import {
  defaultPeriodOf,
  SEARCH_RANGE_MAX_DAYS,
} from "@/features/orders/constants/params"
import type {
  InvoiceDraft,
  OrderBadgeTone,
  OrderItem,
  OrderListItem,
  OrderListParams,
  OrderOverlays,
  OrderQueryParams,
  OrderTab,
  PeriodPreset,
} from "@/features/orders/types"
import dayjs, { type Dayjs } from "dayjs"

const DATE_FORMAT = "YYYY-MM-DD"

/**
 * 프리셋 → 조회 기간. 시안 표기(7일 = 08.13~08.19)처럼 **오늘을 포함한** 일수다.
 * 프리셋은 요청 직전에 푼다 — URL에 날짜를 박아 두면 다음 날 열어도 어제 기준으로 조회된다.
 */
export function resolvePeriod(
  period: PeriodPreset | "",
  tab: OrderTab,
  custom: { from: string; to: string },
  today: Dayjs = dayjs()
): { from: string; to: string } {
  const end = today.startOf("day")
  switch (period || defaultPeriodOf(tab)) {
    case "TODAY":
      return { from: end.format(DATE_FORMAT), to: end.format(DATE_FORMAT) }
    case "WEEK":
      return {
        from: end.subtract(6, "day").format(DATE_FORMAT),
        to: end.format(DATE_FORMAT),
      }
    case "MONTH":
      return {
        from: end.subtract(1, "month").add(1, "day").format(DATE_FORMAT),
        to: end.format(DATE_FORMAT),
      }
    case "QUARTER":
      return {
        from: end.subtract(3, "month").add(1, "day").format(DATE_FORMAT),
        to: end.format(DATE_FORMAT),
      }
    case "CUSTOM":
    default:
      if (custom.from && custom.to) {
        return { from: custom.from, to: custom.to }
      }
      // 날짜를 비운 채 직접 입력으로 왔으면 탭 기본 기간으로 조회한다
      return resolvePeriod(defaultPeriodOf(tab), tab, custom, today)
  }
}

/** 직접 입력 기간 검사 — 역전·1년 초과는 서버가 400으로 막는다. 조회 전에 알린다 */
export function validateCustomRange(from: string, to: string) {
  if (!from || !to) {
    return "EMPTY" as const
  }
  const start = dayjs(from)
  const end = dayjs(to)
  if (start.isAfter(end)) {
    return "REVERSED" as const
  }
  if (end.diff(start, "day") > SEARCH_RANGE_MAX_DAYS) {
    return "EXCEEDED" as const
  }
  return null
}

export function toQueryParams(params: OrderListParams): OrderQueryParams {
  const range = resolvePeriod(params.period, params.tab, params)
  const keyword = params.keyword.trim()
  return {
    tab: params.tab,
    dateBasis: params.dateBasis,
    from: range.from,
    to: range.to,
    searchType: keyword ? params.searchType : undefined,
    keyword: keyword || undefined,
    sort: params.sort || undefined,
    page: Number(params.page) || 1,
    size: Number(params.size) || 20,
  }
}

/** 시안 기간 표기 — 2026.08.13 ~ 2026.08.19 */
export function formatRange(from: string, to: string) {
  return `${dayjs(from).format("YYYY.MM.DD")} ~ ${dayjs(to).format("YYYY.MM.DD")}`
}

/** 결과 요약 줄의 기간 — 같은 해면 끝 날짜의 연도를 뺀다(2026.08.13~08.19) */
export function formatRangeCompact(from: string, to: string) {
  const start = dayjs(from)
  const end = dayjs(to)
  const endFormat = start.year() === end.year() ? "MM.DD" : "YYYY.MM.DD"
  return `${start.format("YYYY.MM.DD")}~${end.format(endFormat)}`
}

export function formatDateTime(value: string | null) {
  return value ? parseServerDateTime(value).format("YYYY.MM.DD HH:mm") : "—"
}

/** 「08.20 21:15」 — 패널 · 카드의 짧은 시각(10c · 10d 시안) */
export function formatShortDateTime(value: string | null) {
  return value ? parseServerDateTime(value).format("MM.DD HH:mm") : "—"
}

/** 「08.31」 */
export function formatShortDate(value: Dayjs | null) {
  return value ? value.format("MM.DD") : "—"
}

/** 멈춘 발송 기한의 남은 시간 — 「20시간 45분」 · 「45분」 · 「3시간」(요청서 L-4) */
export function formatRemainingMinutes(minutes: number) {
  const safe = Math.max(0, Math.floor(minutes))
  const hours = Math.floor(safe / 60)
  const rest = safe % 60
  if (hours === 0) return `${rest}분`
  if (rest === 0) return `${hours}시간`
  return `${hours}시간 ${rest}분`
}

/**
 * 날짜 + N영업일 — 주말만 뺀다. 공휴일 달력은 서버에만 있어 화면 날짜가 하루 이를 수 있다
 * (소비자 환불 처리 기한 「고른 날 + 3영업일」 · 10c C7e). 서버가 기한을 내려 주면 그 값을 쓴다.
 */
export function addBusinessDays(start: Dayjs, days: number) {
  let date = start
  let left = days
  while (left > 0) {
    date = date.add(1, "day")
    const weekday = date.day()
    if (weekday !== 0 && weekday !== 6) left -= 1
  }
  return date
}

export function formatWon(value: number) {
  return `${value.toLocaleString("ko-KR")}원`
}

export function formatNumber(value: number) {
  return value.toLocaleString("ko-KR")
}

/**
 * 경과(우 레일 · 취소 요청 「경과」 열) — 시안처럼 사흘 미만은 시간(「38시간」), 그 이상은 일(「7일」).
 * 기한 판단(24·72시간)이 시간 단위라 그 구간은 시간으로 읽혀야 한다.
 */
export function formatElapsedHours(hours: number) {
  if (hours < 72) {
    return `${Math.max(0, hours)}시간`
  }
  return `${Math.floor(hours / 24)}일`
}

export function hoursSince(value: string | null, now: Dayjs = dayjs()) {
  if (!value) {
    return null
  }
  return Math.max(0, now.diff(parseServerDateTime(value), "hour"))
}

export function isPast(value: string | null, now: Dayjs = dayjs()) {
  return Boolean(value) && parseServerDateTime(value as string).isBefore(now)
}

const TONE_TO_VARIANT: Record<OrderBadgeTone, StatusBadgeVariant> = {
  NEUTRAL: "neutral",
  INFO: "info",
  WARNING: "warning",
  SUCCESS: "success",
  DANGER: "danger",
}

/** 서버 배지 색 → 공용 StatusBadge variant. 상태→색 판단은 서버가 하고 여기선 이름만 바꾼다 */
export function toneToVariant(tone: OrderBadgeTone): StatusBadgeVariant {
  return TONE_TO_VARIANT[tone] ?? "neutral"
}

/** 배송 이상 이름 — 코드로 정한다(1229 용어 표 · 서버 라벨은 아직 옛 이름) */
export function trackingAlertLabelOf(overlays: OrderOverlays) {
  switch (overlays.trackingAlert) {
    case "PICKUP_UNCONFIRMED":
      return "택배 수거 확인 필요"
    case "STALLED":
      return "배송 조회 멈춤"
    default:
      return overlays.trackingAlertLabel
  }
}

/** 이행 상태 이름 — 목록 배지는 「신규」로 줄이고(10e A3) 「반송 중」은 띄어 쓴다. 나머지는 서버 라벨 그대로 */
export function statusLabelOf(
  order: Pick<OrderListItem, "status" | "statusLabel">
) {
  if (order.status === "NEW") return "신규"
  return order.status === "RETURNING" ? "반송 중" : order.statusLabel
}

/** 상세 모달 제목 배지 — 신규만 「신규 · 준비 대기」(10a C1) */
export function detailStatusLabelOf(
  order: Pick<OrderListItem, "status" | "statusLabel">
) {
  return order.status === "NEW" ? "신규 · 준비 대기" : statusLabelOf(order)
}

/** 취소 사유 이름 — 서버의 「직권 취소」는 화면에서 「브랜드 취소」다(10d A2e) */
export function cancelTypeLabelOf(label: string | null) {
  return label ? label.replace(/^(브랜드 )?직권 취소/, "브랜드 취소") : label
}

/**
 * 송장 등록 · 수정 거절 사유 — 서버 글(`SellerOrderCommandService` duplicateMessage · INVOICE_FORMAT_INVALID)을
 * 화면 문구로 바꾼다(10b C3 · C4). 모르는 글은 받은 그대로 둔다.
 */
export function invoiceErrorOf(message: string): {
  title: string
  body: string
} {
  if (message.startsWith("송장번호 형식이 올바르지 않")) {
    return {
      title: "송장번호 형식이 올바르지 않아요.",
      body: "다시 확인해 주세요.",
    }
  }
  const owner = message.match(/^(.+)에 이미 등록된 번호입니다\.?$/)?.[1]
  if (owner) {
    return {
      title: "이미 등록된 송장번호예요.",
      body: `${owner}에 같은 번호가 등록돼 있어요. 번호를 다시 확인해 주세요.`,
    }
  }
  return { title: message, body: "" }
}

/** 표 안 송장번호 칸의 말풍선 한 줄 — 다른 주문과 같은 번호면 그 주문을 짚는다(10b A2c) */
export function invoiceErrorText(message: string) {
  const owner = message.match(/^(.+)에 이미 등록된 번호입니다\.?$/)?.[1]
  if (owner) {
    return sameInvoiceText(owner)
  }
  const { title, body } = invoiceErrorOf(message)
  return [title, body].filter(Boolean).join(" ")
}

export function sameInvoiceText(orderNumber: string) {
  const particle = objectParticle(orderNumber) === "를" ? "와" : "과"
  return `${orderNumber}${particle} 같은 번호예요`
}

/** 취소 요청 항목 — 「데일리 선크림 50ml(단품) 1개, 50ml(리필) 1개」. 둘째부터 앞 상품과 같은 낱말은 뺀다(10d E6b) */
export function requestedItemsText(
  items: Array<{
    productName: string
    optionName: string | null
    quantity: number
  }>
) {
  const firstWords = items[0]?.productName.split(" ") ?? []
  return items
    .map((item, index) => {
      const words = item.productName.split(" ")
      let same = 0
      if (index > 0) {
        while (same < words.length - 1 && words[same] === firstWords[same]) {
          same += 1
        }
      }
      return `${words.slice(same).join(" ")}(${optionText(item.optionName)}) ${item.quantity}개`
    })
    .join(", ")
}

/**
 * 항목 상태 배지 — 문구는 서버(`itemStatusLabel`), 색은 DS v1.4 「상태 배지 사전」(Y-17):
 * 배송완료 · 구매확정 = 성공 · 신규 · 상품준비중 · 배송중 = 정보 · 취소 · 반품·교환 진행 = 중립.
 * 취소 요청 대상은 하위주문 상태가 아니라 「취소 요청」으로 짚는다(C11). 요청 대상이 아닌 항목은
 * 「준비중」 그대로 둔다 — 취소 요청 주문은 취소 요청 탭에만 있어 「발송 보류」를 따로 적지 않는다(10d rev.8).
 */
const ITEM_LABEL_VARIANT: Record<string, StatusBadgeVariant> = {
  배송완료: "success",
  구매확정: "success",
  배송중: "info",
  상품준비중: "info",
  반송중: "neutral",
  반품: "neutral",
  교환: "neutral",
}

export function itemBadge(
  item: OrderItem,
  groupTone: OrderBadgeTone
): { label: string; variant: StatusBadgeVariant } {
  if (item.cancelled) {
    return { label: item.itemStatusLabel, variant: "neutral" }
  }
  if (item.cancelRequested) {
    return { label: "취소 요청", variant: "warning" }
  }
  const variant =
    ITEM_LABEL_VARIANT[item.itemStatusLabel] ??
    (item.itemStatusLabel.startsWith("신규") ? "info" : null)
  return {
    label: item.itemStatusLabel === "반송중" ? "반송 중" : item.itemStatusLabel,
    variant: variant ?? toneToVariant(groupTone),
  }
}

/**
 * 상품준비중에서 취소 요청이 걸린 행은 송장 셀을 잠근다(10b) — 같은 박스로 나가므로 항목만 잠그면
 * 분리 발송이 생긴다. 서버가 이 행을 탭에서 빼 주지만, 요청이 들어온 뒤 아직 새로 고치지 않은
 * 목록이 남아 있을 수 있어 화면에서도 막는다.
 */
export function isInvoiceLocked(
  tab: OrderTab,
  row: Pick<OrderListItem, "overlays">
) {
  return tab === "PREPARING" && row.overlays.cancelRequested
}

/** 옵션 표기 — 단일 상품(옵션 없음)은 시안처럼 「단품」 */
export function optionText(optionName: string | null) {
  return optionName ?? "단품"
}

/** 송장번호 입력 정제 — 공백·하이픈 등 숫자 외 문자는 입력 중에 걷어낸다(검사 ①) */
export function sanitizeTrackingNumber(value: string) {
  return value.replace(/\D/g, "")
}

/** 읽기 전용 송장번호 — 시안처럼 네 자리씩 띄운다(「6412 3389 4571」). 입력값은 숫자만 둔다 */
export function formatTrackingNumber(value: string | null) {
  if (!value) {
    return "—"
  }
  return /^\d+$/.test(value) ? value.replace(/(\d{4})(?=\d)/g, "$1 ") : value
}

/** 받침 유무로 목적격 조사를 고른다 — 「ORD-1을」 · 「선크림을」 */
export function objectParticle(word: string) {
  const last = word.charCodeAt(word.length - 1)
  const isHangul = last >= 0xac00 && last <= 0xd7a3
  if (isHangul) {
    return (last - 0xac00) % 28 === 0 ? "를" : "을"
  }
  // 숫자로 끝나면 읽는 소리의 받침을 따른다 — 2·4·5·9(이·사·오·구)만 받침이 없다
  const lastChar = word[word.length - 1]
  if (/\d/.test(lastChar)) {
    return "2459".includes(lastChar) ? "를" : "을"
  }
  return "을(를)"
}

/** 이 상품이 나갈 송장 — 상품별로 나눈 주문이 아니면 주문의 송장. 파일에 없는 상품이면 null */
export function invoiceOfItem(
  row: Pick<OrderListItem, "items">,
  draft: InvoiceDraft | undefined,
  item: OrderItem
): Pick<InvoiceDraft, "carrier" | "trackingNumber"> | null {
  if (!draft?.lines) {
    return draft ?? { carrier: "", trackingNumber: "" }
  }
  const itemNo = row.items.indexOf(item) + 1
  return (
    draft.lines.find(line => line.itemNos?.includes(itemNo)) ??
    draft.lines.find(line => line.itemNos === null) ??
    null
  )
}
