import useDebounce from "@/common/hooks/useDebounce"
import ConnectionRequestModal from "@/features/connections/components/ConnectionRequestModal/ConnectionRequestModal"
import {
  SentRequestDetail,
  SentRequestList,
} from "@/features/connections/components/Request/SentRequests"
import ThreadListPanel, {
  type ConnectionsTab,
} from "@/features/connections/components/ThreadListPanel/ThreadListPanel"
import ThreadPanel from "@/features/connections/components/ThreadPanel/ThreadPanel"
import { useSentRequests } from "@/features/connections/hooks/useConnectionRequests"
import { useGetThreadList } from "@/features/connections/hooks/useGetThreadList"
import { IS_REQUEST_MOCK } from "@/features/connections/services/requestService"
import type {
  CreatorCandidate,
  SentConnectionRequest,
} from "@/features/connections/types"
import { useAccountSuspension } from "@/features/suspension"
import { useState } from "react"
import { useSearchParams } from "react-router-dom"
import { GuideButton } from "@/features/guide"

/** [다시 요청](B7c) — 그 사람이 골라진 요청 창 */
const toCandidate = (request: SentConnectionRequest): CreatorCandidate => ({
  creatorId: request.creatorId,
  showroomName: request.showroomName,
  showroomHandle: request.showroomHandle,
  followerCount: request.followerCount,
  profileImageUrl: request.profileImageUrl,
  connectionStatus: null,
  connectable: true,
  requestedAt: null,
  sentRequestId: null,
  threadId: null,
  lastRejectedAt: request.status === "REJECTED" ? request.decidedAt : null,
  waitingProposalIds: [],
})

/**
 * 연결·소통(04) — 왼쪽 목록 [연결됨 | 보낸 요청] + 오른쪽 대화방 / 보낸 요청 상세.
 *
 * 고른 것은 쿼리파라미터로 든다(같은 화면 안의 선택이라 라우트를 갈아끼우지 않는다).
 * - `threadId` · `counterpart=<쇼룸명>` · `operator=1` — 대화방(계약 상세 등이 스레드 ID 없이 들어온다)
 * - `sentProposalId` — 03a 보낸 사람 [대화방 열기] · 알림에서 그 제안서 카드로
 * - `tab=sent` · `requestId` — 보낸 요청(B7) · 그 줄
 *
 * 보낸 요청 탭은 서버 API가 없어 DEV에서만 보인다.
 */
