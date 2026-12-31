import { ModalShell } from "@/common/components/ModalShell/ModalShell"
import toast from "@/common/lib/toast"
import Btn from "@/features/contracts/components/shared/Btn"
import { INPUT_CLASS } from "@/features/contracts/components/shared/styles"
import {
  RECIPIENT_STATUS_LABEL,
  SEND_METHOD_LABEL,
  WAITING_STATUSES,
} from "@/features/proposals/constants"
import { useProposalRecipients } from "@/features/proposals/hooks/useProposalQueries"
import { mmdd } from "@/features/proposals/utils/period"
import { publicLinkDeadlineText } from "@/features/proposals/utils/publicLink"
import type {
  ProposalPublicLink,
  ProposalRecipient,
  ProposalRecipientStatus,
} from "@/features/proposals/types"
import { SuspensionBlockedTip } from "@/features/suspension"
import { cn } from "@/lib/utils"
import { useState } from "react"

/** 보낸 사람 줄에 보이는 최대 수(P4 · 나머지는 [전체 보기]) */
const PANEL_ROWS = 8

/** 이름 — 미가입은 인스타 @아이디 + 회색 「미가입」(가입한 뒤엔 쇼룸명) */
function RecipientName(props: { recipient: ProposalRecipient }) {
  const { recipient } = props
  const name =
    recipient.contact?.name ??
    recipient.showroomName ??
    `@${recipient.instagramHandle ?? ""}`
  return (
    <span className="flex min-w-0 items-center gap-1.5">
      <b className="truncate font-medium text-sz-n-900">{name}</b>
      {!recipient.registered && !recipient.contact && (
        <span className="h-[17px] shrink-0 rounded-[4px] border border-sz-n-200 px-[5px] text-[10.5px] leading-4 font-medium text-sz-n-500">
          미가입
        </span>
      )}
    </span>
  )
}

/** 상태 글자 — 수락만 초록, 나머지 회색 · 기다리는 중 계열은 날짜 없이 보낸 날 */
function statusText(recipient: ProposalRecipient) {
  const label = RECIPIENT_STATUS_LABEL[recipient.status]
  const date = recipient.decidedAt ?? recipient.sentAt
  return recipient.status === "EXPIRED" ? label : `${label} · ${mmdd(date)}`
}

function CopyPhoneButton(props: { phone: string }) {
  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(props.phone)
      toast.neutral("번호를 복사했어요")
    } catch {
      toast.error("복사하지 못했어요")
    }
  }
  return (
    <Btn
      className="h-[26px] px-2 text-[11px]"
      onClick={() => void handleCopy()}
    >
      번호 복사
    </Btn>
  )
}

/** 수락한 사람만 [스레드 열기](12.16 대표) · 탈퇴한 쇼룸은 회색 글자 */
function OpenThreadButton(props: {
  recipient: ProposalRecipient
  onOpenThread: (recipient: ProposalRecipient) => void
}) {
  const { recipient, onOpenThread } = props
  if (recipient.status !== "ACCEPTED") return null
  // 공용 링크에서 연락처를 남기고 수락한 사람은 스레드가 없다(AK-122)
  if (recipient.contact)
    return <CopyPhoneButton phone={recipient.contact.phone} />
  if (recipient.withdrawn || recipient.threadId === null) {
    return (
      <span className="text-[11px] whitespace-nowrap text-sz-n-500">
        탈퇴한 쇼룸
      </span>
    )
  }
  return (
    <Btn
      className="h-[26px] px-2 text-[11px]"
      onClick={() => onOpenThread(recipient)}
    >
      스레드 열기
    </Btn>
  )
}

