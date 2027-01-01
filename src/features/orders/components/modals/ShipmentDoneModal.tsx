import Btn from "@/features/contracts/components/shared/Btn"
import {
  B,
  GbModal,
  MHint,
} from "@/features/groupBuy/components/shared/GbParts"

export interface UploadDone {
  succeeded: number
  skipped: number
}

/** E4 엑셀로 채운 송장을 등록한 뒤의 완료 창. 손으로 적은 건은 목록 위 배너로 알린다 */
export default function ShipmentDoneModal(props: {
  result: UploadDone
  onClose: () => void
}) {
  const { result, onClose } = props
  return (
    <GbModal
      title="송장 등록을 마쳤어요"
      width={520}
      onClose={onClose}
      footer={
        <Btn variant="primary" onClick={onClose}>
          목록으로
        </Btn>
      }
    >
      <div className="px-0 pb-4 pt-1 text-center">
        <div
          aria-hidden
          className="mx-auto mb-3 flex size-[38px] items-center justify-center rounded-full bg-sz-success-bg text-[17px] font-bold text-sz-success-text"
        >
          ✓
        </div>
        <div className="mb-1.5 text-[15px] font-semibold text-sz-n-900">
          {result.succeeded}건이 배송중으로 바뀌었어요
        </div>
        <div className="text-[12px] leading-[1.75] text-sz-n-600">
          소비자에게 송장번호가 전달됐어요.
          <br />
          이후 배송 추적과 배송완료 전환은 <B>자동</B>으로 진행돼요.
        </div>
      </div>
      <div className="overflow-hidden rounded-[6px] border border-sz-n-200 text-[12px]">
        <div className="flex items-center gap-[9px] px-[13px] py-[11px]">
          <span
            aria-hidden
            className="flex size-[18px] shrink-0 items-center justify-center rounded-full bg-sz-success-bg text-[10px] font-bold text-sz-success-text"
          >
            ✓
          </span>
          <span className="flex-1">배송중 전환</span>
          <span className="text-[11px] tabular-nums text-sz-n-500">
            {result.succeeded}건
          </span>
        </div>
        {result.skipped > 0 && (
          <div className="flex items-center gap-[9px] border-t border-sz-n-100 bg-[#FEF7F7] px-[13px] py-[11px]">
            <span
              aria-hidden
              className="flex size-[18px] shrink-0 items-center justify-center rounded-full bg-sz-danger-bg text-[10px] font-bold text-sz-danger-text"
            >
              ✕
            </span>
            <span className="flex-1">
              등록하지 못한 건 · 송장번호 칸의 사유를 확인해 주세요
            </span>
            <span className="text-[11px] tabular-nums text-sz-n-500">
              {result.skipped}건
            </span>
          </div>
        )}
      </div>
      <MHint>
        등록 후 24시간이 지나도 추적이 잡히지 않는 건은 요약 바의{" "}
        <B>「배송 이상」</B>에 표시돼요.
      </MHint>
    </GbModal>
  )
}
