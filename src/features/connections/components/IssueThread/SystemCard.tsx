import { parseServerDateTime } from "@/common/utils/formatDate"
import StatusBadge, {
  type StatusBadgeVariant,
} from "@/common/components/StatusBadge/StatusBadge"
import {
  COUNTERPART_LABEL,
  otherParty,
  proposalNoun,
  proposalTitle,
} from "@/features/connections/components/IssueThread/issueView"
import {
  PARTY_LABEL,
  VIEWER_PARTY,
} from "@/features/connections/constants/params"
import type { AdjustmentView } from "@/features/connections/services/adjustmentService"
import type {
  MessageItem,
  SettlementParty,
} from "@/features/connections/services/threadService"
import {
  formatDateTime,
  formatDeadline,
  formatDeadlineTime,
  formatMessageTime,
  formatWon,
} from "@/features/connections/utils/format"
import { FLINK_CLASS } from "@/features/contracts/components/shared/styles"
import { subjectOf } from "@/features/settlement/utils/detail"
import type { ReactNode } from "react"
import { Link } from "react-router-dom"
import ThreadEventCard from "@/features/connections/components/IssueThread/ThreadEventCard"

/** 오른쪽 패널의 응답 버튼 — 어느 제안에 답하는지 함께 올린다. WITHDRAW는 요청한 쪽의 [요청 철회](기-14) */
export type AdjustmentResponse = "ACCEPT" | "COUNTER" | "WITHDRAW"

/** 시안 `.sysbar` — 가운데 회색 띠(개설 · 종료 안내) */
export function SysBar(props: { children: ReactNode }) {
  return (
    <div className="self-stretch rounded-[6px] bg-sz-n-100 px-3 py-2 text-center text-[11px] leading-[1.6] text-sz-n-500 [&_b]:text-sz-n-700">
      {props.children}
    </div>
  )
}

/** 시안 `.res` — 절차 카드(머리 배지 + 행 + 버튼 줄) */
function ResCard(props: {
  badge: string
  badgeVariant?: StatusBadgeVariant
  head: ReactNode
  children?: ReactNode
  footer?: ReactNode
}) {
  return (
    <div className="self-stretch rounded-[8px] border border-sz-n-200 bg-white px-4 py-3.5">
      <div className="mb-[9px] flex items-center gap-2 text-[12px] font-semibold text-sz-n-900">
        <StatusBadge variant={props.badgeVariant ?? "neutral"}>
          {props.badge}
        </StatusBadge>
        <span className="min-w-0">{props.head}</span>
      </div>
      {props.children}
      {props.footer && (
        <div className="mt-2.5 flex items-center justify-end gap-2 border-t border-sz-n-100 pt-2.5">
          {props.footer}
        </div>
      )}
    </div>
  )
}

function ResRow(props: { label: string; children: ReactNode }) {
  return (
    <div className="flex gap-2.5 py-[5px] text-[12px]">
      <span className="w-[84px] shrink-0 text-sz-n-600">{props.label}</span>
      <span className="flex-1 leading-[1.6] text-sz-n-900">
        {props.children}
      </span>
    </div>
  )
}

/** 대화 가운데 회색 한 줄(시안 `.th-sys`) — 이슈의 고지 · 자동 안내 */
export function SysLine(props: { children: ReactNode }) {
  return (
    <div className="self-center text-center text-[11px] leading-[1.6] text-sz-n-500">
      {props.children}
    </div>
  )
}

/** 「내가」 · 「글로우 지민이」 — 이름이 없으면 「인플루언서가」 */
function actor(type: SettlementParty | undefined, name: string | undefined) {
  if (type === VIEWER_PARTY) return "내가"
  return subjectOf(name || (type ? PARTY_LABEL[type] : COUNTERPART_LABEL))
}

