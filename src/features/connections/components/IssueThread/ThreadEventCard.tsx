import { CONTRACT_LIST_PATH } from "@/features/contracts/constants/params"
import { GROUP_BUY_LIST_PATH } from "@/features/groupBuy/constants/params"
import {
  CONNECTIONS_PATH,
  SETTLEMENT_LIST_PATH,
} from "@/features/settlement/constants/params"
import type {
  MessageCardEvent,
  ThreadEventCode,
} from "@/features/connections/services/threadService"
import { formatMessageTime } from "@/features/connections/utils/format"
import { cn } from "@/lib/utils"
import type { ReactNode } from "react"
import { Link } from "react-router-dom"

/**
 * 인플루언서 쪽 할 일(서버 `ThreadEventCode.todoFor = CREATOR`) — 1220 이전에 쌓인 안내는 `todoFor`가 없어
 * 서버가 양쪽 할 일로 내린다(`actionableFor`). 브랜드 화면에서는 이 코드들을 할 일 카드로 칠하지 않는다.
 */
const CREATOR_TODO_EVENTS: ReadonlyArray<ThreadEventCode> = [
  "CONTRACT_ARRIVED",
  "POST_REJECTED",
  "TAX_INVOICE_REQUESTED",
  "TAX_INVOICE_REJECTED",
  "CASH_RECEIPT_REJECTED",
  "CASH_RECEIPT_REQUESTED",
  "DRAFT_REVISION_REQUESTED",
]

const isBrandTodo = (event: MessageCardEvent) =>
  event.actionable && !CREATOR_TODO_EVENTS.includes(event.eventCode)

/** 링크 글자 — 브랜드 할 일은 할 일에 맞춘 동사(시안 W3 「E13 = 현금영수증 확인하기」) */
function linkLabel(event: MessageCardEvent) {
  if (event.issueThreadId) return "이슈 열기"
  if (event.eventCode === "CASH_RECEIPT_SUBMITTED") return "현금영수증 확인하기"
  if (event.eventCode === "CONTRACT_ARRIVED") return "계약서 보기"
  switch (event.linkType) {
    case "CONTRACT":
      return "계약 보기"
    case "GROUP_BUY":
      return "공구 보기"
    case "SETTLEMENT":
      return "정산 보기"
    default:
      return null
  }
}

/** 굵게 적는 날짜(시안 05b W1) — 열리는 시각 「08.24 (월) 10:00」 · 확인 기한 「09.03까지」만이다 */
const BOLD_DATE: Partial<Record<ThreadEventCode, RegExp>> = {
  GROUP_BUY_SCHEDULED: /\d{2}\.\d{2} \([일월화수목금토]\) \d{2}:\d{2}/,
  SETTLEMENT_CREATED: /\d{2}\.\d{2}까지/,
}

/** 서버 문장 — 그 안의 공구명과 날짜만 굵게. 서버 「08.24(월)」은 시안처럼 한 칸 띄운다 */
function EventText(props: { event: MessageCardEvent; title: string | null }) {
  const { event, title } = props
  const at = title ? event.text.indexOf(title) : -1
  const titleEnd = title && at >= 0 ? at + title.length : 0
  // 날짜는 공구명 뒤에서만 찾는다 — 공구명에 날짜가 들어 있어도 헷갈리지 않는다
  const rest = event.text
    .slice(titleEnd)
    .replace(/(\d{2}\.\d{2})\((?=[일월화수목금토]\))/, "$1 (")
  const date = BOLD_DATE[event.eventCode]?.exec(rest)
  return (
    <>
      {titleEnd > 0 && (
        <>
          {event.text.slice(0, at)}
          <b>{title}</b>
        </>
      )}
      {date ? (
        <>
          {rest.slice(0, date.index)}
          <b>{date[0]}</b>
          {rest.slice(date.index + date[0].length)}
        </>
      ) : (
        rest
      )}
    </>
  )
}

