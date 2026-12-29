import { ModalShell } from "@/common/components/ModalShell/ModalShell"
import Btn from "@/features/contracts/components/shared/Btn"

interface SaveDraftModalProps {
  isPending: boolean
  onClose: () => void
  onConfirm: () => void
}

/** 시안 C11 — 임시저장 확인. 저장하면 계약 목록으로 간다(결정 7-62) */
export default function SaveDraftModal(props: SaveDraftModalProps) {
  const { isPending, onClose, onConfirm } = props

  return (
    <ModalShell
      isOpen
      title="임시저장할까요?"
      width={480}
      onClose={onClose}
      bodyClassName="p-5 text-[12px] leading-[1.7] text-sz-n-700"
      footer={
        <>
          <Btn variant="ghost" onClick={onClose} disabled={isPending}>
            닫기
          </Btn>
          <Btn variant="primary" isLoading={isPending} onClick={onConfirm}>
            임시저장
          </Btn>
        </>
      }
    >
      저장하고 계약 목록으로 이동해요. 목록에서 이 계약을 누르면 이어서 쓸 수
      있어요.
    </ModalShell>
  )
}