/** P4 오른쪽 「보낸 사람」 카드 — 최근 보낸 순 8명 + [전체 보기] + 공용 링크 줄 */
export function RecipientsCard(props: {
  /** 최근 보낸 순 앞 8명(서버 `recentRecipients`) */
  recipients: Array<ProposalRecipient>
  /** 보낸 사람 전체 수 */
  recipientCount: number
  publicLink: ProposalPublicLink | null
  onOpenAll: () => void
  onOpenThread: (recipient: ProposalRecipient) => void
  onClosePublicLink: () => void
  /** 마감된 링크의 [링크 복사] — 같은 링크가 새 날짜로 다시 열린다(P4k) */
  onCopyPublicLink: () => void
  onOpenNewLink: () => void
  isOpeningLink: boolean
  /** 정지 중에는 새 링크를 만들 수 없다([보내기]와 같음) */
  isSuspended: boolean
}) {
  const {
    recipients,
    recipientCount,
    publicLink,
    onOpenAll,
    onOpenThread,
    onClosePublicLink,
    onCopyPublicLink,
    onOpenNewLink,
    isOpeningLink,
    isSuspended,
  } = props
  const deadline = publicLink?.replyDeadlineAt ?? null
  const deadlineText = deadline
    ? publicLink?.expired
      ? `${mmdd(deadline)}에 마감됐어요`
      : publicLinkDeadlineText(deadline)
    : null
  return (
    <div className="rounded-[8px] border border-sz-n-200 bg-white px-[18px] py-4">
      <div className="pb-2 text-[11px] font-semibold text-sz-n-500">
        보낸 사람
      </div>
      {recipients.length === 0 ? (
        <div className="text-[12px] text-sz-n-500">아직 보낸 사람이 없어요</div>
      ) : (
        <ul className="m-0 list-none p-0">
          {recipients.slice(0, PANEL_ROWS).map(recipient => (
            <li
              key={recipient.recipientId}
              className="flex items-center justify-between gap-2.5 border-b border-sz-n-100 py-[7px] text-[12px] last:border-b-0"
            >
              <RecipientName recipient={recipient} />
              <span className="flex shrink-0 items-center gap-2">
                <span
                  className={cn(
                    "whitespace-nowrap tabular-nums",
                    recipient.status === "ACCEPTED"
                      ? "font-medium text-sz-success-text"
                      : "text-sz-n-500"
                  )}
                >
                  {statusText(recipient)}
                </span>
                <OpenThreadButton
                  recipient={recipient}
                  onOpenThread={onOpenThread}
                />
              </span>
            </li>
          ))}
        </ul>
      )}
      {recipients.length > 0 && (
        <div className="mt-0.5 flex items-center justify-between border-t border-sz-n-100 pt-2.5 text-[11px] text-sz-n-500">
          <span className="tabular-nums">
            {recipientCount}명 중 {Math.min(PANEL_ROWS, recipients.length)}명
          </span>
          <button
            type="button"
            className="font-medium text-sz-accent-600 hover:underline"
            onClick={onOpenAll}
          >
            전체 보기
          </button>
        </div>
      )}
      {publicLink?.open && (
        <div className="mt-2.5 flex items-center gap-2.5 border-t border-sz-n-100 pt-2.5">
          <div className="min-w-0 flex-1">
            <b className="block text-[12px] font-semibold text-sz-n-900">
              공용 링크
            </b>
            <span className="block text-[11px] text-sz-n-500">
              {deadlineText && `${deadlineText} · `}가입 신청{" "}
              {publicLink.appliedCount}명
            </span>
          </div>
          {publicLink.expired ? (
            <SuspensionBlockedTip blocked={isSuspended}>
              <Btn
                className="h-[26px] shrink-0 px-2 text-[11px]"
                disabled={isSuspended}
                isLoading={isOpeningLink}
                onClick={onCopyPublicLink}
              >
                링크 복사
              </Btn>
            </SuspensionBlockedTip>
          ) : (
            <Btn
              className="h-[26px] shrink-0 px-2 text-[11px]"
              onClick={onClosePublicLink}
            >
              공용 링크 닫기
            </Btn>
          )}
        </div>
      )}
      {publicLink && !publicLink.open && (
        <div className="mt-2.5 flex items-center gap-2.5 border-t border-sz-n-100 pt-2.5">
          <div className="min-w-0 flex-1">
            <b className="block text-[12px] font-semibold text-sz-n-900">
              공용 링크
            </b>
            <span className="block text-[11px] text-sz-n-500">
              {publicLink.closedAt
                ? `${mmdd(publicLink.closedAt)}에 닫았어요`
                : "닫았어요"}{" "}
              · 가입 신청 {publicLink.appliedCount}명
            </span>
          </div>
          <SuspensionBlockedTip blocked={isSuspended}>
            <Btn
              className="h-[26px] shrink-0 px-2 text-[11px]"
              disabled={isSuspended}
              isLoading={isOpeningLink}
              onClick={onOpenNewLink}
            >
              새 링크 만들기
            </Btn>
          </SuspensionBlockedTip>
        </div>
      )}
    </div>
  )
}

type RecipientTab = "ALL" | "WAITING" | "ACCEPTED" | "REJECTED" | "CLOSED"

const TAB_STATUSES: Record<
  Exclude<RecipientTab, "ALL">,
  ReadonlyArray<ProposalRecipientStatus>
> = {
  WAITING: WAITING_STATUSES,
  ACCEPTED: ["ACCEPTED"],
  REJECTED: ["REJECTED"],
  CLOSED: ["EXPIRED", "CANCELED"],
}

