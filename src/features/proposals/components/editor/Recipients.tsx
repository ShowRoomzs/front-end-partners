import { ModalShell } from "@/common/components/ModalShell/ModalShell"
import toast from "@/common/lib/toast"
import CounterpartAvatar from "@/features/connections/components/CounterpartAvatar/CounterpartAvatar"
import Btn from "@/features/contracts/components/shared/Btn"
import { INPUT_CLASS } from "@/features/contracts/components/shared/styles"
import {
  PanelCard,
  StatBoxes,
} from "@/features/proposals/components/editor/EditorSidePanel"
import {
  RECIPIENT_STATUS_LABEL,
  SEND_METHOD_LABEL,
} from "@/features/proposals/constants"
import { useProposalRecipients } from "@/features/proposals/hooks/useProposalQueries"
import { mmdd, ymd } from "@/features/proposals/utils/period"
import { publicLinkDeadlineText } from "@/features/proposals/utils/publicLink"
import type {
  ProposalContact,
  ProposalPublicLink,
  ProposalRecipient,
  ProposalRecipientStatus,
} from "@/features/proposals/types"
import { SuspensionBlockedTip } from "@/features/suspension"
import { cn } from "@/lib/utils"
import { Search } from "lucide-react"
import { useState } from "react"

/** 보낸 사람 줄에 보이는 최대 수(P4 · 나머지는 [전체 보기]) */
const PANEL_ROWS = 5

const SMALL_BTN = "h-[26px] shrink-0 px-2 text-[11px]"

/** 쇼룸명 · 연락처만 남긴 사람은 적은 이름 */
const recipientName = (recipient: ProposalRecipient) =>
  recipient.showroomName ?? `@${recipient.instagramHandle ?? ""}`

/** 상태 글자 — 수락만 초록, 나머지 회색 · 기다리는 중은 보낸 날 */
function statusText(recipient: ProposalRecipient) {
  const label = RECIPIENT_STATUS_LABEL[recipient.status]
  const date = recipient.decidedAt ?? recipient.sentAt
  return recipient.status === "EXPIRED" ? label : `${label} · ${mmdd(date)}`
}

async function copyPhone(phone: string) {
  try {
    await navigator.clipboard.writeText(phone)
    toast.neutral("번호를 복사했어요")
  } catch {
    toast.error("복사하지 못했어요")
  }
}

/** 수락한 사람만 [스레드 열기](12.16 대표) · 탈퇴한 쇼룸은 회색 글자 */
function OpenThreadButton(props: {
  recipient: ProposalRecipient
  onOpenThread: (recipient: ProposalRecipient) => void
}) {
  const { recipient, onOpenThread } = props
  if (recipient.status !== "ACCEPTED") return null
  if (recipient.withdrawn || recipient.threadId === null) {
    return (
      <span className="text-[11px] whitespace-nowrap text-sz-n-500">
        탈퇴한 쇼룸
      </span>
    )
  }
  return (
    <Btn className={SMALL_BTN} onClick={() => onOpenThread(recipient)}>
      스레드 열기
    </Btn>
  )
}

