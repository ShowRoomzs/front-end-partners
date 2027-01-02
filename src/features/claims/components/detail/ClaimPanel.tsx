import { confirm } from "@/common/components/ConfirmModal/confirm"
import {
  PanelActions,
  PanelCard,
  PanelFine,
  PanelHistory,
  PanelStatus,
  PanelSteps,
} from "@/common/components/DetailLayout/DetailLayout"
import toast from "@/common/lib/toast"
import Btn from "@/features/contracts/components/shared/Btn"
import {
  ERR_CLASS,
  SELECT_CLASS,
} from "@/features/contracts/components/shared/styles"
import { FORM_SELECT_CHEVRON_STYLE } from "@/features/contracts/constants/params"
import {
  FormLabel,
  InfoTip,
} from "@/features/claims/components/detail/DetailParts"
import type { useOverturnForm } from "@/features/claims/hooks/useOverturnForm"
import type { useRejectForm } from "@/features/claims/hooks/useRejectForm"
import {
  CARRIER_OPTIONS,
  SELLER_BORNE_INTAKE_LABEL,
  SELLER_BORNE_REASONS,
} from "@/features/claims/constants/params"
import {
  useClaimMutations,
  useGetClaimDetail,
} from "@/features/claims/hooks/useClaimQueries"
import type {
  ClaimDetailResponse,
  ClaimListItem,
  DeliveryCarrier,
} from "@/features/claims/types"
import {
  formatMonthDay,
  formatMonthDayTime,
  formatWon,
} from "@/features/claims/utils/format"
import { canOverturnOf } from "@/features/claims/utils/inspection"
import { claimSteps } from "@/features/claims/utils/progress"
import { splitClaimIdOf } from "@/features/claims/utils/split"
import InvoiceInput from "@/features/orders/components/shared/InvoiceInput"
import { formatTrackingNumber } from "@/features/orders/utils/view"
import { cn } from "@/lib/utils"
import { isAxiosError } from "axios"
import { useEffect, useState } from "react"
import type { ReactNode } from "react"

export type OpenForm = "REJECT" | "OVERTURN" | null

/** 통과 확정에 쓰는 값 — 왼쪽 「배송비는 브랜드가 부담」 체크와 같이 움직인다 */
export interface PassState {
  armed: boolean
  setArmed: (armed: boolean) => void
  /** 통과하면 나갈 환불액 — 교환이거나 같은 박스 판정이 남았으면 null */
  refund: number | null
  boxUndecided: boolean
  onConfirm: () => void
  isPending: boolean
}

/**
 * 상세 오른쪽 패널(시안 11 A안) — 상태 한 문장 → 5단계 → 구매확정 타이머 → 버튼 → 안내 한 줄, 그 아래 처리 이력.
 * **행동 버튼은 여기에만** 둔다. 판정은 서버 `actions`가 여는 만큼만 보인다.
 */
export default function ClaimPanel(props: {
  detail: ClaimDetailResponse
  openForm: OpenForm
  onOpenForm: (form: OpenForm) => void
  pass: PassState
  rejectForm: ReturnType<typeof useRejectForm>
  overturnForm: ReturnType<typeof useOverturnForm>
}) {
  const { detail } = props
  const { summary, actions, purchaseConfirm: timer } = detail
  const isInspecting = actions.canPass || actions.canReject

  return (
    <>
      <PanelCard>
        <PanelStatus {...statusOf(detail, props.openForm)} />
        <PanelSteps steps={claimSteps(detail)} />
        {isInspecting && (
          <div className="mt-3 flex items-center gap-1.5 border-t border-sz-n-100 pt-2.5 text-[12px] text-sz-n-600">
            구매확정 타이머
            <b className="font-semibold text-sz-warning-text">
              {timer?.paused && timer.remainingDays !== null
                ? `정지 · 남은 ${timer.remainingDays}일`
                : "정지"}
            </b>
            <InfoTip>
              반품·교환 요청 시점부터 정지 · 철회되면 남은 일수부터 재개
            </InfoTip>
          </div>
        )}

        {actions.canConfirmReceipt && <ReceiveActions detail={detail} />}
        {isInspecting && <InspectActions {...props} />}
        {(actions.canRegisterReshipment || actions.canUpdateReshipment) && (
          <ReshipActions detail={detail} />
        )}
        {summary.status === "REJECT_HOLD" && <HoldActions detail={detail} />}
        {summary.stage === "DONE" && <DoneFine detail={detail} />}
      </PanelCard>

      {/* 반려 양식을 쓰는 동안은 이력을 접어 둔다(B1r) */}
      {props.openForm !== "REJECT" && (
        <PanelHistory
          title="처리 이력"
          items={detail.history.map(item => ({
            label: historyText(
              item.detail
                ? `${item.eventLabel} · ${item.detail}`
                : item.eventLabel
            ),
            at: `${formatMonthDayTime(item.occurredAt)} · ${historyText(item.actorLabel)}`,
          }))}
        />
      )}
    </>
  )
}

