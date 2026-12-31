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
  recipient.contact?.name ??
  recipient.showroomName ??
  `@${recipient.instagramHandle ?? ""}`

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
            key={recipient.recipientId}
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
              {recipient.contact ? (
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
          { label: "열람", value: publicLink.viewCount },
          ...(isExternalSale
            ? []
            : [{ label: "가입 신청", value: publicLink.appliedCount }]),
          { label: "거절", value: publicLink.rejectCount },
        ]}
      />
    </PanelCard>
  )
}

/** P4g [연락처 보기] — 공용 링크에서 수락하며 남긴 연락처 */
export function ContactModal(props: {
  recipient: ProposalRecipient
  onClose: () => void
}) {
  const { recipient, onClose } = props
  const { contact } = recipient
  if (!contact) return null
  const rows = [
    ["휴대폰 번호", contact.phone],
    [
      "인스타그램",
      contact.instagramHandle &&
        `@${contact.instagramHandle.replace(/^@+/, "")}`,
    ],
    ["수락한 날", ymd(recipient.decidedAt ?? recipient.sentAt)],
    ["보관 기한", contact.expiresAt && ymd(contact.expiresAt)],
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
      <dl className="m-0 grid grid-cols-[92px_minmax(0,1fr)] gap-x-3 gap-y-2.5 text-[13px]">
        {rows.map(([label, value]) =>
          value ? (
            <div key={label} className="contents">
              <dt className="text-sz-n-500">{label}</dt>
              <dd className="m-0 font-medium tabular-nums text-sz-n-900">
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
 * P4a 보낸 사람 전체 — 탭(전체 · 기다리는 중 · 수락 · 거절 · 기한 지남 · 취소) · 검색(쇼룸명 · 아이디) ·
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
            className={cn(INPUT_CLASS, "w-full pl-[30px]")}
            placeholder={
              hasContacts
                ? "이름 · 아이디 · 번호로 찾기"
                : "쇼룸명 · 아이디로 찾기"
            }
            value={keyword}
            onChange={event => setKeyword(event.target.value)}
          />
        </span>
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
                      : recipient.status === "WAITING"
                        ? "text-sz-n-700"
                        : "text-sz-n-500"
                  )}
                >
                  {recipient.decidedAt && recipient.status !== "EXPIRED"
                    ? `${RECIPIENT_STATUS_LABEL[recipient.status]} · ${mmdd(recipient.decidedAt)}`
                    : RECIPIENT_STATUS_LABEL[recipient.status]}
                </td>
                <td className="w-[1%] border-b border-sz-n-100 px-2 text-right">
                  {recipient.contact ? (
                    <Btn
                      className={SMALL_BTN}
                      onClick={() => void copyPhone(recipient.contact!.phone)}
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
