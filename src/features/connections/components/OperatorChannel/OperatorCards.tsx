import AttachmentRenderer from "@/features/connections/components/Attachment/AttachmentRenderer"
import { EventLine } from "@/features/connections/components/IssueThread/ThreadEventCard"
import type {
  AttachmentSummary,
  MessageCardInquiryCheck,
  MessageItem,
} from "@/features/connections/services/threadService"
import { formatMessageTime } from "@/features/connections/utils/format"
import Btn from "@/features/contracts/components/shared/Btn"
import { useState, type ReactNode } from "react"
import { Link } from "react-router-dom"

/** 운영팀 스레드 카드 틀(시안 05b `.iq`) — 440px · 왼쪽 위만 각진 흰 카드 */
function OperatorCard(props: {
  time: string
  children: ReactNode
  /** 카드 아래 — 공지의 첨부 */
  below?: ReactNode
}) {
  return (
    <div className="flex max-w-full flex-col items-start">
      <div className="mb-1 text-[11px] text-sz-n-500">SHOWROOMZ 운영팀</div>
      <div className="flex max-w-full items-end gap-1.5">
        <div className="w-[440px] min-w-0 rounded-xl rounded-tl-[2px] border border-sz-n-200 bg-white px-4 py-3.5 text-[13px] leading-[1.55] break-keep text-sz-n-900">
          {props.children}
        </div>
        <span className="shrink-0 text-[11px] whitespace-nowrap text-sz-n-400">
          {props.time}
        </span>
      </div>
      {props.below}
    </div>
  )
}

/** 「공지」(05b W5) — 운영팀이 여러 브랜드에 한 번에 보낸 글 */
function NoticeCard(props: {
  title: string
  content: string
  time: string
  attachments: ReactNode
}) {
  return (
    <OperatorCard time={props.time} below={props.attachments}>
      <p className="m-0 mb-1 text-[12px] font-medium text-sz-accent-600">
        공지
      </p>
      <h5 className="m-0 mb-2 text-[13px] leading-[1.5] font-semibold">
        {props.title}
      </h5>
      {props.content
        .split(/\n\s*\n/)
        .filter(text => text.trim())
        .map((text, index) => (
          <p
            key={index}
            className="m-0 mt-2 break-words whitespace-pre-wrap first-of-type:mt-0 [h5+&]:mt-0"
          >
            {text.trim()}
          </p>
        ))}
    </OperatorCard>
  )
}

const ANSWER_MAX = 1000

const CLOSED_TEXT = {
  CONSUMER_ANSWERED: "운영팀이 소비자에게 답변했어요. 답변하지 않아도 돼요.",
  INQUIRY_DELETED: "소비자가 문의를 지웠어요. 답변하지 않아도 돼요.",
} as const

/**
 * 「소비자 문의 확인」(05b W4 ~ W4c) — 운영팀이 소비자 1:1 문의를 브랜드에게 묻는 카드.
 * 답은 카드 안에서 한 번, 1,000자까지. 아래 메시지 칸에 쓴 글은 이 문의의 답으로 보지 않는다.
 * 운영팀이 먼저 답변했으면 [답변 쓰기]가 없다.
 */
