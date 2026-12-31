import { ModalShell } from "@/common/components/ModalShell/ModalShell"
import Btn from "@/features/contracts/components/shared/Btn"

/**
 * P4i 보낸 제안서를 수정해 저장할 때(AK-121) — 답을 기다리는 사람과 열린 공용 링크의 제안서도 함께 바뀐다.
 * 둘 다 없거나 제목만 바꿨으면 부르지 않는다.
 */
export default function SaveSentConfirmModal(props: {
  /** 답을 기다리는 사람 수 */
  waitingCount: number
  hasOpenPublicLink: boolean
  hasAccepted: boolean
  isPending: boolean
  onClose: () => void
  onConfirm: () => void
}) {
  const { waitingCount, hasOpenPublicLink, hasAccepted, isPending } = props
  const waiting = `${waitingCount.toLocaleString("ko-KR")}명`
  const first =
    waitingCount > 0
      ? `아직 답하지 않은 ${waiting}의 제안서${hasOpenPublicLink ? "와 공용 링크" : ""}도 함께 수정돼요.`
      : "공용 링크의 제안서도 함께 수정돼요."
  return (
    <ModalShell
      isOpen
      title="수정한 내용을 저장할까요?"
      width={440}
      onClose={props.onClose}
      bodyClassName="p-5"
      footer={
        <>
          <Btn onClick={props.onClose}>닫기</Btn>
          <Btn
            variant="primary"
            isLoading={isPending}
            onClick={props.onConfirm}
          >
            저장하기
          </Btn>
        </>
      }
    >
      <div className="text-[12px] leading-[1.7] break-keep text-sz-n-700">
        <p className="m-0">
          {first}
          {waitingCount > 0 && (
            <>
              <br />
              {waiting}에게는 알림이 가요.
            </>
          )}
        </p>
        {hasAccepted && (
          <p className="mt-2 mb-0">이미 수락한 제안서는 그대로예요.</p>
        )}
      </div>
    </ModalShell>
  )
}