/** 서버 이력 문구를 화면 용어로 — 운영자 → 운영팀 · 재배송비 → 재발송비 · 송장번호는 네 자리씩 띄운다 */
function historyText(text: string) {
  return text
    .replaceAll("운영자", "운영팀")
    .replaceAll("재배송비", "재발송비")
    .replace(
      /(택배|통운|로지스) (\d{9,14})(?!\d)/g,
      (_, carrier, number) => `${carrier} ${formatTrackingNumber(number)}`
    )
}

/** 패널 맨 위 — 지금 상태 한 문장과 보조 한 줄 */
function statusOf(
  detail: ClaimDetailResponse,
  openForm: OpenForm
): { title: ReactNode; sub?: ReactNode } {
  const { summary, actions } = detail
  const due = summary.inspectDueAt
    ? `검수 기한 ${formatMonthDay(summary.inspectDueAt)}`
    : undefined
  const isExchange = summary.type === "EXCHANGE"

  if (openForm === "REJECT") {
    return { title: "반려 사유를 입력해 주세요", sub: due }
  }
  if (openForm === "OVERTURN") {
    return {
      title: "사유 번복 근거를 입력해 주세요",
      sub: "단순 변심으로 재분류",
    }
  }
  if (actions.canPass || actions.canReject) {
    return {
      title: "검수해 주세요",
      sub: [due, isExchange ? "교환" : "통과하면 PG 자동 환불"]
        .filter(Boolean)
        .join(" · "),
    }
  }

  const isRejectReturn = summary.reshipReason === "REJECT_RETURN"
  switch (summary.status) {
    case "REQUESTED":
    case "PAYMENT_PENDING":
      return {
        title: "소비자의 회수 송장을 기다려요",
        sub: "소비자가 아직 회수 송장을 입력하지 않았어요",
      }
    case "COLLECTING":
      return {
        title: "상품을 회수하고 있어요",
        sub: "상품이 도착하면 입고 확인을 눌러 주세요",
      }
    case "ARRIVED":
      return {
        title: "입고 확인을 해 주세요",
        sub: due ?? "택배가 도착했어요",
      }
    case "RESHIP_READY":
      return isRejectReturn
        ? {
            title: "반송 송장을 등록해 주세요",
            sub: `회수한 원래 상품 ${summary.quantity}개를 돌려보내요`,
          }
        : {
            title: "재발송 송장을 등록해 주세요",
            sub: `교환 옵션 ${summary.quantity}개를 보내요`,
          }
    case "RESHIPPING":
      return {
        title: isRejectReturn
          ? "상품을 돌려보내고 있어요"
          : "교환 상품을 보내고 있어요",
        sub: "도착하면 완료돼요",
      }
    case "REFUND_PENDING":
      return {
        title: "환불을 기다리고 있어요",
        sub: "같은 박스 판정이 모두 완료되면 PG가 자동으로 환불해요",
      }
    case "REJECT_HOLD":
      return holdStatus(detail)
  }

  const code = summary.outcome?.code
  const completedAt = formatMonthDay(summary.completedAt)
  if (code === "REFUNDED") {
    return summary.dispute?.accepted
      ? {
          title: "이의가 받아들여져 환불됐어요",
          sub: `${formatMonthDay(summary.dispute.acceptedAt)} 운영팀 인용 · ${completedAt} 환불`,
        }
      : {
          title: "환불이 완료됐어요",
          sub: `${summary.amount !== null ? `${formatWon(summary.amount)} · ` : ""}${formatMonthDayTime(summary.completedAt)} PG 자동`,
        }
  }
  if (code === "EXCHANGED") {
    return {
      title: "교환이 완료됐어요",
      sub: detail.result?.confirmDueAt
        ? `${formatMonthDay(detail.result.confirmDueAt)} 구매확정 예정`
        : `${completedAt} 도착`,
    }
  }
  if (code === "REJECTED") {
    return {
      title: "반려로 확정됐어요",
      sub:
        detail.result?.rejectionEnd === "DISPOSED"
          ? `${formatMonthDay(detail.result.disposedAt)} 보관 기간 만료 · 폐기 기록`
          : `${completedAt} 원래 상품 반송 완료`,
    }
  }
  return {
    title: "종료된 신청이에요",
    sub: "검수 전에 신청이 사라졌어요 · 환불도 반송도 없어요",
  }
}

