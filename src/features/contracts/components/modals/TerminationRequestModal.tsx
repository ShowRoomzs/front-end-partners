import { ModalShell } from "@/common/components/ModalShell/ModalShell"
import Notice from "@/common/components/Notice/Notice"
import { formatDateTimeShort } from "@/common/utils/formatDate"
import Btn from "@/features/contracts/components/shared/Btn"
import {
  FORM_SELECT_CHEVRON_STYLE,
  TERMINATION_REASON_OPTIONS,
} from "@/features/contracts/constants/params"
import {
  SELECT_CLASS,
  TEXTAREA_CLASS,
} from "@/features/contracts/components/shared/styles"
import { TermRow, Terms } from "@/features/contracts/components/shared/Terms"
import { TERMINATION_MEMO_MAX_LENGTH } from "@/features/contracts/constants/provisional"
import type {
  ContractTerminationReasonCode,
  ContractTerminationRequestBody,
} from "@/features/contracts/types"
import { formatKRW } from "@/features/contracts/utils/format"
import { cn } from "@/lib/utils"
import { useState } from "react"

export interface TerminationRequestModalProps {
  /** 공구명 — 작성 중 미입력이면 null */
  title: string | null
  counterpartyName: string | null
  /** 계약 성립(양측 서명 완료) 시각 — 없으면 줄째 뺀다 */
  establishedAt: string | null
  /** 공구 오픈 예정(= 공구 시작 일시) */
  openAt: string | null
  /** 원고료(고정 지급)가 있으면 제19조② 반환 안내 줄을 넣는다(요청서 J-4) */
  fixedFeeAmount: number | null
  isPending: boolean
  onClose: () => void
  onConfirm: (body: ContractTerminationRequestBody) => void
}

/**
 * 07 계약 C9 = 08 공구 C4 — 해지 요청 창 하나(1220 · 요청서 Y-7 · 시안 08 rev.22 · 09 rev.9).
 * 계약 체결완료와 공구 준비중 · 준비완료 어디서 눌러도 이 창이다. 사유 4종(서버 `SuspensionReasonCode`) +
 * 운영팀에 전달할 메모(기타면 필수 · 서버 GROUP_BUY_REASON_MEMO_REQUIRED와 같은 규칙) + 확인 상자.
 * 사유를 안 고르면(기타면 메모도) [해지 요청]이 꺼진 채 — 에러 문구는 없다.
 * 보낸 요청은 취소할 수 없다(Y-8) — 화면은 검토 중 모습(07 B5r · 08 B3r)으로 바뀐다.
 */
export default function TerminationRequestModal(
  props: TerminationRequestModalProps
) {
  const {
    title,
    counterpartyName,
    establishedAt,
    openAt,
    fixedFeeAmount,
    isPending,
    onClose,
    onConfirm,
  } = props
  const [reasonCode, setReasonCode] = useState<
    ContractTerminationReasonCode | ""
  >("")
  const [memo, setMemo] = useState("")
  const trimmed = memo.trim()
  const isValid = reasonCode !== "" && (reasonCode !== "ETC" || trimmed !== "")
  const hasFee = fixedFeeAmount !== null && fixedFeeAmount > 0

  return (
    <ModalShell
      isOpen
      title="계약 해지를 요청할까요?"
      width={480}
      onClose={onClose}
      bodyClassName="p-5 text-[12px] leading-[1.7] text-sz-n-700"
      footer={
        <>
          <Btn variant="ghost" onClick={onClose}>
            닫기
          </Btn>
          <Btn
            variant="danger"
            disabled={!isValid}
            isLoading={isPending}
            onClick={() =>
              reasonCode !== "" &&
              isValid &&
              onConfirm({ reasonCode, memo: trimmed === "" ? null : trimmed })
            }
          >
            해지 요청
          </Btn>
        </>
      }
    >
      <Terms className="mb-4 px-3">
        <TermRow label="계약" labelWidth={96} className="py-2">
          {title ?? "(공구명 미입력)"}{" "}
          <span className="text-sz-n-500">· {counterpartyName ?? "—"}</span>
        </TermRow>
        {establishedAt && (
          <TermRow
            label="계약 성립"
            labelWidth={96}
            className="py-2 tabular-nums"
          >
            {formatDateTimeShort(establishedAt)}
          </TermRow>
        )}
        <TermRow
          label="공구 오픈"
          labelWidth={96}
          className="py-2 tabular-nums"
        >
          {openAt ? `${formatDateTimeShort(openAt)} 예정` : "—"}
        </TermRow>
      </Terms>

      <label
        htmlFor="termination-reason"
        className="mb-1 block text-[12px] font-medium text-sz-n-600"
      >
        해지 사유<span className="ml-0.5 text-sz-danger-text">*</span>
      </label>
      <select
        id="termination-reason"
        className={cn(SELECT_CLASS, "w-full")}
        style={FORM_SELECT_CHEVRON_STYLE}
        value={reasonCode}
        onChange={event =>
          setReasonCode(
            event.target.value as ContractTerminationReasonCode | ""
          )
        }
      >
        <option value="">해지 사유를 선택해 주세요</option>
        {TERMINATION_REASON_OPTIONS.map(option => (
          <option key={option.value} value={option.value}>
            {option.label}
          </option>
        ))}
      </select>

      <label
        htmlFor="termination-memo"
        className="mb-1 mt-4 block text-[12px] font-medium text-sz-n-600"
      >
        운영팀에 전달할 메모
        <span className="ml-1 font-normal text-sz-n-400">
          선택 · 기타를 고르면 필수
        </span>
      </label>
      <textarea
        id="termination-memo"
        className={TEXTAREA_CLASS}
        maxLength={TERMINATION_MEMO_MAX_LENGTH}
        placeholder="해지가 필요한 상황을 구체적으로 적어 주세요"
        value={memo}
        onChange={event => setMemo(event.target.value)}
      />

      <Notice tone="consent" className="mt-4 flex flex-col gap-2">
        <div>
          <b className="font-semibold text-sz-n-900">
            해지가 처리되면 되돌릴 수 없어요
          </b>
        </div>
        <div className="leading-[1.8]">
          ·{" "}
          <b className="font-semibold text-sz-n-900">
            운영팀이 인플루언서 의사를 확인해 처리해요
          </b>
          . 처리되기 전까지 계약은 계약 성립으로 남고, 공구가 열리면 해지가
          아니라 공구 관리의 중단 요청으로 바뀌어요
          <br />· 아직 판매가 시작되지 않아 주문 환불은 생기지 않아요
          {hasFee && (
            <>
              <br />· 원고료(고정 지급) {formatKRW(fixedFeeAmount)}을 이미
              지급했다면 반환은 계약서 제19조②에 따라{" "}
              <b className="font-semibold text-sz-n-900">인플루언서와 직접</b>{" "}
              처리해요. SHOWROOMZ는 관여하지 않아요
            </>
          )}
          <br />· 예약된 게시물은 공개되지 않아요
          <br />· 다시 진행하려면{" "}
          <b className="font-semibold text-sz-n-900">새 계약을 작성</b>해야 해요
        </div>
      </Notice>
    </ModalShell>
  )
}
