import { ResultRow } from "@/features/orders/components/modals/ShipmentUploadModal"
import Btn from "@/features/contracts/components/shared/Btn"
import {
  B,
  GbModal,
  MHint,
} from "@/features/groupBuy/components/shared/GbParts"

export interface UploadDone {
  /** 등록한 송장 수 */
  succeeded: number
  /** 남은 상품 없이 배송중으로 넘어간 주문 */
  done: number
  /** 상품 일부만 보내 상품준비중에 남은 주문 */
  partial: number
  /** 서버가 받지 않은 송장 */
  failed: number
  /** 엑셀에서 비워 둔 줄 */
  blankRows: number
  /** 엑셀에서 뺀 줄 */
  excludedRows: number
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
        <div className="mb-1.5 text-[13px] font-semibold text-sz-n-900">
          {result.done > 0
            ? `${result.done}건이 배송중으로 바뀌었어요`
            : `송장 ${result.succeeded}개를 등록했어요`}
        </div>
        <div className="text-[12px] leading-[1.75] text-sz-n-600">
          소비자에게 송장번호가 전달됐어요.
          <br />
          이후 배송 추적과 배송완료 전환은 <B>자동</B>으로 진행돼요.
        </div>
      </div>
      <div className="overflow-hidden rounded-[6px] border border-sz-n-200 text-[12px]">
        {result.done > 0 && (
          <ResultRow tone="ok" count={`${result.done}건`}>
            배송중 전환
          </ResultRow>
        )}
        {result.partial > 0 && (
          <ResultRow tone="skip" count={`${result.partial}건`}>
            상품 일부만 보낸 주문 · 남은 상품은 상품준비중에 있어요
          </ResultRow>
        )}
        {result.blankRows > 0 && (
          <ResultRow tone="skip" count={`${result.blankRows}개`}>
            송장을 적지 않은 상품 · 상품준비중에 남아 있어요
          </ResultRow>
        )}
        {result.excludedRows > 0 && (
          <ResultRow tone="error" count={`${result.excludedRows}개`}>
            제외한 줄 · 고쳐서 다시 올려 주세요
          </ResultRow>
        )}
        {result.failed > 0 && (
          <ResultRow tone="error" count={`${result.failed}건`}>
            등록하지 못한 건 · 송장번호 칸의 사유를 확인해 주세요
          </ResultRow>
        )}
      </div>
      <MHint>
        등록 후 24시간이 지나도 추적이 잡히지 않는 건은 요약 바의{" "}
        <B>「배송 이상」</B>에 표시돼요.
      </MHint>
    </GbModal>
  )
}
