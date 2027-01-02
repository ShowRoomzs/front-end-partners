import {
  DueBadge,
  PanelActions,
  PanelCard,
  PanelFine,
  PanelHistory,
  PanelQuietAction,
  PanelStatus,
  PanelSteps,
} from "@/common/components/DetailLayout/DetailLayout"
import SignatureBoxes from "@/features/contracts/components/detail/SignatureBoxes"
import Btn from "@/features/contracts/components/shared/Btn"
import { paymentDaysText } from "@/features/contracts/constants/labels"
import {
  CANCEL_CONSENT_PHRASE,
  TERMINATION_PENDING_TEXT,
} from "@/features/contracts/constants/provisional"
import {
  HOLD_DUE_LABEL,
  HOLD_STATUS,
  MY_SIGN_PAUSED,
  remainingText,
} from "@/features/contracts/constants/suspension"
import type { ContractDetailResponse } from "@/features/contracts/types"
import {
  buildPanelSteps,
  CLOSED_VIEWS,
  CONCLUDED_VIEWS,
  type ContractViewState,
} from "@/features/contracts/utils/contractView"
import {
  dueText,
  endOfKstDate,
  formatMonthDay,
  formatMonthDayTime,
  formatMonthDayWeek,
  fromServerDateTime,
  isPast,
} from "@/features/contracts/utils/datetime"
import { formatKRW } from "@/features/contracts/utils/format"
import { toHistoryItems } from "@/features/contracts/utils/history"
import { GbBadge } from "@/features/groupBuy/components/shared/GbParts"
import type { GroupBuyStatus, GroupBuyTone } from "@/features/groupBuy/types"
import { groupBuyStatusLabel } from "@/features/groupBuy/utils/view"
import { SUSPENSION_COPY } from "@/features/suspension"
import type { ReactNode } from "react"

interface ContractPanelProps {
  detail: ContractDetailResponse
  view: ContractViewState
  brandName: string
  /** 공구 관리와 같은 상태 배지(AK-128) — 아직 못 읽었거나 공구가 없으면 null */
  groupBuyState: {
    status: GroupBuyStatus
    label: string
    tone: GroupBuyTone
  } | null
  /** 내 계정 이용 정지 — 새로 시작하는 버튼은 숨기지 않고 끈다(시안 15 S4b) */
  suspended: boolean
  /** 공구가 열린 시각(공구 상세) — 아직 안 열렸거나 못 읽었으면 null */
  groupBuyOpenedAt: string | null
  /** 정지된 순간(UTC) — 멈춘 서명 기한이 며칠 남았는지 센다 */
  suspendedAt: string | null
  isResending: boolean
  isCanceling: boolean
  isDuplicating: boolean
  onOpenDraft: () => void
  onOpenThread: () => void
  onOpenGroupBuy: () => void
  onContactAdmin: () => void
  onCancelRequest: () => void
  onEditAfterReject: () => void
  onDelete: () => void
  onResend: () => void
  onRequestTermination: () => void
  onDuplicate: () => void
}

/**
 * 오른쪽 고정 패널(시안 08 B3c~B9 `.ck-side`) — 상태 문장 → 서명 칸 → 단계 → 버튼 → 안내 · 그 아래 이력.
 * 버튼은 전부 여기에만 있고 노출은 서버 `permissions`가 정한다. 정지 보류도 띠가 아니라 이 문장이 말한다.
 */