export default function ConnectionsPage() {
  const [searchParams, setSearchParams] = useSearchParams()
  const [keyword, setKeyword] = useState("")
  const [requestModal, setRequestModal] = useState<{
    candidate: CreatorCandidate | null
  } | null>(null)
  const { isSuspended } = useAccountSuspension()

  const debouncedKeyword = useDebounce(keyword, 300)
  const { data, isLoading } = useGetThreadList(debouncedKeyword)
  const threads = data?.content ?? []
  const { data: sentRequests = [], isLoading: isLoadingSent } =
    useSentRequests()

  const tab: ConnectionsTab =
    IS_REQUEST_MOCK && searchParams.get("tab") === "sent" ? "sent" : "connected"
  const requestIdParam = Number(searchParams.get("requestId"))
  const selectedRequest =
    sentRequests.find(request => request.requestId === requestIdParam) ??
    sentRequests[0] ??
    null

  const threadIdParam = Number(searchParams.get("threadId"))
  const sentProposalParam = Number(searchParams.get("sentProposalId")) || null
  const counterpartParam = searchParams.get("counterpart")
  // 연결 id로 오면(초안 제출 알림 · 계약 상세 connectionId) 그 연결의 대화방을 고른다
  const connectionIdParam = Number(searchParams.get("connectionId")) || null
  const wantsOperator = searchParams.get("operator") === "1"
  const selectedThread =
    threads.find(thread => thread.threadId === threadIdParam) ??
    (wantsOperator
      ? threads.find(thread => thread.operatorChannel)
      : undefined) ??
    (connectionIdParam
      ? threads.find(
          // 같은 연결의 이슈 스레드가 따로 있다 — 대화방(CONNECTION)만 고른다
          thread =>
            !thread.operatorChannel &&
            thread.kind === "CONNECTION" &&
            thread.connectionId === connectionIdParam
        )
      : undefined) ??
    (counterpartParam
      ? threads.find(
          // 같은 상대의 이슈 스레드가 따로 있다 — 상대 이름으로 오면 대화방을 고른다
          thread =>
            !thread.operatorChannel &&
            thread.kind !== "SETTLEMENT_ADJUSTMENT" &&
            thread.counterpartName === counterpartParam
        )
      : undefined) ??
    threads[0]

  const openThread = (threadId: number) =>
    setSearchParams({ threadId: String(threadId) })
  const openSentRequest = (requestId: number) =>
    setSearchParams({ tab: "sent", requestId: String(requestId) })

  return (
    <>
      {/*
        시안 05 A1 `.page-h` — 셸이 여백을 걷어 간 화면(FULL_BLEED)이라 제목 줄도 화면이 그린다.
        패딩 24 · 24 · 16 · 가운데 정렬 · 아래 목록 칸의 윗선(cs-wrap border-top)이 경계다.
      */}
      <div className="flex shrink-0 items-center justify-between px-6 pt-6 pb-4">
        <h1 className="text-[20px] font-semibold text-sz-n-900">연결·소통</h1>
        <GuideButton />
      </div>
      <div className="flex min-h-0 flex-1 border-t border-sz-n-200">
        <ThreadListPanel
          threads={threads}
          selectedThreadId={selectedThread?.threadId ?? null}
          keyword={keyword}
          isLoading={isLoading}
          onKeywordChange={setKeyword}
          onSelectThread={openThread}
          onClickRequest={() => setRequestModal({ candidate: null })}
          requestBlocked={isSuspended}
          tabs={
            IS_REQUEST_MOCK
              ? {
                  tab,
                  onTabChange: next =>
                    setSearchParams(next === "sent" ? { tab: "sent" } : {}),
                  sentWaitingCount: sentRequests.filter(
                    request => request.status === "WAITING"
                  ).length,
                  sentList: (
                    <SentRequestList
                      requests={sentRequests}
                      isLoading={isLoadingSent}
                      selectedId={selectedRequest?.requestId ?? null}
                      onSelect={openSentRequest}
                    />
                  ),
                }
              : undefined
          }
        />

        {tab === "sent" ? (
          <SentRequestDetail
            key={selectedRequest?.requestId ?? 0}
            request={selectedRequest}
            onOpenThread={openThread}
            onRequestAgain={request =>
              setRequestModal({ candidate: toCandidate(request) })
            }
          />
        ) : selectedThread ? (
          <ThreadPanel
            key={selectedThread.threadId}
            thread={selectedThread}
            focusSentProposalId={sentProposalParam}
          />
        ) : isLoading ? (
          // 목록을 받기 전엔 고를 대화가 없다 — 「대화를 선택해 주세요」가 잠깐 비치지 않게
          <div className="flex flex-1 items-center justify-center bg-sz-n-50 text-[12px] text-sz-n-500">
            대화를 불러오는 중…
          </div>
        ) : (
          <div className="flex flex-1 flex-col items-center justify-center gap-2 bg-sz-n-50 p-10 text-center">
            <div className="text-[13px] font-semibold text-sz-n-600">
              대화방을 골라 주세요
            </div>
            <div className="max-w-[280px] text-[12px] leading-relaxed text-sz-n-500">
              왼쪽 목록에서 상대를 고르면 대화가 보여요
            </div>
          </div>
        )}

        <ConnectionRequestModal
          isOpen={requestModal !== null}
          initialCandidate={requestModal?.candidate ?? null}
          onClose={() => setRequestModal(null)}
          onSent={sent => sent && openSentRequest(sent.requestId)}
          onOpenThread={openThread}
          onViewSentRequest={openSentRequest}
        />
      </div>
    </>
  )
}