function linkPath(event: MessageCardEvent) {
  if (event.issueThreadId) {
    return `${CONNECTIONS_PATH}?threadId=${event.issueThreadId}`
  }
  if (event.linkId === null) return null
  switch (event.linkType) {
    case "CONTRACT":
      return `${CONTRACT_LIST_PATH}/${event.linkId}`
    case "GROUP_BUY":
      return `${GROUP_BUY_LIST_PATH}/${event.linkId}`
    case "SETTLEMENT":
      return `${SETTLEMENT_LIST_PATH}/${event.linkId}`
    default:
      return null
  }
}

/** 시안 05b `.ev` — 가운데 한 줄 카드(최대 460px · n-100) · 할 일만 accent-50 + accent-100 테두리 */
export function EventLine(props: {
  children: ReactNode
  time?: string | null
  todo?: boolean
  /** 시각 뒤에 붙는 링크 */
  action?: ReactNode
}) {
  return (
    <div
      className={cn(
        "mx-auto my-1.5 max-w-[460px] self-center rounded-[6px] px-3 py-[7px] text-center text-[12px] leading-[1.55] text-sz-n-700 [&_b]:font-medium [&_b]:text-sz-n-900",
        props.todo
          ? "border border-sz-accent-100 bg-sz-accent-50"
          : "bg-sz-n-100"
      )}
    >
      {props.children}
      {props.time && (
        <span className="ml-1.5 text-[11px] whitespace-nowrap text-sz-n-600">
          {props.time}
        </span>
      )}
      {props.action}
    </div>
  )
}

/**
 * 스레드 자동 안내(05b rev.5 · 스튜디오 04b W4와 같은 카드 · 같은 문장).
 *
 * 문장은 서버 `event.text`를 그대로 쓴다 — 양쪽이 같은 문장을 봐야 하고(2-4), 서버가 표(E1 ~ E16)를 채우면
 * 화면은 고칠 것이 없다. 답장 · 삭제 불가. E15(원고료(고정 지급) 지급 기록)는 쓰지 않는다(J-6 · 서버에도 코드 없음).
 *
 * rev.5(12-22 · 요청서 S-2 · S-4): E14 지급 완료 다음의 현금영수증 요청 카드 「{공구명} 현금영수증을 MM.DD까지
 * 올려 주세요」는 서버가 기한을 넣은 문장으로 내린다(화면이 날짜를 붙이지 않는다 — 기한은 서버 판정). 인플루언서
 * 할 일이라 브랜드 화면에서는 회색 카드다. 3일째 · 5일째 독려는 알림으로만 가고 대화에 카드가 쌓이지 않는다.
 *
 * 할 일 카드(연한 인디고 · 시안 05b 「브랜드 쪽 할 일」)는 서버 `actionable`을 그대로 따른다 — 서버 5fe54620부터
 * 보는 사람 기준이라(`todoFor`) 브랜드 화면에서는 E13 현금영수증 제출만 true이고, 인플루언서 할 일(E2 계약서 도착 ·
 * E9 게시물 반려 · E12 세금계산서 요청 · E14 현금영수증 요청 · E16 수정 요청 등)은 false라 회색이다
 * (옛 안내는 CREATOR_TODO_EVENTS로 거른다).
 */
export default function ThreadEventCard(props: {
  event: MessageCardEvent
  /** 카드의 공구명 — 문장 안에서 굵게 보인다 */
  groupBuyTitle: string | null
  createdAt: string
}) {
  const { event, groupBuyTitle, createdAt } = props
  const label = linkLabel(event)
  const path = linkPath(event)

  return (
    <EventLine
      todo={isBrandTodo(event)}
      time={formatMessageTime(createdAt)}
      action={
        label &&
        path && (
          <Link
            to={path}
            className="ml-2 font-medium whitespace-nowrap text-sz-accent-600 no-underline hover:underline"
          >
            {label}
          </Link>
        )
      }
    >
      <EventText event={event} title={event.targetName ?? groupBuyTitle} />
    </EventLine>
  )
}
