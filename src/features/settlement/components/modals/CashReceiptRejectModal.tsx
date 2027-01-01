import {
  ModalLabel,
  ModalShell,
} from "@/common/components/ModalShell/ModalShell"
import Btn from "@/features/contracts/components/shared/Btn"
import {
  ERR_CLASS,
  SELECT_CLASS,
  TEXTAREA_CLASS,
} from "@/features/contracts/components/shared/styles"
import { SELECT_CHEVRON_STYLE } from "@/features/contracts/constants/params"
import { useRejectCashReceipt } from "@/features/settlement/hooks/useSettlementQueries"
import type { SettlementDetail } from "@/features/settlement/types"
import {
  formatMonthDayTime,
  formatWon,
} from "@/features/settlement/utils/format"
import { isAxiosError } from "axios"
import { useState } from "react"

/** 시안 D6a 반려 사유 — 서버는 사유 한 칸(500자)만 받아 「사유 · 상세 내용」으로 합쳐 보낸다 */
const REJECT_REASONS = [
  "사업자등록번호가 브랜드와 다름",
  "금액이 리워드와 다름",
  "용도가 지출증빙용이 아님(소득공제용)",
  "파일을 알아볼 수 없음",
  "기타",
] as const

/** 서버 `CashReceiptRejectRequest.reason` @Size(max = 500) */
const REASON_MAX = 500

/**
 * 현금영수증 반려(ui-partner-13 D6a) — 사유 선택(필수) + 상세 내용(선택, 기타면 필수).
 * 사유와 상세 내용은 인플루언서에게 그대로 보인다(스튜디오 10 D6b). 다시 올리면 2영업일을 새로 센다.
 */
export default function CashReceiptRejectModal(props: {
  detail: SettlementDetail
  onClose: () => void
  onRejected: () => void
}) {
  const { detail, onClose, onRejected } = props
  const receipt = detail.cashReceipt
  const mutation = useRejectCashReceipt(detail.settlementId)
  const [reason, setReason] = useState("")
  const [memo, setMemo] = useState("")

  const other = reason === "기타"
  const body = other
    ? memo.trim()
    : [reason, memo.trim()].filter(Boolean).join(" · ")
  const tooLong = body.length > REASON_MAX
  const canSubmit =
    reason !== "" &&
    (!other || memo.trim() !== "") &&
    !tooLong &&
    !mutation.isPending

  const handleSubmit = () => {
    if (!canSubmit) return
    mutation.mutate(
      { reason: body },
      {
        onSuccess: onRejected,
        // 이미 처리된 건(자동 확인 등)은 서버 문구를 공용 인터셉터가 띄운다 — 창을 닫고 새 상태를 본다
        onError: error => {
          if (isAxiosError(error) && error.response?.status === 409) onClose()
        },
      }
    )
  }

  if (!receipt) return null

  return (
    <ModalShell
      isOpen
      title="현금영수증을 반려할까요?"
      width={480}
      onClose={onClose}
      bodyClassName="max-h-[70vh] overflow-y-auto p-5 text-[12px] leading-[1.7] text-sz-n-700"
      footer={
        <>
          <Btn variant="secondary" onClick={onClose}>
            닫기
          </Btn>
          <Btn
            variant="primary"
            disabled={!canSubmit}
            isLoading={mutation.isPending}
            onClick={handleSubmit}
          >
            반려
          </Btn>
        </>
      }
    >
      <div className="mb-4 rounded-[6px] bg-sz-n-50 px-3 py-2.5 leading-[1.6] text-sz-n-600 [&_b]:font-semibold [&_b]:text-sz-n-900">
        {detail.groupBuy.title} · {detail.influencer.showroomName}
        <br />
        현금영수증 <b>{formatWon(receipt.amount)}</b>
        {receipt.submittedAt &&
          ` · 제출 ${formatMonthDayTime(receipt.submittedAt)}`}
      </div>

      <ModalLabel required className="text-sz-n-700">
        반려 사유
      </ModalLabel>
      <select
        aria-label="반려 사유"
        className={`${SELECT_CLASS} w-full`}
        style={SELECT_CHEVRON_STYLE}
        value={reason}
        onChange={event => setReason(event.target.value)}
      >
        <option value="" disabled>
          반려 사유를 선택해 주세요
        </option>
        {REJECT_REASONS.map(item => (
          <option key={item} value={item}>
            {item}
          </option>
        ))}
      </select>

      <div className="mt-3.5">
        <ModalLabel
          className="text-sz-n-700"
          required={other}
          optionalText={other ? undefined : "(선택)"}
        >
          상세 내용
        </ModalLabel>
        <textarea
          aria-label="상세 내용"
          className={TEXTAREA_CLASS}
          placeholder={
            other
              ? "반려하는 이유를 적어 주세요"
              : "다시 발급할 때 참고할 내용을 적어 주세요"
          }
          value={memo}
          onChange={event => setMemo(event.target.value)}
        />
        {tooLong && (
          <div className={ERR_CLASS}>
            사유와 상세 내용을 합쳐 {REASON_MAX.toLocaleString("ko-KR")}자까지
            보낼 수 있어요
          </div>
        )}
      </div>

      <p className="mt-3 text-[11px] leading-[1.6] text-sz-n-600">
        사유와 상세 내용은 인플루언서에게 그대로 전달돼요 · 다시 올리면
        2영업일을 새로 세요
      </p>
    </ModalShell>
  )
}