export default function ContractPanel(props: ContractPanelProps) {
  const { detail, view, brandName, groupBuyState } = props
  const { signature, counterparty } = detail
  const status = statusOf(props)
  const isTerminationPending = detail.terminationRequest?.status === "PENDING"
  const isConcluded = CONCLUDED_VIEWS.includes(view)
  const hold = holdOf(props)
  const signDeadline = formatMonthDay(signature.deadlineAt)

  const showSigns =
    view === "signingNone" ||
    view === "signingMine" ||
    view === "signingTheirs" ||
    view === "conclusionPending" ||
    view === "expired"

  return (
    <>
      <PanelCard>
        <PanelStatus due={status.due} title={status.title} sub={status.sub} />
        {showSigns && (
          <SignatureBoxes
            brandName={brandName}
            creatorName={counterparty.showroomName ?? "인플루언서"}
            brandSignedAt={signature.brandSignedAt}
            creatorSignedAt={signature.creatorSignedAt}
            brandPending={
              view === "expired"
                ? "미서명"
                : hold
                  ? MY_SIGN_PAUSED
                  : signature.deadlineAt
                    ? `서명 대기 · ${signDeadline}까지`
                    : "서명 대기"
            }
            creatorPending={
              view !== "expired"
                ? "서명 대기"
                : signature.counterpartyViewed
                  ? "미서명 · 계약서 열람함"
                  : "미서명 · 열람 기록 없음"
            }
          />
        )}
        <PanelSteps steps={buildPanelSteps(view, detail)} />

        {isConcluded && (
          <div className="mt-3.5 flex items-center justify-between gap-3 border-t border-sz-n-100 pt-3 text-[12px]">
            <span className="shrink-0 text-sz-n-700">공구 상태</span>
            {groupBuyState ? (
              <GbBadge tone={groupBuyState.tone}>
                {groupBuyStatusLabel(groupBuyState.status, groupBuyState.label)}
              </GbBadge>
            ) : (
              <span className="text-sz-n-500">—</span>
            )}
          </div>
        )}

        <Actions {...props} isTerminationPending={isTerminationPending} />
        <PanelFine>{hold?.fine ?? fineOf(props)}</PanelFine>
      </PanelCard>
      <PanelHistory
        items={[
          // 시안 15 S4b — 서버는 보류를 이력에 남기지 않는다. 내 정지는 시각을 알아 맨 위에 적는다
          ...(hold?.kind === "MINE" &&
          detail.status === "SIGNING" &&
          props.suspendedAt
            ? [
                {
                  label: "성립 보류 · 서명 기한 멈춤",
                  at: `${formatMonthDayTime(props.suspendedAt)} · 시스템`,
                },
              ]
            : []),
          ...toHistoryItems(
            detail.history,
            signature,
            detail.fixedFee.amount,
            detail.status === "SIGNING",
            openedOf(props)
          ),
        ]}
      />
    </>
  )
}

/**
 * 「공구 시작 · 게시물 공개 · 지급 시점 도달」(시안 08 B5b) — 공구가 시작하면 게시물이 함께 공개되고,
 * 지급 시점이 「공구 게시물 등록 후」인 원고료는 그때부터 기한을 센다.
 */
function openedOf({ detail, groupBuyOpenedAt }: ContractPanelProps) {
  if (!groupBuyOpenedAt) return null
  const { amount, trigger, paymentBaseDate } = detail.fixedFee
  const feeDue = !!amount && trigger === "POST_REGISTERED" && !!paymentBaseDate
  return {
    label: `공구 시작 · 게시물 공개${feeDue ? " · 지급 시점 도달" : ""}`,
    occurredAt: groupBuyOpenedAt,
  }
}

/**
 * 정지 보류 문장 — 서버 `sanctionHold`를 따르되, 필드가 없어도 내 정지는 계정 상태로 안다.
 * 상대 정지는 서버 값으로만 안다. 서명 · 공구 생성을 기다리는 동안에만 뜻이 있다.
 */
function holdOf({ detail, view, suspended, suspendedAt }: ContractPanelProps) {
  const kind =
    detail.sanctionHold?.kind === "MINE" || suspended
      ? "MINE"
      : detail.sanctionHold?.kind === "COUNTERPARTY"
        ? "COUNTERPARTY"
        : null
  if (!kind) {
    return null
  }
  if (detail.status === "SIGNING" && view !== "conclusionPending") {
    const remainingDays = detail.signatureRemainingDays ?? null
    if (kind === "COUNTERPARTY") {
      const copy = HOLD_STATUS.signingCounterparty
      return { ...copy, fine: remainingText(copy.fine, remainingDays), kind }
    }
    const deadline = fromServerDateTime(detail.signature.deadlineAt)
    const pausedAt = fromServerDateTime(suspendedAt)
    return {
      ...HOLD_STATUS.signingMine,
      sub: remainingText(
        HOLD_STATUS.signingMine.sub,
        remainingDays ??
          (deadline && pausedAt
            ? deadline.startOf("day").diff(pausedAt.startOf("day"), "day")
            : null)
      ),
      kind,
    }
  }
  if (view === "conclusionPending") {
    return {
      ...HOLD_STATUS[kind === "MINE" ? "creationMine" : "creationCounterparty"],
      kind,
    }
  }
  return null
}