/**
 * 시스템 메시지 — 절차의 기록.
 *
 * 정산 조정(시안 14 rev.11)은 한 줄로만 남긴다(요청 · 제안 · 동의 · D-1 · 종료). 금액 · 사유 · 버튼은
 * 오른쪽 패널(`IssuePanel`)이 맡는다. 계약 카드는 1:1 스레드에 한 줄 띠로 남긴다.
 */
export default function SystemCard(props: {
  message: MessageItem
  view: AdjustmentView | null
}) {
  const { message, view } = props
  const card = message.card

  if (!card) {
    return message.content ? <SysBar>{message.content}</SysBar> : null
  }

  const adjustment = card.detail?.adjustment ?? {}
  const original =
    adjustment.originalRewardAmount ?? view?.originalRewardAmount ?? null
  const time = formatMessageTime(message.createdAt)

  // 소통 스레드 자동 안내(05b) — 회색 한 줄 카드 · 브랜드 할 일만 인디고
  if (card.cardType === "THREAD_EVENT") {
    return card.event ? (
      <ThreadEventCard event={card.event} createdAt={message.createdAt} />
    ) : (
      <SysBar>{card.title}</SysBar>
    )
  }

  switch (card.cardType) {
    case "SETTLEMENT_ADJUSTMENT_OPENED": {
      const requester = view?.requesterType ?? adjustment.proposerType
      return (
        <SysLine>
          {requester && requester !== VIEWER_PARTY
            ? `${PARTY_LABEL[requester]}의 정산 조정 요청으로 이슈가 열렸어요`
            : "정산 조정 요청으로 이슈가 열렸어요"}{" "}
          · 합의 전까지 이 공구 정산은 전액 보류돼요
        </SysLine>
      )
    }

    case "SETTLEMENT_ADJUSTMENT_REQUEST":
    case "SETTLEMENT_ADJUSTMENT_COUNTER": {
      const who = actor(adjustment.proposerType, adjustment.proposerName)
      const amount =
        adjustment.rewardAmount === undefined
          ? null
          : formatWon(adjustment.rewardAmount)
      const isCounter = card.cardType === "SETTLEMENT_ADJUSTMENT_COUNTER"
      return (
        <SysLine>
          {time} · {who}{" "}
          {isCounter
            ? `${amount ? `${amount}을` : "다른 금액을"} 제안했어요`
            : `${amount ? `${amount}으로 ` : ""}조정을 요청했어요`}
          {isCounter && adjustment.reason && ` · ${adjustment.reason}`}
        </SysLine>
      )
    }

    case "SETTLEMENT_ADJUSTMENT_ACCEPTED":
    case "SETTLEMENT_ADJUSTMENT_REJECTED": {
      // 반대(REJECTED)는 없앤 응답이지만(12.09) 지난 대화의 기록은 남긴다
      const who = actor(adjustment.responderType, adjustment.responderName)
      // 답한 제안은 상대가 낸 것이다 — 「글로우 지민이 내 제안 1,150,000원에 동의했어요」
      const target = adjustment.responderType
        ? proposalTitle({
            proposerType: otherParty(adjustment.responderType),
            seq: adjustment.seq ?? 1,
          })
        : proposalNoun(adjustment.seq)
      return (
        <SysLine>
          {formatMessageTime(adjustment.respondedAt ?? message.createdAt)} ·{" "}
          {who} {target}
          {adjustment.rewardAmount !== undefined &&
            ` ${formatWon(adjustment.rewardAmount)}`}
          {card.cardType === "SETTLEMENT_ADJUSTMENT_ACCEPTED"
            ? "에 동의했어요"
            : "에 동의하지 않았어요"}
        </SysLine>
      )
    }

    case "SETTLEMENT_ADJUSTMENT_DEADLINE_NOTICE": {
      const deadline = adjustment.deadlineAt ?? view?.deadlineAt
      return (
        <SysLine>
          합의 기한 D-1 ·{" "}
          {deadline
            ? parseServerDateTime(deadline).format("MM.DD HH:mm")
            : "기한"}
          까지 합의가 없으면 원래 금액으로 확정돼요
        </SysLine>
      )
    }

    case "SETTLEMENT_ADJUSTMENT_AGREED":
      return (
        <SysLine>
          합의 완료 · 정산 보류가 풀리고 정산 관리에 바로 반영됐어요
        </SysLine>
      )

    case "SETTLEMENT_ADJUSTMENT_EXPIRED":
    case "SETTLEMENT_ADJUSTMENT_WITHDRAWN": {
      const final = adjustment.finalRewardAmount ?? original
      const withdrawnBy = adjustment.withdrawnByType ?? adjustment.agreedByType
      const cause =
        card.cardType === "SETTLEMENT_ADJUSTMENT_EXPIRED"
          ? "기한이 지나"
          : withdrawnBy
            ? `${actor(withdrawnBy, adjustment.withdrawnByName ?? adjustment.agreedByName)} 요청을 철회해`
            : "요청이 철회돼"
      return (
        <SysLine>
          {time} · {cause} 원래 금액{final !== null && ` ${formatWon(final)}`}
          으로 확정됐어요 · 정산 보류가 풀리고 정산 관리에 바로 반영됐어요
        </SysLine>
      )
    }

    case "ACCOUNT_SUSPENDED": {
      // 시안 15 S7 — 운영팀 채널의 정지 카드. 이의 신청은 별도 폼 없이 이 카드 아래 일반 답글로 받는다
      const sanction = card.detail?.sanction ?? {}
      return (
        <ResCard
          badge="계정 이용 정지"
          badgeVariant="danger"
          head={`시스템 · ${formatDateTime(card.detail?.processedAt ?? message.createdAt)}`}
          footer={
            <div className="flex flex-1 items-center justify-between gap-2">
              <span className="text-[11px] text-sz-n-500">
                이의 신청은 이 카드 아래 답글로 남겨 주세요
              </span>
              {sanction.payoutHeld && (
                <Link
                  to="/store/basic?tab=settlement"
                  className={`${FLINK_CLASS} text-[12px]`}
                >
                  정산 계좌 변경 요청
                </Link>
              )}
            </div>
          }
        >
          <ResRow label="사유">
            {sanction.reasonLabel ?? card.detail?.reasonLabel ?? "—"}
          </ResRow>
          {sanction.reasonDetail && (
            <ResRow label="상세 사유">{sanction.reasonDetail}</ResRow>
          )}
          {/* 1021 이후 카드에만 있는 값 — 배너(S1)와 같은 표기 */}
          {sanction.endsOn && (
            <ResRow label="정지 기간">
              ~ {formatDeadline(sanction.endsOn)}
              {sanction.periodDays != null && `(${sanction.periodDays}일)`}
              {sanction.autoReleaseAt &&
                ` · 자동 해제일 ${formatDeadline(sanction.autoReleaseAt)}`}
            </ResRow>
          )}
          {sanction.appealDeadlineAt && (
            <ResRow label="이의 신청 기한">
              {formatDeadline(sanction.appealDeadlineAt)}까지
            </ResRow>
          )}
          <ResRow label="못 하는 일">
            상품 등록 · 미진열 상품 다시 진열 · 계약 작성과 검토 요청 · 연결
            요청 · 공구 기간 연장 요청
          </ResRow>
          <ResRow label="그대로 되는 일">
            주문 처리 · 반품·교환 · 문의 답변 · 진행 중 공구 판매 · 정산 조회 ·
            탈퇴 신청
          </ResRow>
          <ResRow label="정산">
            브랜드 몫은 정지가 풀리면 다음 영업일에 지급돼요
          </ResRow>
        </ResCard>
      )
    }

    case "ACCOUNT_SUSPENSION_RELEASED": {
      const sanction = card.detail?.sanction ?? {}
      return (
        <ResCard
          badge="정지 해제"
          badgeVariant="success"
          head={`시스템 · ${formatDateTime(card.detail?.processedAt ?? message.createdAt)}`}
        >
          <ResRow label="사유">
            {sanction.reasonLabel ?? card.detail?.reasonLabel ?? "—"}
          </ResRow>
          {sanction.reasonDetail && (
            <ResRow label="메모">{sanction.reasonDetail}</ResRow>
          )}
        </ResCard>
      )
    }

    case "CONTRACT_CLOSE_CONSENT_REQUEST":
    case "CONTRACT_TERMINATED": {
      // 기-05 · 06 — 동의는 버튼이 아니라 이 카드 아래 답글로 받는다(운영자가 확인)
      const notice = card.detail?.notice ?? {}
      const isResult = card.cardType === "CONTRACT_TERMINATED"
      return (
        <ResCard
          badge={isResult ? "계약 해지" : card.title}
          head={`시스템 · ${formatDateTime(message.createdAt)}`}
          footer={
            isResult ? undefined : (
              <span className="flex-1 text-[11px] text-sz-n-500">
                동의 여부는 이 카드 아래 답글로 남겨 주세요
              </span>
            )
          }
        >
          <ResRow label="계약">
            {[card.contractNumber, card.groupBuyTitle]
              .filter(Boolean)
              .join(" · ") || "—"}
          </ResRow>
          {notice.body && (
            <ResRow label={isResult ? "설명" : "요청 내용"}>
              {notice.body}
            </ResRow>
          )}
          {isResult && notice.groupBuyClosed != null && (
            <ResRow label="공구">
              {notice.groupBuyClosed
                ? `만들어진 공구${notice.groupBuyNumber ? `(${notice.groupBuyNumber})` : ""}도 함께 종료됐어요`
                : "만들어진 공구가 없어요"}
            </ResRow>
          )}
        </ResCard>
      )
    }

    case "GROUP_BUY_SUSPENSION_NOTICE": {
      // 기-21 — 중단 예고 · 의견 요청. 양측에 같은 기한으로 가고, 의견은 답글로 받는다
      const notice = card.detail?.notice ?? {}
      return (
        <ResCard
          // 서버 제목(「직권 중단 사전 통지 · 소명 요청」) 대신 화면 말로(AK-51)
          badge="공구 중단 예고"
          badgeVariant="warning"
          head={`시스템 · ${formatDateTime(message.createdAt)}`}
          footer={
            <span className="flex-1 text-[11px] text-sz-n-500">
              의견은 이 카드 아래 답글로 남겨 주세요
            </span>
          }
        >
          {card.groupBuyTitle && (
            <ResRow label="공구">
              {[notice.groupBuyNumber, card.groupBuyTitle]
                .filter(Boolean)
                .join(" · ")}
            </ResRow>
          )}
          {notice.reasonClauseLabel && (
            <ResRow label="근거">{notice.reasonClauseLabel}</ResRow>
          )}
          {notice.body && <ResRow label="통지 내용">{notice.body}</ResRow>}
          {notice.executeScheduledAt && (
            <ResRow label="중단 예정">
              {formatDeadlineTime(notice.executeScheduledAt)}
            </ResRow>
          )}
          {notice.appealDeadlineAt && (
            <ResRow label="의견 제출 기한">
              {formatDeadlineTime(notice.appealDeadlineAt)}까지
            </ResRow>
          )}
          {notice.counterpartyName && notice.counterpartyType && (
            <ResRow label="상대 통지">
              {PARTY_LABEL[notice.counterpartyType]}({notice.counterpartyName}
              )에도 같은 안내가 갔어요
            </ResRow>
          )}
        </ResCard>
      )
    }

    default:
      // 계약 카드 — 1:1 스레드의 절차 기록. 처리는 계약 관리에서 한다
      return (
        <SysBar>
          <b>{card.title}</b>
          {[card.contractNumber, card.groupBuyTitle].some(Boolean) &&
            ` · ${[card.contractNumber, card.groupBuyTitle]
              .filter(Boolean)
              .join(" ")}`}
        </SysBar>
      )
  }
}