/** P4 · P4h 오른쪽 「보낸 사람」 카드 — 최근 보낸 순 5명, 6명부터 [전체 보기] */
export function RecipientsCard(props: {
  recipients: Array<ProposalRecipient>
  /** 보낸 사람 전체 수 */
  recipientCount: number
  onOpenAll: () => void
  onOpenThread: (recipient: ProposalRecipient) => void
  onOpenContact: (recipient: ProposalRecipient) => void
}) {
  const { recipients, recipientCount, onOpenAll, onOpenThread, onOpenContact } =
    props
  const rows = recipients.slice(0, PANEL_ROWS)
  return (
    <PanelCard>
      <div className="pb-0.5 text-[11px] font-semibold text-sz-n-500">
        보낸 사람
      </div>
      <ul className="m-0 list-none p-0">
        {rows.map(recipient => (
          <li
            key={recipient.key}
            className="flex items-center justify-between gap-2.5 border-b border-sz-n-100 py-[7px] text-[12px] last:border-b-0"
          >
            <b className="min-w-0 truncate font-medium text-sz-n-900">
              {recipientName(recipient)}
            </b>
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
              {recipient.contactId !== null ? (
                <Btn
                  className={SMALL_BTN}
                  onClick={() => onOpenContact(recipient)}
                >
                  연락처 보기
                </Btn>
              ) : (
                <OpenThreadButton
                  recipient={recipient}
                  onOpenThread={onOpenThread}
                />
              )}
            </span>
          </li>
        ))}
      </ul>
      {recipientCount > rows.length && (
        <div className="mt-0.5 flex items-center justify-between border-t border-sz-n-100 pt-2.5 text-[11px] text-sz-n-500">
          <span className="tabular-nums">
            {recipientCount}명 중 {rows.length}명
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
    </PanelCard>
  )
}

/**
 * P4 「공용 링크」 카드 — 링크를 한 번이라도 복사했거나 회신 기한이 「링크를 닫을 때까지」인 제안서에만 있다.
 * 열려 있으면 [공용 링크 닫기], 마감됐으면 [링크 복사](P4k · 같은 링크가 새 날짜로 다시 열림), 닫았으면 [새 링크 만들기](P4d).
 */
export function PublicLinkCard(props: {
  publicLink: ProposalPublicLink
  /** 공구 전용 링크 판매는 가입 신청이 없다 */
  isExternalSale: boolean
  onClose: () => void
  onCopy: () => void
  onOpenNew: () => void
  isPending: boolean
  /** 정지 중에는 링크를 만들거나 다시 열 수 없다([보내기]와 같음) */
  isSuspended: boolean
}) {
  const {
    publicLink,
    isExternalSale,
    onClose,
    onCopy,
    onOpenNew,
    isPending,
    isSuspended,
  } = props
  const { open, expired, closedAt, replyDeadlineAt } = publicLink
  const state = !open
    ? closedAt
      ? `${mmdd(closedAt)}에 닫았어요`
      : "닫았어요"
    : expired && replyDeadlineAt
      ? `${mmdd(replyDeadlineAt)}에 마감됐어요`
      : publicLinkDeadlineText(replyDeadlineAt)
  return (
    <PanelCard>
      <div className="flex items-center justify-between gap-2.5">
        <b className="text-[12px] font-semibold text-sz-n-900">공용 링크</b>
        {open && !expired ? (
          <Btn className={SMALL_BTN} onClick={onClose}>
            공용 링크 닫기
          </Btn>
        ) : (
          <SuspensionBlockedTip blocked={isSuspended}>
            <Btn
              className={SMALL_BTN}
              disabled={isSuspended}
              isLoading={isPending}
              onClick={open ? onCopy : onOpenNew}
            >
              {open ? "링크 복사" : "새 링크 만들기"}
            </Btn>
          </SuspensionBlockedTip>
        )}
      </div>
      {state && <div className="text-[11px] text-sz-n-500">{state}</div>}
      <StatBoxes
        className="mt-2.5"
        stats={[
          { label: "열람", value: publicLink.openedCount },
          ...(isExternalSale
            ? []
            : [{ label: "가입 신청", value: publicLink.appliedCount }]),
          { label: "거절", value: publicLink.declinedCount },
        ]}
      />
    </PanelCard>
  )
}

/** P4g [연락처 보기] — 공용 링크에서 수락하며 남긴 연락처 */
export function ContactModal(props: {
  contact: ProposalContact
  onClose: () => void
}) {
  const { contact, onClose } = props
  const rows = [
    ["휴대폰 번호", contact.phone],
    [
      "인스타그램",
      contact.instagramHandle &&
        `@${contact.instagramHandle.replace(/^@+/, "")}`,
    ],
    ["수락한 날", ymd(contact.acceptedAt)],
    ["보관 기한", ymd(contact.purgeAt)],
  ]
  return (
    <ModalShell
      isOpen
      title={`${contact.name}님 연락처`}
      width={440}
      onClose={onClose}
      bodyClassName="p-5"
      footer={
        <>
          <Btn onClick={onClose}>닫기</Btn>
          <Btn variant="primary" onClick={() => void copyPhone(contact.phone)}>
            번호 복사
          </Btn>
        </>
      }
    >
      <dl className="m-0 grid grid-cols-[92px_minmax(0,1fr)] gap-x-3 gap-y-2.5 text-[13px] leading-[22px]">
        {rows.map(([label, value]) =>
          value ? (
            <div key={label} className="contents">
              <dt className="text-sz-n-600">{label}</dt>
              <dd className="m-0 font-semibold tabular-nums text-sz-n-900">
                {value}
              </dd>
            </div>
          ) : null
        )}
      </dl>
    </ModalShell>
  )
}

type RecipientTab = "ALL" | "WAITING" | "ACCEPTED" | "REJECTED" | "CLOSED"

const TAB_STATUSES: Record<
  Exclude<RecipientTab, "ALL">,
  ReadonlyArray<ProposalRecipientStatus>
> = {
  WAITING: ["WAITING"],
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
 * P4a 보낸 사람 전체 — 탭(전체 · 기다리는 중 · 수락 · 거절 · 기한 지남 · 취소) · 검색 · 버튼은 수락한 사람의
 * [스레드 열기] 하나만 · [닫기] 하나.
 * P4j 「공구 전용 링크로 판매」는 휴대폰 번호 · 인스타그램 두 칸을 더하고, 연락처를 남긴 사람은 [번호 복사](AK-122).
 */
export function RecipientsModal(props: {
  proposalId: number
  title: string
  /** 공구 전용 링크로 판매 — 연락처 두 칸을 보인다 */
  isExternalSale: boolean
  onClose: () => void
  onOpenThread: (recipient: ProposalRecipient) => void
}) {
  const { proposalId, title, isExternalSale, onClose, onOpenThread } = props
  // 서버는 페이지 없이 전부 준다 — 탭 숫자 · 검색은 한 번 받은 목록에서 거른다
  const { data: recipients = [], isLoading } = useProposalRecipients(
    proposalId,
    true
  )
  const [tab, setTab] = useState<RecipientTab>("ALL")
  const [keyword, setKeyword] = useState("")
  // 판매 방식을 바꾼 제안서도 이미 남긴 연락처는 보인다
  const showContacts =
    isExternalSale || recipients.some(recipient => recipient.contactId !== null)
  const columns = showContacts
    ? [
        "받는 사람",
        "휴대폰 번호",
        "인스타그램",
        "보낸 방법",
        "보낸 날",
        "상태",
        "",
      ]
    : ["받는 사람", "보낸 방법", "보낸 날", "상태", ""]

  const count = (key: RecipientTab) =>
    key === "ALL"
      ? recipients.length
      : recipients.filter(r => TAB_STATUSES[key].includes(r.status)).length
  const normalized = keyword.trim().replace(/^@/, "").toLowerCase()
  const digits = normalized.replace(/[\s-]/g, "")
  const isPhoneKeyword = /^\d+$/.test(digits)
  const rows = recipients.filter(recipient => {
    if (tab !== "ALL" && !TAB_STATUSES[tab].includes(recipient.status))
      return false
    if (!normalized) return true
    if (isPhoneKeyword && recipient.phone?.replace(/-/g, "").includes(digits))
      return true
    return [recipient.showroomName, recipient.instagramHandle].some(value =>
      value?.toLowerCase().includes(normalized)
    )
  })

  return (
    <ModalShell
      isOpen
      title={`보낸 사람 · ${title}`}
      width={showContacts ? 900 : 760}
      onClose={onClose}
      bodyClassName="p-5"
      footer={<Btn onClick={onClose}>닫기</Btn>}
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
        <span className="relative w-[220px] shrink-0">
          <Search
            className="absolute top-1/2 left-2.5 size-3.5 -translate-y-1/2 text-sz-n-400"
            aria-hidden
          />
          <input
            aria-label="보낸 사람 찾기"
            className={cn(INPUT_CLASS, "h-8 w-full py-0 pl-8")}
            placeholder={
              showContacts
                ? "이름 · 아이디 · 번호로 찾기"
                : "쇼룸명 · 아이디로 찾기"
            }
            value={keyword}
            onChange={event => setKeyword(event.target.value)}
          />
        </span>
      </div>
      <div className="max-h-[440px] overflow-y-auto">
        <table
          className={cn(
            "w-full border-collapse text-[12px]",
            // P4j — 일곱 칸 너비가 같다
            showContacts && "table-fixed"
          )}
        >
          <thead>
            <tr>
              {columns.map(label => (
                <th
                  key={label}
                  className="sticky top-0 border-b border-sz-n-200 bg-sz-n-50 px-2 py-1.5 text-left text-[11px] font-medium whitespace-nowrap text-sz-n-500"
                >
                  {label}
                </th>
              ))}
            </tr>
          </thead>
          <tbody className="[&>tr:last-child>td]:border-b-0">
            {rows.map(recipient => (
              <tr key={recipient.key} className="h-11">
                <td
                  className={cn(
                    "border-b border-sz-n-100 px-2 py-[7px]",
                    !showContacts && "w-[30%]"
                  )}
                >
                  <span className="flex items-center gap-2 pr-3">
                    <CounterpartAvatar
                      name={recipientName(recipient)}
                      imageUrl={recipient.profileImageUrl}
                      className="size-7"
                    />
                    <b className="truncate font-medium text-sz-n-900">
                      {recipientName(recipient)}
                    </b>
                  </span>
                </td>
                {showContacts && (
                  <>
                    <td className="border-b border-sz-n-100 px-2 whitespace-nowrap tabular-nums text-sz-n-900">
                      {recipient.phone}
                    </td>
                    <td className="truncate border-b border-sz-n-100 px-2 text-sz-n-600">
                      {recipient.contactId !== null &&
                        recipient.instagramHandle &&
                        `@${recipient.instagramHandle}`}
                    </td>
                  </>
                )}
                <td
                  className={cn(
                    "border-b border-sz-n-100 px-2 whitespace-nowrap text-sz-n-600",
                    !showContacts && "w-[16%]"
                  )}
                >
                  {SEND_METHOD_LABEL[recipient.method]}
                </td>
                <td
                  className={cn(
                    "border-b border-sz-n-100 px-2 tabular-nums text-sz-n-600",
                    !showContacts && "w-[11%]"
                  )}
                >
                  {mmdd(recipient.sentAt)}
                </td>
                <td
                  className={cn(
                    "border-b border-sz-n-100 px-2 whitespace-nowrap tabular-nums",
                    recipient.status === "ACCEPTED"
                      ? "font-medium text-sz-success-text"
                      : recipient.status === "WAITING"
                        ? "text-sz-n-700"
                        : "text-sz-n-500"
                  )}
                >
                  {recipient.decidedAt && recipient.status !== "EXPIRED"
                    ? `${RECIPIENT_STATUS_LABEL[recipient.status]} · ${mmdd(recipient.decidedAt)}`
                    : RECIPIENT_STATUS_LABEL[recipient.status]}
                </td>
                <td className="w-[1%] whitespace-nowrap border-b border-sz-n-100 px-2 text-right">
                  {recipient.phone !== null ? (
                    <Btn
                      className={SMALL_BTN}
                      onClick={() => void copyPhone(recipient.phone ?? "")}
                    >
                      번호 복사
                    </Btn>
                  ) : (
                    <OpenThreadButton
                      recipient={recipient}
                      onOpenThread={onOpenThread}
                    />
                  )}
                </td>
              </tr>
            ))}
            {rows.length === 0 && (
              <tr>
                <td
                  colSpan={columns.length}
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
  /** 공구 전용 링크 판매면 가입 신청 대신 남긴 연락처가 남는다 */
  isExternalSale: boolean
  /** 「링크를 닫을 때까지」로 보내 함께 마감되는 사람 수(P4f) */
  closingCount: number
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
          {props.closingCount > 0 &&
            `회신을 기다리는 ${props.closingCount.toLocaleString("ko-KR")}명도 더 답할 수 없어요. `}
          {props.isExternalSale
            ? "이미 남긴 연락처는 그대로예요."
            : "이미 들어온 가입 신청은 그대로예요."}
        </p>
      </div>
    </ModalShell>
  )
}

/** P4i 보낸 제안서를 수정해 저장할 때 — 열린 공용 링크와 답을 기다리는 사람이 받은 내용도 바로 바뀐다 */
export function SaveSentConfirmModal(props: {
  waitingCount: number
  hasOpenPublicLink: boolean
  /** 수락한 사람이 있을 때만 「이미 수락한 …」 줄 */
  hasAccepted: boolean
  onClose: () => void
  onConfirm: () => void
}) {
  const { waitingCount, hasOpenPublicLink, hasAccepted, onClose, onConfirm } =
    props
  const waiting = `${waitingCount.toLocaleString("ko-KR")}명`
  return (
    <ModalShell
      isOpen
      title="수정한 내용을 저장할까요?"
      width={440}
      onClose={onClose}
      bodyClassName="p-5"
      footer={
        <>
          <Btn onClick={onClose}>닫기</Btn>
          <Btn variant="primary" onClick={onConfirm}>
            저장하기
          </Btn>
        </>
      }
    >
      <div className="flex flex-col gap-2 text-[12px] leading-[1.7] text-sz-n-700">
        {waitingCount > 0 ? (
          <p className="m-0">
            아직 답하지 않은 {waiting}의 제안서
            {hasOpenPublicLink ? "와 공용 링크도" : "도"} 함께 수정돼요.
            <br />
            {waiting}에게는 알림이 가요.
          </p>
        ) : (
          <p className="m-0">공용 링크의 제안서도 함께 수정돼요.</p>
        )}
        {hasAccepted && <p className="m-0">이미 수락한 제안서는 그대로예요.</p>}
      </div>
    </ModalShell>
  )
}

/** P4b 수정한 뒤 저장하지 않고 나갈 때 — [계속 작성]이 주 버튼 · Esc · ✕ = 계속 작성 */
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
        나가면 수정한 내용이 저장되지 않아요.
      </p>
    </ModalShell>
  )
}