function statusOf(props: ContractPanelProps): {
  due?: ReactNode
  title: string
  sub: string
} {
  const { detail, view } = props
  const { signature, fixedFee } = detail
  const hold = holdOf(props)
  if (hold) {
    return {
      due: (
        <DueBadge tone={hold.kind === "MINE" ? "warning" : "muted"}>
          {HOLD_DUE_LABEL}
        </DueBadge>
      ),
      title: hold.title,
      sub: hold.sub,
    }
  }
  if (detail.terminationRequest?.status === "PENDING") {
    return {
      title: TERMINATION_PENDING_TEXT.title,
      sub: TERMINATION_PENDING_TEXT.sub,
    }
  }

  const deadline = fromServerDateTime(signature.deadlineAt)
  const until = deadline
    ? `${formatMonthDayWeek(deadline)} ${deadline.format("HH:mm")}까지`
    : "서명 기한까지"
  const due = (tone: "info" | "warning") =>
    signature.deadlineAt ? (
      <DueBadge tone={tone}>{dueText(signature.deadlineAt)}</DueBadge>
    ) : undefined

  switch (view) {
    case "draft":
    case "reviewPending":
      return {
        title: "운영팀이 계약 내용을 확인하고 있어요",
        sub: "통과하면 양측에 전자서명 요청이 가요 · 그때까지 할 일은 없어요",
      }
    case "reviewRejected":
      return {
        due: <DueBadge>반려</DueBadge>,
        title: "반려됐어요 · 고쳐서 다시 요청해 주세요",
        sub: "왼쪽 맨 위 반려 사유를 반영하면 돼요",
      }
    case "signingNone":
      return {
        due: due("info"),
        title: "양측 서명을 기다리고 있어요",
        sub: `${until} · 넘기면 만료돼요`,
      }
    case "signingMine":
      return {
        due: due("info"),
        title: "인플루언서 서명을 기다리고 있어요",
        sub: `내 서명은 완료됐어요 · ${until} 상대가 서명하지 않으면 만료돼요`,
      }
    case "signingTheirs":
      return {
        due: due("warning"),
        title: "내 서명만 남았어요",
        sub: `인플루언서 서명 완료 · ${until} · 넘기면 만료되고 공구가 생성되지 않아요`,
      }
    case "conclusionPending":
      return {
        title: "계약이 성립했어요 · 공구 생성을 기다려요",
        sub: "운영팀이 서명 완료를 확인하고 공구를 만들면서 서명 PDF · 감사추적인증서를 올려요",
      }
    case "concludedNoFee":
      return {
        title: "계약이 성립됐어요",
        sub: "원고료(고정 지급)가 없는 계약이에요 · 공구는 공구 관리에서 이어져요",
      }
    case "concludedFeeDue": {
      // 지급 기한은 서버 날짜만 쓴다(AK-130 · B5b) — 아직 주지 않으면 지급 시점으로 말한다
      const payUntil = endOfKstDate(fixedFee.paymentDueDate)
      const payBy = fromServerDateTime(payUntil)
      if (payBy && payUntil && !isPast(payUntil)) {
        return {
          due: <DueBadge tone="info">{dueText(payUntil)}</DueBadge>,
          title: `원고료(고정 지급)를 ${formatMonthDayWeek(payBy)}까지 지급해 주세요`,
          sub: `${fixedFee.paymentBaseDate ? `지급 시점${fixedFee.trigger === "POST_REGISTERED" ? "(게시물 공개)" : ""}이 ${formatMonthDay(fixedFee.paymentBaseDate)}에 지났어요 · ` : ""}${formatKRW(fixedFee.amount)}을 인플루언서에게 직접 보내 주세요`,
        }
      }
      return {
        title: "계약이 성립됐어요",
        sub: `원고료(고정 지급) ${formatKRW(fixedFee.amount)}은 ${fixedFee.triggerLabel ?? "계약서에 적은 지급 시점"} ${paymentDaysText(fixedFee.paymentBusinessDays)} 내에 직접 지급해 주세요`,
      }
    }
    // 12.10에 없어진 [지급 완료 기록]을 남긴 옛 계약
    case "concludedPaid":
      return {
        title: "계약이 성립됐어요",
        sub: `원고료(고정 지급) ${formatKRW(fixedFee.amount)} 지급 완료로 기록했어요`,
      }
    case "declined":
      return {
        title: "인플루언서가 계약을 거절했어요",
        sub: "되돌릴 수 없어요 · 연결은 그대로라 조건을 바꿔 새로 보낼 수 있어요",
      }
    case "expired":
      return {
        title: "서명 기한이 지나 만료됐어요",
        sub:
          !signature.brandSignedAt && signature.creatorSignedAt
            ? "내 서명이 완료되지 않아 만료됐어요 · 스레드에서 상의한 뒤 다시 보내 보세요"
            : "거절이 아니라 응답이 없었던 건이에요 · 스레드에서 확인한 뒤 다시 보내 보세요",
      }
    case "canceled":
      return {
        title: "운영팀이 취소했어요",
        sub: "인플루언서에게도 취소 사실과 사유가 전달됐어요",
      }
    case "terminated":
      return {
        title: "계약이 해지됐어요",
        sub: "운영팀이 상대 의사를 확인해 처리했어요 · 공구는 열리지 않았어요",
      }
  }
}