function holdStatus(detail: ClaimDetailResponse) {
  const { dispute, reshipFee, storage } = detail.summary
  if (dispute?.deadlinePaused && !dispute.accepted) {
    return {
      title: dispute.filed
        ? "운영팀이 소비자 이의를 확인하고 있어요"
        : "같은 박스의 소비자 이의를 확인하고 있어요",
      sub: "결제 · 보관 기한이 멈췄어요 · 브랜드가 할 일은 없어요",
    }
  }
  if (detail.actions.canDispose) {
    return {
      title: "보관 기한이 지났어요",
      sub: "상품을 폐기했다면 기록해 주세요",
    }
  }
  const overturned = detail.inspection?.result === "REASON_OVERTURNED"
  return {
    title: overturned
      ? "소비자의 교환 배송비 결제를 기다려요"
      : "소비자의 재발송비 결제를 기다려요",
    sub: reshipFee?.dueAt
      ? `결제 기한 ${formatMonthDay(reshipFee.dueAt)}`
      : storage?.storageDueAt
        ? `보관 기한 ${formatMonthDay(storage.storageDueAt)}`
        : undefined,
  }
}

function ReceiveActions({ detail }: { detail: ClaimDetailResponse }) {
  const mutations = useClaimMutations()
  const handleReceive = async () => {
    try {
      const result = await mutations.receive.mutateAsync([
        detail.summary.claimId,
      ])
      if (result.skipped.length > 0) {
        toast.error(result.skipped[0].message)
        return
      }
      toast.success("입고 확인했어요. 검수 기한 안에 검수를 마쳐 주세요.")
    } catch {
      // 토스트는 apiInstance가 띄운다
    }
  }
  return (
    <>
      <PanelActions>
        <Btn
          variant="primary"
          isLoading={mutations.receive.isPending}
          onClick={handleReceive}
        >
          입고 확인
        </Btn>
      </PanelActions>
      <PanelFine>
        상품이 도착했을 때 눌러 주세요 · 되돌릴 수 없어요 · 검수 기한은 상품을
        돌려받은 날부터 세요
      </PanelFine>
    </>
  )
}

