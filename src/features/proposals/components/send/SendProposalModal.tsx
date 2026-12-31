import { ModalShell } from "@/common/components/ModalShell/ModalShell"
import toast from "@/common/lib/toast"
import CreatorSearchField from "@/features/connections/components/ConnectionRequestModal/CreatorSearchField"
import RequestAttachmentField from "@/features/connections/components/ConnectionRequestModal/RequestAttachmentField"
import {
  isAttachmentUploading,
  toRequestAttachments,
  type RequestAttachmentDraft,
} from "@/features/connections/utils/requestAttachment"
import {
  useSendConnectionRequest,
  useSendThreadProposal,
} from "@/features/connections/hooks/useConnectionRequests"
import type { CreatorCandidate } from "@/features/connections/types"
import { confirmDiscardDraft } from "@/features/connections/utils/confirmDiscard"
import Btn from "@/features/contracts/components/shared/Btn"
import SegmentedControl from "@/features/contracts/components/shared/SegmentedControl"
import {
  INPUT_CLASS,
  TEXTAREA_CLASS,
} from "@/features/contracts/components/shared/styles"
import { PROPOSAL_LIMITS } from "@/features/proposals/constants"
import {
  PublicLinkClosedError,
  useCreateInvite,
  useInvalidateProposals,
  useOpenNewPublicLink,
  useProposalDetail,
} from "@/features/proposals/hooks/useProposalQueries"
import { proposalService } from "@/features/proposals/services/proposalService"
import type { ProposalExternalMethod } from "@/features/proposals/types"
import { sendBlockReason } from "@/features/proposals/utils/period"
import {
  closedPublicLinkOf,
  closedPublicLinkText,
  publicLinkDeadlineText,
} from "@/features/proposals/utils/publicLink"
import { cn } from "@/lib/utils"
import { useState } from "react"
import { useNavigate } from "react-router-dom"

type RecipientKind = "REGISTERED" | "EXTERNAL"

const KIND_OPTIONS: Array<{ value: RecipientKind; label: string }> = [
  { value: "REGISTERED", label: "입점 인플루언서" },
  { value: "EXTERNAL", label: "미가입 인플루언서" },
]

/** 받는 사람 정리 — 앞의 @ · 대문자 · 앞뒤 빈칸(같은 아이디는 한 사람 · 한 링크) */
const normalizeHandle = (raw: string) =>
  raw.trim().replace(/^@+/, "").trim().toLowerCase()

function Label(props: { children: string; sub?: string }) {
  return (
    <div className="mt-3.5 mb-1.5 flex justify-between text-[12px] font-medium text-sz-n-700 first:mt-0">
      {props.children}
      {props.sub && (
        <span className="text-[11px] font-normal text-sz-n-500">
          {props.sub}
        </span>
      )}
    </div>
  )
}

/**
 * 보내기 창(P3b 입점 · P3e 미가입) — 맨 위 탭으로 받는 사람 종류를 고른다.
 * 받는 사람 · 메시지(200자) · 첨부는 여기서만 넣고 제안서에 저장하지 않는다.
 *
 * - 입점: 쇼룸명 · @아이디 검색 → 1명(P3f · P3h) → [요청 보내기](연결 요청에 제안서가 붙음) ·
 *   이미 연결된 쇼룸은 [스레드로 보내기](P3i) · 보낸 뒤 창을 닫고 토스트(P4c)
 * - 미가입: 받는 사람(인스타 아이디 · 선택) + 메시지 → [PDF 다운로드] · [링크 복사] · [안내문 복사] ·
 *   창은 닫지 않고 토스트만 · 받는 사람을 비우면 공용 링크
 * - 누를 때마다 기간 검사(P3j) — 막히면 맨 위에 이유 + 칸 · 버튼을 모두 끔
 * - 바깥을 눌러서는 닫히지 않고, 쓴 내용이 있으면 ✕ · [닫기]에 확인(04 B4와 같은 규칙)
 */
