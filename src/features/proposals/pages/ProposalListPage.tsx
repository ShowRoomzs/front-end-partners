import { ModalShell } from "@/common/components/ModalShell/ModalShell"
import toast from "@/common/lib/toast"
import Btn from "@/features/contracts/components/shared/Btn"
import {
  SuspensionBlockedTip,
  useAccountSuspension,
} from "@/features/suspension"
import SendProposalModal from "@/features/proposals/components/send/SendProposalModal"
import {
  PROPOSAL_MAX_COUNT,
  PROPOSAL_NEW_PATH,
  proposalDetailPath,
} from "@/features/proposals/constants"
import { PROPOSAL_QUERY_KEYS } from "@/features/proposals/hooks/queryKeys"
import { useProposalOptions } from "@/features/proposals/hooks/useProposalOptions"
import { useDeleteProposals } from "@/features/proposals/hooks/useProposalQueries"
import { proposalService } from "@/features/proposals/services/proposalService"
import { useQuery } from "@tanstack/react-query"
import type { ProposalListItem } from "@/features/proposals/types"
import { formatDateOnly } from "@/common/utils/formatDate"
import { cn } from "@/lib/utils"
import { useState } from "react"
import { useNavigate } from "react-router-dom"
import { GuideButton } from "@/features/guide"

/** 숫자 칸 — 0이면 회색 */
function Num(props: { value: number }) {
  return (
    <span
      className={cn(
        "tabular-nums",
        props.value === 0 ? "text-sz-n-400" : "text-sz-n-900"
      )}
    >
      {props.value}
    </span>
  )
}

/** P1b [선택 삭제] 확인 창 */
function DeleteConfirm(props: {
  targets: Array<ProposalListItem>
  isPending: boolean
  onClose: () => void
  onConfirm: () => void
}) {
  const { targets, isPending, onClose, onConfirm } = props
  // 답을 기다리는 사람 수(사람 기준) — 서버 삭제 확인(delete-preview)
  const ids = targets.map(item => item.proposalId)
  const { data: preview, isLoading } = useQuery({
    queryKey: [PROPOSAL_QUERY_KEYS.LIST, "delete-preview", ids],
    queryFn: () => proposalService.getDeletePreview(ids),
  })
  const waiting = preview?.pendingRecipientCount ?? 0
  return (
    <ModalShell
      isOpen
      title={`제안서 ${targets.length}개를 지울까요?`}
      width={440}
      onClose={onClose}
      bodyClassName="p-5"
      footer={
        <>
          <Btn onClick={onClose}>취소</Btn>
          <Btn
            variant="danger"
            disabled={isLoading}
            isLoading={isPending}
            onClick={onConfirm}
          >
            지우기
          </Btn>
        </>
      }
    >
      <div className="text-[12px] leading-[1.7] break-keep text-sz-n-700 [&_b]:font-semibold [&_b]:text-sz-n-900">
        <p className="m-0">
          {targets.map((item, index) => (
            <span key={item.proposalId}>
              {index > 0 && ", "}
              <b>{item.title}</b>
            </span>
          ))}
          을 지워요.
        </p>
        {waiting > 0 && (
          <p className="mt-2 mb-0">
            <b>답을 기다리는 사람이 {waiting}명 있어요.</b> 지우면 모두
            취소되고, 해당 인플루언서에게는 「브랜드가 제안을 거둬들였어요」로
            보여요.
          </p>
        )}
        <p className="mt-2 mb-0">
          이미 수락된 제안서는 대화방에 보낸 때 그대로 남아요.
        </p>
      </div>
    </ModalShell>
  )
}

/**
 * P1 제안서 목록 — 제목 · 제안 상품 썸네일 · 수락 · 거절 · 수정일 · [복제] [보내기] · 행 클릭 = 수정(P4).
 * 브랜드당 최대 10개(P1c) · 처음이면 빈 상태(P1a) · 「기본」 제안서 표시는 없앰(12.19).
 */