function Actions(
  props: ContractPanelProps & { isTerminationPending: boolean }
) {
  const { detail, view, suspended, isTerminationPending } = props
  const { permissions, counterparty, documents } = detail
  /*
    정지 중엔 서버가 새로 시작하는 권한을 전부 false로 내린다 — 버튼이 사라지지 않게
    상태로 자리를 정하고 끈 채로 둔다(같은 문구의 툴팁).
  */
  const blocked = suspended || !!permissions.suspensionBlockedMessage
  const blockedTitle = blocked
    ? (permissions.suspensionBlockedMessage ?? SUSPENSION_COPY.blockedTooltip)
    : undefined
  const isClosed = CLOSED_VIEWS.includes(view)
  const isConcluded = CONCLUDED_VIEWS.includes(view)
  const needsMySign = view === "signingNone" || view === "signingTheirs"
  const isSigningPhase =
    needsMySign || view === "signingMine" || view === "conclusionPending"

  const thread = (label: string, primary = false) =>
    counterparty.connectionId !== null && (
      <Btn
        variant={primary ? "primary" : "secondary"}
        onClick={props.onOpenThread}
      >
        {label}
      </Btn>
    )

  return (
    <PanelActions>
      {view === "reviewPending" &&
        documents.some(doc => doc.type === "GENERATED_DRAFT") && (
          <Btn variant="secondary" onClick={props.onOpenDraft}>
            계약서 제출본 보기
          </Btn>
        )}
      {view === "reviewRejected" && (permissions.canEdit || blocked) && (
        <Btn
          variant="primary"
          disabled={blocked}
          title={blockedTitle}
          onClick={props.onEditAfterReject}
        >
          수정하고 다시 요청
        </Btn>
      )}
      {needsMySign && (permissions.canRequestResend || blocked) && (
        <Btn
          variant="primary"
          isLoading={props.isResending}
          disabled={blocked}
          title={blockedTitle}
          onClick={props.onResend}
        >
          서명 안내 다시 받기
        </Btn>
      )}
      {isConcluded && (
        <Btn variant="primary" onClick={props.onOpenGroupBuy}>
          공구 관리에서 보기 ↗
        </Btn>
      )}
      {isClosed && (permissions.canDuplicate || blocked) && (
        <Btn
          variant="primary"
          isLoading={props.isDuplicating}
          disabled={blocked}
          title={blockedTitle}
          onClick={props.onDuplicate}
        >
          이 조건으로 새 계약 작성
        </Btn>
      )}

      {isClosed
        ? thread("스레드에서 협의하기")
        : thread("인플루언서 스레드 열기", view === "signingMine")}

      {view === "reviewPending" && permissions.canCancelRequest && (
        <PanelQuietAction
          onClick={props.onCancelRequest}
          disabled={props.isCanceling}
        >
          요청 취소
        </PanelQuietAction>
      )}
      {view === "reviewRejected" && permissions.canDelete && (
        <PanelQuietAction onClick={props.onDelete}>
          작성 내용 삭제
        </PanelQuietAction>
      )}
      {permissions.canRequestTermination === true && !isTerminationPending ? (
        <PanelQuietAction onClick={props.onRequestTermination}>
          해지 요청
        </PanelQuietAction>
      ) : (
        isSigningPhase &&
        !isTerminationPending && (
          <PanelQuietAction onClick={props.onContactAdmin}>
            취소가 필요하면 운영팀에 문의
          </PanelQuietAction>
        )
      )}
    </PanelActions>
  )
}