export default function SendProposalModal(props: {
  proposalId: number
  onClose: () => void
  /** P3j [제안서 수정하러 가기] — 제안서 정보 · 진행 조건 카드로 */
  onEditProposal: () => void
}) {
  const { proposalId, onClose, onEditProposal } = props
  const navigate = useNavigate()
  const { data: detail } = useProposalDetail(proposalId)
  const sendRequest = useSendConnectionRequest()
  const sendToThread = useSendThreadProposal()
  const createInvite = useCreateInvite()
  const openNewLink = useOpenNewPublicLink()
  const invalidateProposals = useInvalidateProposals()
  const [pendingMethod, setPendingMethod] =
    useState<ProposalExternalMethod | null>(null)

  const [kind, setKind] = useState<RecipientKind>("REGISTERED")
  const [selected, setSelected] = useState<CreatorCandidate | null>(null)
  const [message, setMessage] = useState("")
  const [attachments, setAttachments] = useState<Array<RequestAttachmentDraft>>(
    []
  )
  const [handle, setHandle] = useState("")

  const content = detail?.content ?? null
  // 판정은 서버(`sendability`) — 보내기 API도 같은 판정으로 409를 던진다
  const block =
    content && detail ? sendBlockReason(content, detail.sendability) : null
  const isBlocked = block !== null
  const isConnected = selected?.connectionStatus === "CONNECTED"
  const isSending = sendRequest.isPending || sendToThread.isPending
  const hasDraft =
    selected !== null ||
    message.trim() !== "" ||
    attachments.length > 0 ||
    handle.trim() !== ""

  const requestClose = async () => {
    // 보내는 중에는 닫지 않는다
    if (pendingMethod) return
    if (hasDraft && !(await confirmDiscardDraft())) return
    onClose()
  }

  const handleRegisteredSend = () => {
    if (!selected || isBlocked) return
    const body = {
      creatorId: selected.creatorId,
      proposalId,
      message: message.trim() || null,
      attachments: toRequestAttachments(attachments),
    }
    const onSuccess = () => {
      void invalidateProposals()
      toast.success(`${selected.showroomName}님에게 제안서를 보냈어요`, {
        description: "보낸 사람 목록에서 회신을 볼 수 있어요",
      })
      onClose()
    }
    // 실패 사유(기간 · 상품 변동 · 이미 기다리는 중 · 정지)는 인터셉터가 서버 문구로 띄운다
    if (isConnected) sendToThread.mutate(body, { onSuccess })
    else sendRequest.mutate(body, { onSuccess })
  }

  const normalized = normalizeHandle(handle)
  // P3k — 받는 사람이 비어 있으면 공용 링크로 나가므로, 닫아 둔 상태면 버튼 3개를 끈다
  const closedLink = normalized ? null : closedPublicLinkOf(detail)

  /**
   * 미가입 탭 — 서버가 초대 링크를 만든다(아이디가 있으면 전용 링크 · 보낸 사람 목록에 한 줄, 비우면 공용 링크).
   * PDF는 그 코드의 초대판 PDF를 받고, 링크 · 안내문은 서버가 준 주소 · 글을 복사한다.
   */
  const handleExternal = async (method: ProposalExternalMethod) => {
    if (!content || isBlocked || pendingMethod) return
    setPendingMethod(method)
    try {
      const invite = await createInvite.mutateAsync({
        proposalId,
        body: {
          handle: normalized || null,
          message: message.trim() || null,
          channel: method,
        },
      })
      if (method === "PDF") {
        await proposalService.downloadInvitePdf(
          invite.code,
          `${content.brand.brandName}_${content.title}_제안서.pdf`
        )
      } else {
        const text =
          method === "LINK" ? invite.url : (invite.guideText?.text ?? "")
        try {
          await navigator.clipboard.writeText(text)
        } catch {
          toast.error("복사하지 못했어요")
          return
        }
      }
      const registered = invite.registeredCreator
      toast.neutral(
        method === "PDF"
          ? "PDF를 다운로드했어요"
          : method === "LINK"
            ? "링크를 복사했어요"
            : "안내문을 복사했어요",
        !normalized && method !== "PDF" && invite.replyDeadlineAt
          ? {
              description:
                publicLinkDeadlineText(invite.replyDeadlineAt) ?? undefined,
            }
          : registered
            ? {
                description: `${registered.showroomName}님은 이미 입점한 인플루언서예요 · 입점 탭에서 보내면 요청함으로 바로 가요`,
              }
            : undefined
      )
    } catch (error) {
      // 다른 창에서 링크를 닫았다 — 버튼이 꺼지고 안내 줄이 보인다
      if (error instanceof PublicLinkClosedError) return
      // 실패 사유는 인터셉터가 서버 문구로 띄운다
    } finally {
      setPendingMethod(null)
    }
  }

  const title = `보내기 · ${content?.title ?? ""}`

  return (
    <ModalShell
      isOpen
      title={title}
      width={520}
      onClose={() => void requestClose()}
      bodyClassName="p-5"
      footer={
        kind === "REGISTERED" ? (
          <>
            <Btn onClick={() => void requestClose()}>닫기</Btn>
            <span
              title={selected ? undefined : "받는 사람을 골라 주세요"}
              className="inline-flex"
            >
              <Btn
                variant="primary"
                disabled={
                  !selected ||
                  isBlocked ||
                  isAttachmentUploading(attachments) ||
                  !content
                }
                isLoading={isSending}
                onClick={handleRegisteredSend}
              >
                {isConnected ? "스레드로 보내기" : "요청 보내기"}
              </Btn>
            </span>
          </>
        ) : (
          <>
            <span className="mr-auto self-center text-[11px] text-sz-n-500">
              받는 사람을 넣고 위 버튼 중 하나를 누르면 보낸 사람 목록에
              올라가요
            </span>
            <Btn onClick={() => void requestClose()}>닫기</Btn>
          </>
        )
      }
    >
      <div className="mb-2">
        <SegmentedControl
          options={KIND_OPTIONS}
          value={kind}
          onChange={setKind}
        />
      </div>
      <div className="text-[12px] leading-[1.6] text-sz-n-600">
        {kind === "REGISTERED"
          ? "쇼룸 스튜디오를 쓰는 인플루언서예요. 연결 요청에 이 제안서가 붙어 요청함으로 바로 가요."
          : "아직 쇼룸 스튜디오를 쓰지 않는 인플루언서예요. 아래 셋 중 하나로 직접 전해 주세요."}
      </div>

      {block && (
        <div className="mt-2.5 mb-1 rounded-[6px] border border-[#E9C9C9] bg-sz-danger-bg px-3.5 py-3 text-[12px] leading-[1.65] text-sz-n-900">
          <b className="mb-0.5 block font-semibold text-sz-danger-text">
            {block.title}
          </b>
          {block.detail}{" "}
          <button
            type="button"
            className="font-semibold underline underline-offset-2"
            onClick={() => {
              onClose()
              onEditProposal()
            }}
          >
            제안서 수정하러 가기
          </button>
        </div>
      )}

      <div className="mt-4">
        {kind === "REGISTERED" ? (
          <>
            <Label>받는 사람</Label>
            <CreatorSearchField
              mode="proposal"
              proposalId={proposalId}
              selected={selected}
              disabled={isBlocked}
              onSelect={setSelected}
              onChange={() => setSelected(null)}
              onOpenThread={threadId => {
                onClose()
                navigate(`/connections?threadId=${threadId}`)
              }}
              onViewSentRequest={creatorId => {
                onClose()
                navigate(`/connections?tab=sent&creatorId=${creatorId}`)
              }}
            />
            {!selected && !isBlocked && (
              <div className="mt-1.5 text-[11px] text-sz-n-500">
                받는 사람을 골라 주세요 · 쇼룸명이나 @아이디로 찾아요
              </div>
            )}
          </>
        ) : (
          <>
            <Label sub="선택">받는 사람</Label>
            <input
              aria-label="받는 사람"
              className={cn(INPUT_CLASS, "w-full")}
              placeholder="인스타그램 아이디나 활동 이름"
              value={handle}
              disabled={isBlocked}
              maxLength={40}
              onChange={event => setHandle(event.target.value)}
            />
            <div className="mt-1.5 text-[11px] leading-[1.6] text-sz-n-500">
              {normalized || closedLink
                ? "넣으면 해당 인플루언서 전용 링크가 만들어져요. 링크가 열렸는지, 그 링크로 가입 신청이 들어왔는지 볼 수 있어요 · @ · 대문자 · 빈칸은 정리해서 같은 아이디는 한 사람 · 한 링크로 봐요"
                : "비우면 공용 링크로 나가요. 보낸 사람 목록에는 남지 않고, 그 링크로 가입 신청이 들어오면 그때 보여요"}
            </div>
            {closedLink && (
              <div
                role="status"
                className="mt-2 flex items-center gap-2.5 rounded-[6px] border border-sz-n-200 px-2.5 py-2 text-[12px] leading-[1.5] text-sz-n-900"
              >
                <span className="min-w-0 flex-1">
                  {closedPublicLinkText(closedLink.closedAt)}. 받는 사람을
                  넣거나 새 링크를 만들어 주세요
                </span>
                <Btn
                  className="h-7 shrink-0 px-2.5"
                  disabled={isBlocked}
                  isLoading={openNewLink.isPending}
                  onClick={() => openNewLink.mutate(proposalId)}
                >
                  새 링크 만들기
                </Btn>
              </div>
            )}
          </>
        )}

        <Label sub={`선택 · ${message.length} / ${PROPOSAL_LIMITS.message}`}>
          메시지
        </Label>
        <textarea
          aria-label="메시지"
          className={cn(TEXTAREA_CLASS, "min-h-24")}
          value={message}
          maxLength={PROPOSAL_LIMITS.message}
          disabled={isBlocked}
          placeholder="제안하는 이유를 짧게 적어 주세요"
          onChange={event => setMessage(event.target.value)}
        />
        <div className="mt-1.5 text-[11px] leading-[1.6] text-sz-n-500">
          {kind === "REGISTERED"
            ? "요청함에서 제안서와 함께 보여요 · 연결·소통의 연결 요청과 같은 칸이에요"
            : "문서 머리 아래 · 제안 링크 맨 위 · 안내문 첫 문단 뒤에 들어가요"}
        </div>

        {kind === "REGISTERED" ? (
          <>
            <Label sub="선택">첨부 파일</Label>
            <RequestAttachmentField
              value={attachments}
              onChange={setAttachments}
              disabled={isBlocked}
            />
          </>
        ) : (
          <>
            <Label>보내는 방법</Label>
            <ul className="m-0 list-none rounded-[6px] border border-sz-n-200 p-0">
              {(
                [
                  [
                    "PDF",
                    "문서(PDF)",
                    "메일 · DM에 파일로 붙여 보내요",
                    "PDF 다운로드",
                  ],
                  [
                    "LINK",
                    "제안 링크",
                    "링크만 보내요 · 로그인 없이 열려요",
                    "링크 복사",
                  ],
                  [
                    "GUIDE_TEXT",
                    "안내문",
                    "DM · 문자에 그대로 붙여 넣어요",
                    "안내문 복사",
                  ],
                ] as Array<[ProposalExternalMethod, string, string, string]>
              ).map(([method, name, desc, button]) => (
                <li
                  key={method}
                  className="flex items-center gap-3 border-b border-sz-n-100 px-3 py-2.5 last:border-b-0"
                >
                  <div className="min-w-0 flex-1">
                    <b className="block text-[12px] font-semibold text-sz-n-900">
                      {name}
                    </b>
                    <span className="block text-[11px] text-sz-n-500">
                      {desc}
                    </span>
                  </div>
                  <Btn
                    className="w-[104px] shrink-0"
                    disabled={
                      isBlocked ||
                      !content ||
                      closedLink !== null ||
                      (pendingMethod !== null && pendingMethod !== method)
                    }
                    isLoading={pendingMethod === method}
                    onClick={() => void handleExternal(method)}
                  >
                    {button}
                  </Btn>
                </li>
              ))}
            </ul>
          </>
        )}
      </div>
    </ModalShell>
  )
}
