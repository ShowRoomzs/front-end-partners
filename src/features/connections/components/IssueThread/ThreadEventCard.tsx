import { CONTRACT_LIST_PATH } from "@/features/contracts/constants/params"
import { GROUP_BUY_LIST_PATH } from "@/features/groupBuy/constants/params"
import { SETTLEMENT_LIST_PATH } from "@/features/settlement/constants/params"
import type {
  MessageCardEvent,
  ThreadEventCode,
} from "@/features/connections/services/threadService"
import { formatMessageTime } from "@/features/connections/utils/format"
import { cn } from "@/lib/utils"
import type { ReactNode } from "react"
import { Link } from "react-router-dom"

/**
 * 브랜드 쪽 할 일 카드(연한 인디고) — 시안 05b 「브랜드 쪽 할 일」: E13 현금영수증 제출 하나.
 * (E11 조정 요청은 이슈 스레드가 따로 열린다.) 서버 `actionable`은 양쪽 공통이라
 * 인플루언서 할 일(현금영수증 반려 등)도 true다 — 브랜드 화면에서는 회색 카드로 둔다.
 */
const BRAND_TODO_EVENTS: ReadonlyArray<ThreadEventCode> = [
  "CASH_RECEIPT_SUBMITTED",
]

/** 링크 글자 — 브랜드 할 일은 할 일에 맞춘 동사(시안 W3 「E13 = 현금영수증 확인하기」) */
function linkLabel(event: MessageCardEvent) {
  if (event.eventCode === "CASH_RECEIPT_SUBMITTED") return "현금영수증 확인하기"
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

function linkPath(event: MessageCardEvent) {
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
 * 소통 스레드 자동 안내(05b rev.5 · 스튜디오 04b W4와 같은 카드 · 같은 문장).
 *
 * 문장은 서버 `event.text`를 그대로 쓴다 — 양쪽이 같은 문장을 봐야 하고(2-4), 서버가 표(E1 ~ E16)를 채우면
 * 화면은 고칠 것이 없다. 답장 · 삭제 불가. E15(고정 지급비 지급 기록)는 쓰지 않는다(J-6 · 서버에도 코드 없음).
 *
 * rev.5(12-22 · 요청서 S-2 · S-4): E14 지급 완료 다음의 현금영수증 요청 카드 「{공구명} 현금영수증을 MM.DD까지
 * 올려 주세요」는 서버가 기한을 넣은 문장으로 내린다(화면이 날짜를 붙이지 않는다 — 기한은 서버 판정). 인플루언서
 * 할 일이라 브랜드 화면에서는 회색 카드다. 3일째 · 5일째 독려는 알림으로만 가고 대화에 카드가 쌓이지 않는다.
 * TODO(S-2): main 835c5a2e `ThreadEventCode`에 이 요청 이벤트가 아직 없다 — 생기면 코드만 아래 유니언에 더한다.
 */
export default function ThreadEventCard(props: {
  event: MessageCardEvent
  createdAt: string
}) {
  const { event, createdAt } = props
  const label = linkLabel(event)
  const path = linkPath(event)

  return (
    <EventLine
      todo={BRAND_TODO_EVENTS.includes(event.eventCode)}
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
      {event.text}
    </EventLine>
  )
}