function fineOf({ detail, view }: ContractPanelProps): string {
  const { signature, counterparty, permissions } = detail
  if (detail.terminationRequest?.status === "PENDING") {
    return TERMINATION_PENDING_TEXT.locked
  }
  // 운영팀이 서명을 아직 한 번도 옮겨 적지 않았으면 asOf가 비어 온다 — 발송 시각이 기준이다
  const asOf = `서명 현황은 운영팀이 전자계약 서비스에서 확인한 시점 기준(${formatMonthDayTime(signature.asOf ?? signature.requestedAt)})이에요`

  switch (view) {
    case "draft":
    case "reviewPending":
      return "고쳐야 하면 [요청 취소]로 작성 중으로 돌아가요 · SHOWROOMZ를 거친 결제가 없어 정산 · 환불 처리 없이 되돌릴 수 있어요"
    case "reviewRejected":
      return "다시 요청하면 운영팀 검토부터 새로 시작해요"
    case "signingNone":
    case "signingTheirs":
      return `서명은 메일 · 문자로 받은 전자서명 링크에서 해요 · [서명 안내 다시 받기]는 운영팀 스레드에 재발송 요청을 남겨요 · ${asOf}`
    case "signingMine":
      return asOf
    case "conclusionPending":
      return "서명 완료는 운영팀이 전자계약 서비스에서 확인한 것이에요(자동 통지 아님) · 아직 공구는 만들어지지 않았어요"
    case "concludedNoFee":
    case "concludedFeeDue":
    case "concludedPaid":
      if (permissions.canRequestTermination !== true) {
        return view === "concludedNoFee"
          ? "공구가 오픈된 뒤에 종료해야 하면 공구 관리의 중단 요청을 이용해 주세요"
          : "SHOWROOMZ는 지급 여부를 확인하지 않아요 · 미지급은 계약서 제7조④에 따라 당사자 간 청구로 해결해요" +
              (detail.fixedFee.paymentDueDate &&
              !isPast(endOfKstDate(detail.fixedFee.paymentDueDate))
                ? " · 이 안내는 기한이 지나면 사라져요"
                : "")
      }
      return "공구 오픈 전에 종료해야 하면 「해지 요청」 · 운영팀이 상대 의사를 확인해 처리해요 · 오픈 후에는 공구 관리의 중단 요청으로 바뀌어요"
    case "declined":
      return `원고료(고정 지급) 지급 의무는 없어졌어요 · 연결 상태: ${counterparty.connectionId === null ? "연결 없음" : "연결됨"}`
    case "expired":
      return "같은 조건으로 다시 요청하면 서명 기한이 새로 계산돼요 · 원고료(고정 지급) 지급 의무 없음"
    case "canceled":
      return `검토 통과 뒤 취소는 운영팀만 · ${CANCEL_CONSENT_PHRASE} 처리해요 · 원고료(고정 지급) 지급 의무 없음`
    case "terminated":
      return "원고료(고정 지급)를 이미 지급했다면 반환은 계약서 제19조②에 따라 인플루언서와 직접 처리해요 · SHOWROOMZ는 관여하지 않아요"
  }
}