function ConsumerInquiryCard(props: {
  title: string
  inquiry: MessageCardInquiryCheck
  time: string
  /** 보낸 답이 아직 서버에 닿지 않음 · 실패해 재전송을 기다림 */
  isAnswering: boolean
  onAnswer: (answer: string) => void
}) {
  const { inquiry } = props
  const [isWriting, setIsWriting] = useState(false)
  const [answer, setAnswer] = useState("")
  const trimmed = answer.trim()

  return (
    <OperatorCard time={props.time}>
      <h5 className="m-0 mb-2 flex justify-between text-[13px] leading-[1.5] font-semibold">
        {props.title}
        {inquiry.state === "ANSWERED" && (
          <span className="text-[12px] font-normal text-sz-n-600">답변함</span>
        )}
      </h5>
      <div className="mb-2 flex flex-col gap-1">
        {inquiry.items.map((item, index) => (
          <p
            key={`${item.deliveryGroupId}-${index}`}
            className="m-0 flex justify-between gap-3 text-[12px]"
          >
            <b className="min-w-0 font-medium">
              {[item.productName, item.optionName, `${item.quantity}개`]
                .filter(Boolean)
                .join(" ")}
            </b>
            {index === 0 && inquiry.orderNumber && (
              <Link
                to={`/sales/orders?tab=ALL&detail=${item.deliveryGroupId}`}
                className="shrink-0 text-sz-accent-600 hover:underline"
              >
                {inquiry.orderNumber} ↗
              </Link>
            )}
          </p>
        ))}
      </div>
      <p className="m-0 break-words whitespace-pre-wrap">{inquiry.body}</p>
      {inquiry.state === "CLOSED" && (
        <p className="m-0 mt-3 text-[12px] text-sz-n-600">
          {CLOSED_TEXT[inquiry.closeReason ?? "CONSUMER_ANSWERED"]}
        </p>
      )}
      {inquiry.state === "REQUESTED" &&
        !props.isAnswering &&
        (isWriting ? (
          <div className="mt-3">
            <textarea
              autoFocus
              aria-label="운영팀에 보낼 답변"
              placeholder="확인한 내용을 적어 주세요"
              maxLength={ANSWER_MAX}
              value={answer}
              onChange={event => setAnswer(event.target.value)}
              className="block h-24 w-full resize-none rounded-[6px] border border-sz-n-300 px-3 py-2.5 placeholder:text-sz-n-400 focus:border-sz-accent-500 focus:ring-[3px] focus:ring-sz-accent-50 focus:outline-none"
            />
            <p className="m-0 mt-1.5 text-[12px] text-sz-n-600">
              소비자에게 바로 보이지 않아요. 운영팀이 확인하고 답변해요.
            </p>
            <div className="mt-3 flex justify-end gap-2">
              <Btn className="h-9" onClick={() => setIsWriting(false)}>
                취소
              </Btn>
              <Btn
                variant="primary"
                className="h-9"
                disabled={!trimmed}
                onClick={() => {
                  props.onAnswer(trimmed)
                  setIsWriting(false)
                }}
              >
                보내기
              </Btn>
            </div>
          </div>
        ) : (
          <div className="mt-3 flex justify-end">
            <Btn
              variant="primary"
              className="h-9"
              onClick={() => setIsWriting(true)}
            >
              답변 쓰기
            </Btn>
          </div>
        ))}
    </OperatorCard>
  )
}

/** 운영팀 스레드에만 오는 카드 — `isOperatorCard`인 메시지에만 쓴다 */
export default function OperatorMessageCard(props: {
  message: MessageItem
  isAnswering: boolean
  onAnswer: (answer: string) => void
  onClickImage: (images: Array<AttachmentSummary>, index: number) => void
  onPlayVideo: (attachment: AttachmentSummary) => void
}) {
  const { message, ...actions } = props
  const card = message.card
  const detail = card?.detail
  const time = formatMessageTime(message.createdAt)
  if (card?.cardType === "CONSUMER_INQUIRY_CHECK" && detail?.inquiryCheck) {
    return (
      <ConsumerInquiryCard
        title={card.title}
        inquiry={detail.inquiryCheck}
        time={time}
        isAnswering={actions.isAnswering}
        onAnswer={actions.onAnswer}
      />
    )
  }
  if (card?.cardType === "OPERATOR_BROADCAST" && detail?.broadcast) {
    return (
      <NoticeCard
        title={card.title}
        content={detail.broadcast.content}
        time={time}
        attachments={
          <AttachmentRenderer
            attachments={message.attachments}
            isMine={false}
            onClickImage={actions.onClickImage}
            onPlayVideo={actions.onPlayVideo}
          />
        }
      />
    )
  }
  if (card?.cardType === "PRODUCT_RELISTED" && detail?.product) {
    return (
      <EventLine
        time={time}
        action={
          <Link
            to={`/product/edit/${detail.product.productId}`}
            className="ml-2 font-medium whitespace-nowrap text-sz-accent-600 hover:underline"
          >
            상품 보기
          </Link>
        }
      >
        <b>{detail.product.name}</b> · {card.title}
      </EventLine>
    )
  }
  return null
}
