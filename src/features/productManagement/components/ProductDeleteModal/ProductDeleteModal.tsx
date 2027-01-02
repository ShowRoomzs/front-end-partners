import { ModalShell } from "@/common/components/ModalShell/ModalShell"
import { Button } from "@/components/ui/button"

/**
 * C1 상품 삭제 확인(04 rev.35 1-01) — 삭제할 수 있는 상품(공구 상태 「연결 없음」)에서만 열린다.
 * 아래 상자 = 「삭제해도 이미 받은 주문과 정산 내역에는 주문할 때의 상품 정보가 남아요」(서버 Y-1 = 숨김 처리).
 */
export default function ProductDeleteModal(props: {
  productName: string
  isDeleting: boolean
  onClose: () => void
  onDelete: () => void
}) {
  const { productName, isDeleting, onClose, onDelete } = props

  return (
    <ModalShell
      isOpen
      title="상품 삭제"
      width={420}
      hideClose
      onClose={onClose}
      footer={
        <>
          <Button
            type="button"
            variant="outline"
            size="sm"
            className="px-3.5 text-[12px]"
            onClick={onClose}
          >
            닫기
          </Button>
          <Button
            type="button"
            variant="destructive"
            size="sm"
            className="px-3.5 text-[12px]"
            isLoading={isDeleting}
            onClick={onDelete}
          >
            삭제
          </Button>
        </>
      }
    >
      <p className="text-[12px] leading-[1.7] text-sz-n-700">
        <b className="font-semibold text-sz-n-900">{productName}</b> 상품을
        삭제할까요? 삭제한 상품은 목록·수정 화면 어디에서도 되살릴 수 없어요.
      </p>
      <div className="mt-3 flex gap-2 rounded-[6px] bg-sz-danger-bg px-3 py-2.5 text-[11px] font-medium leading-[1.6] text-sz-danger-text">
        삭제해도 이미 받은 주문과 정산 내역에는 주문할 때의 상품 정보가 남아요.
      </div>
    </ModalShell>
  )
}