const TAB_LABEL: Record<RecipientTab, string> = {
  ALL: "전체",
  WAITING: "기다리는 중",
  ACCEPTED: "수락",
  REJECTED: "거절",
  CLOSED: "기한 지남 · 취소",
}

/**
 * P4a 보낸 사람 전체 — 탭(전체 · 기다리는 중 · 수락 · 거절 · 기한 지남 · 취소) · 검색(쇼룸명 · @아이디) ·
 * 버튼은 수락한 사람의 [스레드 열기] 하나만 · [닫기] 하나.
 * 연락처를 남긴 사람이 있으면(「공구 전용 링크로 판매」 · P4j) 휴대폰 번호 · 인스타그램 두 칸이 더 있다.
 */
export function RecipientsModal(props: {
  proposalId: number
  title: string
  onClose: () => void
  onOpenThread: (recipient: ProposalRecipient) => void
}) {
  const { proposalId, title, onClose, onOpenThread } = props
  // 서버는 페이지 없이 전부 준다 — 탭 숫자 · 검색은 한 번 받은 목록에서 거른다
  const { data: recipients = [], isLoading } = useProposalRecipients(
    proposalId,
    true
  )
  const [tab, setTab] = useState<RecipientTab>("ALL")
  const [keyword, setKeyword] = useState("")
  const hasContacts = recipients.some(recipient => recipient.contact)

  const count = (key: RecipientTab) =>
    key === "ALL"
      ? recipients.length
      : recipients.filter(r => TAB_STATUSES[key].includes(r.status)).length
  const normalized = keyword.trim().replace(/^@/, "").toLowerCase()
  // 번호는 -가 없어도 찾는다
  const phoneKeyword = /^[\d\s-]+$/.test(normalized)
    ? normalized.replace(/\D/g, "")
    : ""
  const rows = recipients.filter(recipient => {
    if (tab !== "ALL" && !TAB_STATUSES[tab].includes(recipient.status))
      return false
    if (!normalized) return true
    if (
      phoneKeyword &&
      recipient.contact?.phone.replace(/\D/g, "").includes(phoneKeyword)
    )
      return true
    return [
      recipient.contact?.name,
      recipient.showroomName,
      recipient.instagramHandle,
      recipient.contact?.instagramHandle,
    ].some(value => value?.toLowerCase().includes(normalized))
  })

  return (
    <ModalShell
      isOpen
      title={`보낸 사람 · ${title}`}
      width={hasContacts ? 900 : 760}
      onClose={onClose}
      bodyClassName="p-5"
      footer={
        <>
          {!hasContacts && (
            <span className="mr-auto self-center text-[11px] text-sz-n-500">
              최근 보낸 순 · 링크 열림 · 가입 신청함은 「기다리는 중」에
              들어가요 · 한 사람은 한 줄이에요
            </span>
          )}
          <Btn onClick={onClose}>닫기</Btn>
        </>
      }
    >
      <div className="mb-3 flex items-center justify-between gap-3">
        <div className="flex gap-1">
          {(Object.keys(TAB_LABEL) as Array<RecipientTab>).map(key => (
            <button
              key={key}
              type="button"
              onClick={() => setTab(key)}
              className={cn(
                "inline-flex h-[30px] items-center gap-1 rounded-[6px] border px-2.5 text-[12px] whitespace-nowrap",
                tab === key
                  ? "border-sz-accent-500 bg-sz-accent-50 font-medium text-sz-accent-600"
                  : "border-sz-n-200 bg-white text-sz-n-600"
              )}
            >
              {TAB_LABEL[key]}
              <em
                className={cn(
                  "not-italic tabular-nums",
                  tab === key ? "text-sz-accent-600" : "text-sz-n-400"
                )}
              >
                {count(key)}
              </em>
            </button>
          ))}
        </div>
        <input
          aria-label="보낸 사람 검색"
          className={cn(INPUT_CLASS, "w-[220px] shrink-0")}
          placeholder={
            hasContacts ? "이름 · 아이디 · 번호로 찾기" : "쇼룸명 · @아이디"
          }
          value={keyword}
          onChange={event => setKeyword(event.target.value)}
        />
      </div>
      <div className="max-h-[440px] overflow-y-auto">
        <table className="w-full border-collapse text-[12px]">
          <thead>
            <tr>
              {[
                "받는 사람",
                ...(hasContacts ? ["휴대폰 번호", "인스타그램"] : []),
                "보낸 방법",
                "보낸 날",
                "상태",
                "",
              ].map(label => (
                <th
                  key={label}
                  className="sticky top-0 border-b border-sz-n-200 bg-sz-n-50 px-2 py-1.5 text-left text-[11px] font-medium whitespace-nowrap text-sz-n-500"
                >
                  {label}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {rows.map(recipient => (
              <tr key={recipient.recipientId} className="h-11">
                <td
                  className={cn(
                    hasContacts ? "w-[20%]" : "w-[30%]",
                    "border-b border-sz-n-100 px-2 py-[7px]"
                  )}
                >
                  <RecipientName recipient={recipient} />
                </td>
                {hasContacts && (
                  <>
                    <td className="border-b border-sz-n-100 px-2 whitespace-nowrap tabular-nums text-sz-n-700">
                      {recipient.contact?.phone}
                    </td>
                    <td className="border-b border-sz-n-100 px-2 text-sz-n-700">
                      {recipient.contact?.instagramHandle &&
                        `@${recipient.contact.instagramHandle.replace(/^@+/, "")}`}
                    </td>
                  </>
                )}
                <td className="w-[16%] border-b border-sz-n-100 px-2 text-sz-n-600">
                  {SEND_METHOD_LABEL[recipient.method]}
                </td>
                <td className="w-[11%] border-b border-sz-n-100 px-2 tabular-nums text-sz-n-600">
                  {mmdd(recipient.sentAt)}
                </td>
                <td
                  className={cn(
                    "border-b border-sz-n-100 px-2 tabular-nums",
                    recipient.status === "ACCEPTED"
                      ? "font-medium text-sz-success-text"
                      : WAITING_STATUSES.includes(recipient.status)
                        ? "text-sz-n-700"
                        : "text-sz-n-500"
                  )}
                >
                  {recipient.decidedAt
                    ? `${RECIPIENT_STATUS_LABEL[recipient.status]} · ${mmdd(recipient.decidedAt)}`
                    : RECIPIENT_STATUS_LABEL[recipient.status]}
                </td>
                <td className="w-[1%] border-b border-sz-n-100 px-2 text-right">
                  <OpenThreadButton
                    recipient={recipient}
                    onOpenThread={onOpenThread}
                  />
                </td>
              </tr>
            ))}
            {rows.length === 0 && (
              <tr>
                <td
                  colSpan={hasContacts ? 7 : 5}
                  className="px-4 py-9 text-center text-[12px] text-sz-n-500"
                >
                  {isLoading ? "불러오는 중…" : "해당하는 사람이 없어요"}
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </ModalShell>
  )
}

/** P4e [공용 링크 닫기] 확인 — 두 버튼이 모두 「닫기」로 읽히지 않게 왼쪽은 [취소] */
export function ClosePublicLinkModal(props: {
  isPending: boolean
  onClose: () => void
  onConfirm: () => void
}) {
  return (
    <ModalShell
      isOpen
      title="공용 링크를 닫을까요?"
      width={440}
      onClose={props.onClose}
      bodyClassName="p-5"
      footer={
        <>
          <Btn onClick={props.onClose}>취소</Btn>
          <Btn
            variant="dangerSolid"
            isLoading={props.isPending}
            onClick={props.onConfirm}
          >
            공용 링크 닫기
          </Btn>
        </>
      }
    >
      <div className="text-[12px] leading-[1.7] break-keep text-sz-n-700">
        닫은 링크는 다시 열 수 없어요. 링크를 연 사람에게는 마감 화면이 보여요.
        <p className="mt-2 mb-0">
          이미 들어온 가입 신청과 받는 사람을 넣어 보낸 링크는 그대로예요.
        </p>
      </div>
    </ModalShell>
  )
}

/** P4b 고친 뒤 저장하지 않고 나갈 때 — [계속 작성]이 주 버튼 · Esc · ✕ = 계속 작성 */
export function LeaveConfirmModal(props: {
  onLeave: () => void
  onStay: () => void
}) {
  return (
    <ModalShell
      isOpen
      title="저장하지 않고 나갈까요?"
      width={440}
      onClose={props.onStay}
      bodyClassName="p-5"
      footer={
        <>
          <Btn onClick={props.onLeave}>나가기</Btn>
          <Btn variant="primary" onClick={props.onStay}>
            계속 작성
          </Btn>
        </>
      }
    >
      <p className="m-0 text-[12px] leading-[1.7] text-sz-n-700">
        고친 내용이 아직 저장되지 않았어요. 나가면 고친 내용이 사라져요.
      </p>
    </ModalShell>
  )
}