export default function ProposalListPage() {
  const navigate = useNavigate()
  const { data: proposals = [], isLoading } = useProposalOptions()
  const { isSuspended } = useAccountSuspension()
  const deleteMutation = useDeleteProposals()
  const [selected, setSelected] = useState<Set<number>>(new Set())
  const [isDeleting, setIsDeleting] = useState(false)
  const [sending, setSending] = useState<ProposalListItem | null>(null)

  const isFull = proposals.length >= PROPOSAL_MAX_COUNT
  const targets = proposals.filter(item => selected.has(item.proposalId))
  const allChecked =
    proposals.length > 0 &&
    proposals.every(item => selected.has(item.proposalId))

  const toggle = (proposalId: number) =>
    setSelected(current => {
      const next = new Set(current)
      if (next.has(proposalId)) next.delete(proposalId)
      else next.add(proposalId)
      return next
    })

  const handleDelete = () =>
    deleteMutation.mutate(
      targets.map(item => item.proposalId),
      {
        onSuccess: () => {
          toast.success(`제안서 ${targets.length}개를 삭제했어요`)
          setSelected(new Set())
          setIsDeleting(false)
        },
      }
    )

  // [복제] — 서버 복제 폼(「{제목} 사본」 · 공구 기간 비움)으로 새 제안서를 연다. 저장해야 생긴다(토스트 없음)
  const handleDuplicate = (proposalId: number) =>
    navigate(PROPOSAL_NEW_PATH, { state: { duplicateFrom: proposalId } })

  const newButton = (
    <SuspensionBlockedTip blocked={isSuspended}>
      <Btn
        variant="primary"
        disabled={isFull || isSuspended}
        onClick={() => navigate(PROPOSAL_NEW_PATH)}
      >
        새 제안서
      </Btn>
    </SuspensionBlockedTip>
  )

  return (
    <div className="flex shrink-0 flex-col">
      {/* 시안 05c `.page-h.hsel` — 설명이 두 줄이 될 수 있어 버튼은 위 정렬 */}
      <div className="mb-4 flex items-start justify-between gap-4">
        <div className="min-w-0">
          <h1 className="text-[20px] font-semibold text-sz-n-900">제안</h1>
          <p className="mt-0.5 text-[12px] text-sz-n-600">
            미리 만들어 두고 연결 요청에 붙여 보내요. 한 번 만든 제안서는 여러
            인플루언서에게 다시 쓸 수 있어요.
          </p>
        </div>
        <GuideButton />
      </div>

      {!isLoading && proposals.length === 0 ? (
        <div className="rounded-[8px] border border-sz-n-200 bg-white px-6 py-[72px] text-center">
          <div className="mb-1 text-[13px] font-semibold text-sz-n-700">
            아직 만든 제안서가 없어요
          </div>
          <div className="text-[12px] text-sz-n-500">
            브랜드 정보와 진열 상품으로 초안을 채워 드려요. 제목만 고쳐도 바로
            쓸 수 있어요
          </div>
          <SuspensionBlockedTip
            blocked={isSuspended}
            align="left"
            className="mt-4"
          >
            <Btn
              variant="primary"
              disabled={isSuspended}
              onClick={() => navigate(PROPOSAL_NEW_PATH)}
            >
              첫 제안서 만들기
            </Btn>
          </SuspensionBlockedTip>
        </div>
      ) : (
        <div className="overflow-hidden rounded-[8px] border border-sz-n-200 bg-white">
          <div className="flex items-center justify-between border-b border-sz-n-200 px-4 py-2.5">
            <div className="text-[12px] text-sz-n-600">
              총 <b className="text-sz-n-900">{proposals.length}</b>개 · 최대{" "}
              {PROPOSAL_MAX_COUNT}개
              {isFull && (
                <span className="ml-1 text-sz-n-600">
                  · 10개까지 만들 수 있어요. 안 쓰는 제안서를 지우면 새로 만들
                  수 있어요
                </span>
              )}
            </div>
            <div className="flex items-center gap-2">
              <Btn
                disabled={targets.length === 0}
                onClick={() => setIsDeleting(true)}
              >
                선택 삭제
              </Btn>
              {newButton}
            </div>
          </div>
          <table className="w-full table-fixed border-collapse">
            <colgroup>
              <col style={{ width: 44 }} />
              <col />
              <col style={{ width: 180 }} />
              <col style={{ width: 72 }} />
              <col style={{ width: 72 }} />
              <col style={{ width: 110 }} />
              <col style={{ width: 150 }} />
            </colgroup>
            <thead>
              <tr>
                <td className="border-b border-sz-n-200 bg-sz-n-100 px-4 py-[11px]">
                  <input
                    type="checkbox"
                    aria-label="전체 선택"
                    className="size-3.5 accent-sz-accent-500"
                    checked={allChecked}
                    onChange={event =>
                      setSelected(
                        event.target.checked
                          ? new Set(proposals.map(item => item.proposalId))
                          : new Set()
                      )
                    }
                  />
                </td>
                {["제안서 제목", "제안 상품", "수락", "거절", "수정일", ""].map(
                  (label, index) => (
                    <td
                      key={index}
                      className={cn(
                        "border-b border-sz-n-200 bg-sz-n-100 px-4 py-[11px] text-[11px] font-semibold tracking-[.2px] whitespace-nowrap text-sz-n-600",
                        (label === "수락" || label === "거절") && "text-center"
                      )}
                    >
                      {label}
                    </td>
                  )
                )}
              </tr>
            </thead>
            <tbody>
              {proposals.map(item => (
                <tr
                  key={item.proposalId}
                  className="group cursor-pointer border-t border-sz-n-100 first:border-t-0 hover:bg-sz-accent-50"
                  onClick={() => navigate(proposalDetailPath(item.proposalId))}
                >
                  <td
                    className="px-4 py-[13px]"
                    onClick={event => event.stopPropagation()}
                  >
                    <input
                      type="checkbox"
                      aria-label={`${item.title} 선택`}
                      className="size-3.5 accent-sz-accent-500"
                      checked={selected.has(item.proposalId)}
                      onChange={() => toggle(item.proposalId)}
                    />
                  </td>
                  <td className="px-4 py-[13px] text-[12px]">
                    <span className="block truncate font-medium text-sz-n-900 group-hover:text-sz-accent-600">
                      {item.title}
                      {item.periodExpired && (
                        <span className="ml-2 text-[11px] font-normal text-sz-n-500">
                          기간 지남
                        </span>
                      )}
                    </span>
                  </td>
                  <td className="px-4 py-[13px]">
                    <div className="flex gap-1">
                      {item.productThumbnails
                        .slice(0, 5)
                        .map((src, index) =>
                          src ? (
                            <img
                              key={index}
                              src={src}
                              alt=""
                              className="size-7 rounded-[6px] object-cover"
                            />
                          ) : (
                            <i
                              key={index}
                              className="block size-7 rounded-[6px] bg-sz-n-200"
                            />
                          )
                        )}
                    </div>
                  </td>
                  <td className="px-4 py-[13px] text-center text-[12px]">
                    <Num value={item.acceptedCount} />
                  </td>
                  <td className="px-4 py-[13px] text-center text-[12px]">
                    <Num value={item.rejectedCount} />
                  </td>
                  <td className="px-4 py-[13px] text-[12px] whitespace-nowrap text-sz-n-500">
                    {formatDateOnly(item.updatedAt)}
                  </td>
                  <td
                    className="px-4 py-[13px]"
                    onClick={event => event.stopPropagation()}
                  >
                    <div className="flex justify-center gap-1.5">
                      <Btn
                        className="h-7 px-2.5 text-[11px]"
                        disabled={isFull}
                        onClick={() => handleDuplicate(item.proposalId)}
                      >
                        복제
                      </Btn>
                      <SuspensionBlockedTip blocked={isSuspended}>
                        <Btn
                          className="h-7 px-2.5 text-[11px]"
                          disabled={isSuspended}
                          onClick={() => setSending(item)}
                        >
                          보내기
                        </Btn>
                      </SuspensionBlockedTip>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {isDeleting && targets.length > 0 && (
        <DeleteConfirm
          targets={targets}
          isPending={deleteMutation.isPending}
          onClose={() => setIsDeleting(false)}
          onConfirm={handleDelete}
        />
      )}
      {sending && (
        <SendProposalModal
          proposalId={sending.proposalId}
          onClose={() => setSending(null)}
          onEditProposal={() =>
            navigate(proposalDetailPath(sending.proposalId))
          }
        />
      )}
    </div>
  )
}