function InspectActions(props: {
  detail: ClaimDetailResponse
  openForm: OpenForm
  onOpenForm: (form: OpenForm) => void
  pass: PassState
  rejectForm: ReturnType<typeof useRejectForm>
  overturnForm: ReturnType<typeof useOverturnForm>
}) {
  const { detail, openForm, onOpenForm, pass, rejectForm, overturnForm } = props
  const { actions, summary } = detail
  const isExchange = summary.type === "EXCHANGE"
  const canOverturn = canOverturnOf(detail)

  if (openForm === "REJECT") {
    return (
      <>
        <PanelActions>
          <Btn
            variant="dangerSolid"
            disabled={!rejectForm.canSubmit}
            isLoading={rejectForm.isPending}
            onClick={rejectForm.submit}
          >
            반려 제출
          </Btn>
          <Btn
            variant="ghost"
            className="text-sz-n-500"
            onClick={() => onOpenForm(null)}
          >
            취소
          </Btn>
        </PanelActions>
        <PanelFine>
          제출과 동시에 반려가 확정되고 사유 · 증빙이 소비자에게 전달돼요
        </PanelFine>
      </>
    )
  }

  if (openForm === "OVERTURN") {
    const { charge } = overturnForm
    return (
      <>
        <PanelActions>
          <Btn
            variant="primary"
            disabled={!overturnForm.canSubmit}
            isLoading={overturnForm.isPending}
            onClick={overturnForm.submit}
          >
            사유 번복 제출
          </Btn>
          <Btn
            variant="ghost"
            className="text-sz-n-500"
            onClick={() => onOpenForm(null)}
          >
            취소
          </Btn>
        </PanelActions>
        <PanelFine>
          제출하면 소비자 책임으로 바뀌고{" "}
          {isExchange
            ? "교환 배송비가 청구돼요"
            : pass.boxUndecided
              ? "같은 박스 판정이 완료되면 환불돼요"
              : charge?.initialFeeFixed
                ? `${formatWon(charge.refundAfter)}이 환불돼요`
                : "배송비를 뺀 금액이 환불돼요"}
        </PanelFine>
      </>
    )
  }

  if (pass.armed) {
    return (
      <>
        <PanelActions>
          <Btn
            variant="primary"
            isLoading={pass.isPending}
            onClick={pass.onConfirm}
          >
            {isExchange
              ? "통과 확정 · 재발송 처리"
              : pass.boxUndecided || pass.refund === null
                ? "통과 확정"
                : `${formatWon(pass.refund)} 환불 확정`}
          </Btn>
          <Btn variant="ghost" onClick={() => pass.setArmed(false)}>
            취소
          </Btn>
        </PanelActions>
        <PanelFine>
          확정하면 되돌릴 수 없어요
          {pass.boxUndecided &&
            !isExchange &&
            " · 같은 박스 판정이 완료되면 환불돼요"}
        </PanelFine>
      </>
    )
  }

  return (
    <>
      <PanelActions>
        {actions.canPass && (
          <Btn variant="primary" onClick={() => pass.setArmed(true)}>
            {isExchange ? "검수 통과 · 재발송 처리" : "검수 통과"}
          </Btn>
        )}
        {canOverturn && (
          <Btn variant="secondary" onClick={() => onOpenForm("OVERTURN")}>
            사유 번복
          </Btn>
        )}
        {actions.canReject && (
          <Btn variant="secondary" onClick={() => onOpenForm("REJECT")}>
            검수 반려
          </Btn>
        )}
      </PanelActions>
      <PanelFine>
        {isExchange
          ? `통과 = 교환 옵션 출고 후 송장 등록 · ${canOverturn ? "사유 번복 = 교환 배송비 소비자 결제 · " : ""}반려 = 교환 취소`
          : `통과를 누르면 환불 금액으로 한 번 더 확인해요${canOverturn ? " · 사유 번복 = 단순 변심으로 바꾸고 배송비를 빼요" : ""}`}
      </PanelFine>
    </>
  )
}

function errorMessage(error: unknown, fallback: string) {
  if (isAxiosError(error)) {
    return (error.response?.data?.message as string | undefined) ?? fallback
  }
  return fallback
}

/** 일부 반려로 갈라진 반송 건(시안 11 B1s) — 이 건에는 환불이 없고 원래 건에서 나간다 */
function originRefundFine(origin: ClaimListItem | undefined) {
  const code = origin?.outcome?.code
  // 접수번호는 숫자로 끝난다 — 읽는 소리에 받침이 없는 2 · 4 · 5 · 9만 「는」
  const number = `${origin?.claimNumber}${/[2459]$/.test(origin?.claimNumber ?? "") ? "는" : "은"}`
  if (code === "REFUND_PENDING") {
    return `환불 없음 · 원래 건 ${number} 환불 진행 중`
  }
  if (code === "REFUNDED") {
    return `환불 없음 · 원래 건 ${number} 환불 완료`
  }
  return null
}

