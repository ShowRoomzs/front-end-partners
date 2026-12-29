import MessageBubble from "@/features/connections/components/MessageBubble/MessageBubble"
import {
  ConsumerInquiryCard,
  NoticeCard,
  RequestLabel,
} from "@/features/connections/components/OperatorChannel/OperatorCards"
import { useState } from "react"

const INQUIRY = {
  productLabel: "데일리 선크림 50ml 1개",
  orderNumber: "ORD-24162",
  content:
    "주문한 지 일주일이 지났는데 아직 배송 준비 중이에요. 언제 보내 주시나요? 이번 주말에 써야 해서 늦어지면 취소하고 싶어요.",
  request: "언제 발송되는지 확인해서 알려 주세요.",
  time: "15:32",
}

/**
 * 운영팀 스레드의 서버 대기 카드(05b W4 ~ W5a · AK-44 · AK-49 ② ③) — 개발 모드에서만 대화 아래에 붙는다.
 * 서버가 카드 종류를 내려 주면 MessageList가 메시지 자리에서 그리고 이 파일은 지운다. 아무것도 보내지 않는다.
 */
export default function OperatorThreadPreview() {
  const [answer, setAnswer] = useState<string | null>(null)
  return (
    <>
      <div className="self-center text-[11px] text-sz-n-400">
        개발 모드 목업 · 서버 대기
      </div>
      <NoticeCard
        title="8월 20일(목) 새벽 서비스 점검 안내"
        paragraphs={[
          "8월 20일(목) 02:00부터 04:00까지 서비스를 점검해요. 이 시간에는 파트너센터와 쇼룸 스튜디오, 소비자 앱을 쓸 수 없어요.",
          "점검이 종료되면 바로 다시 열려요.",
        ]}
        time="17:00"
      />
      <div className="max-w-full self-end text-right">
        <RequestLabel>계약 문의 · 가을 리페어 크림 공구</RequestLabel>
        <div className="flex justify-end [&>div]:max-w-[420px]">
          <MessageBubble
            isMine
            content="검토가 언제쯤 끝나나요?"
            timestamp="11:32"
          />
        </div>
      </div>
      <div>
        <RequestLabel>계약 문의에 답변</RequestLabel>
        <div className="flex [&>div]:max-w-[420px]">
          <MessageBubble
            isMine={false}
            senderName="SHOWROOMZ 운영팀"
            content="08.19까지 검토를 마칠게요. 결과가 나오면 알림으로 알려 드려요."
            timestamp="15:01"
          />
        </div>
      </div>
      <ConsumerInquiryCard {...INQUIRY} status="CLOSED" onAnswer={() => {}} />
      <ConsumerInquiryCard
        {...INQUIRY}
        status={answer === null ? "WAITING" : "ANSWERED"}
        onAnswer={setAnswer}
      />
      {answer !== null && (
        <div className="max-w-full self-end text-right">
          <RequestLabel>소비자 문의 확인 · {INQUIRY.orderNumber}</RequestLabel>
          <div className="flex justify-end [&>div]:max-w-[420px]">
            <MessageBubble isMine content={answer} timestamp="16:40" />
          </div>
        </div>
      )}
    </>
  )
}
