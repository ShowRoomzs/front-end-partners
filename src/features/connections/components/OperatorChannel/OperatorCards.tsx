import Btn from "@/features/contracts/components/shared/Btn"
import { useState, type ReactNode } from "react"

/** 운영팀 스레드 카드 틀(시안 05b `.iq`) — 440px · 왼쪽 위만 각진 흰 카드 */
function OperatorCard(props: { time: string; children: ReactNode }) {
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
    </div>
  )
}

/** 「공지」(05b W5) — 운영팀이 여러 브랜드에 한 번에 보낸 글 */
export function NoticeCard(props: {
  title: string
  paragraphs: Array<string>
  time: string
}) {
  return (
    <OperatorCard time={props.time}>
      <p className="m-0 mb-1 text-[12px] font-medium text-sz-accent-600">
        공지
      </p>
      <h5 className="m-0 mb-2 text-[13px] font-semibold">{props.title}</h5>
      {props.paragraphs.map(text => (
        <p key={text} className="m-0 mt-2 first-of-type:mt-0">
          {text}
        </p>
      ))}
    </OperatorCard>
  )
}

/** 내가 쓴 글 · 운영팀 답변 위의 요청 이름(시안 `.iq-r`) — 「계약 문의 · 가을 리페어 크림 공구」 */
export function RequestLabel({ children }: { children: ReactNode }) {
  return <div className="mb-1 text-[11px] text-sz-n-600">{children}</div>
}

const ANSWER_MAX = 1000

/**
 * 「소비자 문의 확인」(05b W4 ~ W4c) — 운영팀이 소비자 1:1 문의를 브랜드에게 묻는 카드.
 * 답은 한 번, 1,000자까지. 운영팀이 먼저 답변했으면 [답변 쓰기]가 없다.
 */
export function ConsumerInquiryCard(props: {
  productLabel: string
  orderNumber: string
  content: string
  request: string
  time: string
  status: "WAITING" | "ANSWERED" | "CLOSED"
  onAnswer: (answer: string) => void
}) {
  const [isWriting, setIsWriting] = useState(false)
  const [answer, setAnswer] = useState("")
  const trimmed = answer.trim()

  return (
    <OperatorCard time={props.time}>
      <h5 className="m-0 mb-2 flex justify-between text-[13px] font-semibold">
        소비자 문의 확인
        {props.status === "ANSWERED" && (
          <span className="text-[12px] font-normal text-sz-n-600">답변함</span>
        )}
      </h5>
      <p className="m-0 mb-2 flex justify-between gap-3 text-[12px]">
        <b className="font-medium">{props.productLabel}</b>
        <span className="shrink-0 text-sz-accent-600">
          {props.orderNumber} ↗
        </span>
      </p>
      <p className="m-0">
        「{props.content}」
        <br />
        {props.request}
      </p>
      {props.status === "CLOSED" && (
        <p className="m-0 mt-3 text-[12px] text-sz-n-600">
          운영팀이 소비자에게 답변했어요. 답변하지 않아도 돼요.
        </p>
      )}
      {props.status === "WAITING" &&
        (isWriting ? (
          <div className="mt-3">
            <textarea
              autoFocus
              aria-label="운영팀에 보낼 답변"
              placeholder="확인한 내용을 적어 주세요"
              maxLength={ANSWER_MAX}
              value={answer}
              onChange={event => setAnswer(event.target.value)}
              className="h-24 w-full resize-none rounded-[6px] border border-sz-n-300 px-3 py-2.5 text-[13px] placeholder:text-sz-n-400 focus:border-sz-accent-500 focus:ring-[3px] focus:ring-sz-accent-50 focus:outline-none"
            />
            <p className="m-0 mt-1.5 text-[12px] text-sz-n-600">
              소비자에게 바로 보이지 않아요. 운영팀이 확인하고 답변해요.
            </p>
            <div className="mt-3 flex justify-end gap-2">
              <Btn variant="secondary" onClick={() => setIsWriting(false)}>
                취소
              </Btn>
              <Btn
                variant="primary"
                disabled={!trimmed}
                onClick={() => props.onAnswer(trimmed)}
              >
                보내기
              </Btn>
            </div>
          </div>
        ) : (
          <div className="mt-3 flex justify-end">
            <Btn variant="primary" onClick={() => setIsWriting(true)}>
              답변 쓰기
            </Btn>
          </div>
        ))}
    </OperatorCard>
  )
}