/** 재발송 송장 등록 · 수정 — 패널 안에서 바로 입력한다 */
function ReshipActions({ detail }: { detail: ClaimDetailResponse }) {
  const { summary, actions } = detail
  const mutations = useClaimMutations()
  const isUpdate = actions.canUpdateReshipment && !actions.canRegisterReshipment
  const [carrier, setCarrier] = useState<DeliveryCarrier | "">(
    summary.reshipCarrier ?? ""
  )
  const [tracking, setTracking] = useState(summary.reshipTrackingNumber ?? "")
  const [error, setError] = useState<string | null>(null)
  // 처음에는 버튼만 — 누르면 택배사 · 송장번호 칸이 열린다(B1s)
  const [editing, setEditing] = useState(false)
  const { data: origin } = useGetClaimDetail(splitClaimIdOf(detail))

  useEffect(() => {
    setCarrier(summary.reshipCarrier ?? "")
    setTracking(summary.reshipTrackingNumber ?? "")
  }, [summary.reshipCarrier, summary.reshipTrackingNumber])

  const pending =
    mutations.registerReshipments.isPending ||
    mutations.updateReshipment.isPending

  const handleSubmit = async () => {
    if (!carrier) return
    setError(null)
    try {
      if (isUpdate) {
        await mutations.updateReshipment.mutateAsync({
          claimId: summary.claimId,
          carrier,
          trackingNumber: tracking,
        })
        toast.success("재발송 송장을 수정했어요.")
        setEditing(false)
        return
      }
      const result = await mutations.registerReshipments.mutateAsync([
        { claimId: summary.claimId, carrier, trackingNumber: tracking },
      ])
      if (result.skipped.length > 0) {
        setError(result.skipped[0].message)
        return
      }
      toast.success("재발송 송장을 등록했어요.")
    } catch (caught) {
      setError(errorMessage(caught, "송장을 등록하지 못했어요."))
    }
  }

  const fine = isUpdate
    ? "송장은 도착 전까지 수정할 수 있어요 · 수정 내역은 이력에 남아요"
    : (originRefundFine(origin?.summary) ??
      "송장을 등록하면 재발송 중으로 바뀌고 도착하면 완료돼요")

  if (!editing) {
    return (
      <>
        <PanelActions>
          <Btn
            variant={isUpdate ? "secondary" : "primary"}
            onClick={() => setEditing(true)}
          >
            {isUpdate ? "송장 수정" : "재발송 송장 등록"}
          </Btn>
        </PanelActions>
        <PanelFine>{fine}</PanelFine>
      </>
    )
  }

  return (
    <>
      <div className="mt-3 flex flex-col gap-2 border-t border-sz-n-100 pt-3">
        <div>
          <FormLabel required>택배사</FormLabel>
          <select
            aria-label="택배사"
            value={carrier}
            onChange={event =>
              setCarrier(event.target.value as DeliveryCarrier | "")
            }
            style={FORM_SELECT_CHEVRON_STYLE}
            className={cn(SELECT_CLASS, "w-full")}
          >
            <option value="">선택해 주세요</option>
            {CARRIER_OPTIONS.map(option => (
              <option key={option.value} value={option.value}>
                {option.label}
              </option>
            ))}
          </select>
        </div>
        <div>
          <FormLabel required>송장번호</FormLabel>
          <InvoiceInput
            label="송장번호"
            value={tracking}
            placeholder="숫자만 입력"
            invalid={Boolean(error)}
            onChange={setTracking}
            className="h-9 text-[13px]"
          />
          {error && <p className={ERR_CLASS}>{error}</p>}
        </div>
      </div>
      <PanelActions>
        <Btn
          variant="primary"
          disabled={!carrier || tracking === ""}
          isLoading={pending}
          onClick={handleSubmit}
        >
          {isUpdate ? "송장 수정" : "재발송 송장 등록"}
        </Btn>
        <Btn variant="ghost" onClick={() => setEditing(false)}>
          취소
        </Btn>
      </PanelActions>
      <PanelFine>{fine}</PanelFine>
    </>
  )
}

/**
 * 반려 보류 — 고지는 시스템이 보내 브랜드 조치가 없다. 보관 기한이 지나면(서버 `actions.canDispose`)
 * 브랜드가 [폐기 완료 기록]으로 종결한다. 서버는 자동으로 닫지 않고, 기록 전까지는 소비자가 결제할 수 있다.
 */
function HoldActions({ detail }: { detail: ClaimDetailResponse }) {
  const mutations = useClaimMutations()
  const { dispute } = detail.summary
  const disputeOpen = !!dispute?.deadlinePaused && !dispute.accepted

  const handleDispose = async () => {
    if (mutations.dispose.isPending) return
    const ok = await confirm({
      type: "warn",
      title: "폐기 완료를 기록할까요?",
      content:
        "보관 기한이 지난 반려 상품을 폐기했다고 기록하고 이 건을 종료해요. 기록하면 소비자는 더 이상 재발송비를 결제할 수 없고, 되돌릴 수 없어요. 실제로 상품을 폐기한 뒤에 기록해 주세요.",
      confirmText: "폐기 완료 기록",
    })
    if (!ok) return
    try {
      await mutations.dispose.mutateAsync(detail.summary.claimId)
      toast.success("폐기 완료를 기록했어요. 이 건은 종료돼요.")
    } catch {
      // 토스트는 apiInstance가 띄운다(409 보관 기한 전 등)
    }
  }

  if (disputeOpen) {
    return (
      <PanelFine>
        {dispute.filed
          ? "받아들이면 환불로 닫히고, 받아들이지 않으면 반려가 유지돼요"
          : "이의 확인이 완료되면 멈춘 날수만큼 기한이 늘어나요"}
      </PanelFine>
    )
  }
  if (detail.inspection?.result === "REASON_OVERTURNED") {
    return <PanelFine>결제가 확인되면 재발송 탭으로 넘어가요</PanelFine>
  }
  return (
    <>
      {detail.actions.canDispose === true && (
        <PanelActions>
          <Btn
            variant="secondary"
            isLoading={mutations.dispose.isPending}
            onClick={handleDispose}
          >
            폐기 완료 기록
          </Btn>
        </PanelActions>
      )}
      <PanelFine>
        {detail.actions.canDispose === true
          ? "기록하기 전까지는 소비자가 재발송비를 결제할 수 있어요"
          : "소비자가 결제하면 재발송 탭으로 옮겨져요 · 결제가 없으면 SHOWROOMZ가 2회 이상 고지하고, 최종 고지일로부터 3개월간 보관해요"}
      </PanelFine>
    </>
  )
}

/** 끝난 건의 마지막 한 줄 */
function DoneFine({ detail }: { detail: ClaimDetailResponse }) {
  const { summary } = detail
  const text = (() => {
    switch (summary.outcome?.code) {
      case "REFUNDED":
        return summary.dispute?.accepted
          ? "상품은 브랜드가 보관해요 · 환불 금액은 정산에서 빠져요"
          : "정산에서 이 항목은 제외돼요"
      case "EXCHANGED":
      case "RESHIPPING":
        if (summary.reshipReason === "REJECT_RETURN") return null
        return SELLER_BORNE_REASONS.includes(summary.reasonCode) &&
          detail.inspection?.result !== "REASON_OVERTURNED"
          ? `${SELLER_BORNE_INTAKE_LABEL[summary.reasonCode]}이라 교환 배송비는 브랜드 부담 · 정산 금액은 그대로예요`
          : "소비자가 낸 교환 배송비는 브랜드 수취액에 더해져요"
      case "REJECTED":
        return summary.dispute?.filed
          ? "환불은 없어요"
          : "환불은 없어요 · 소비자 이의는 1:1 문의로 운영팀이 처리해요"
      default:
        return null
    }
  })()
  return text ? <PanelFine>{text}</PanelFine> : null
}
