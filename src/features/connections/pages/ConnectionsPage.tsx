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
import type {
  CreatorCandidate,
  SentConnectionRequestDetail,
} from "@/features/connections/types"
import { readOperatorRequest } from "@/features/connections/utils/operatorRequest"
import { SuspensionBanner, useAccountSuspension } from "@/features/suspension"
import { useState } from "react"
import { useSearchParams } from "react-router-dom"
import { GuideButton } from "@/features/guide"

/** [다시 요청](B7c) — 그 사람이 골라진 요청 창 */
const toCandidate = (
  request: SentConnectionRequestDetail
): CreatorCandidate => ({
  creatorId: request.creatorId,
  showroomName: request.showroomName,
  showroomHandle: request.showroomHandle,
  followerCount: null,
  profileImageUrl: request.profileImageUrl,
  connectionStatus: null,
  connectable: true,
  requestedAt: null,
  threadId: null,
  lastRejectedAt: request.status === "REJECTED" ? request.decidedAt : null,
  waitingProposalIds: [],
})

/**
 * 연결·소통(04) — 왼쪽 목록 [연결됨 | 보낸 요청] + 오른쪽 스레드 / 보낸 요청 상세.
 *
 * 고른 것은 쿼리파라미터로 든다(같은 화면 안의 선택이라 라우트를 갈아끼우지 않는다).
 * - `threadId` · `counterpart=<쇼룸명>` · `operator=1` — 스레드(계약 상세 등이 스레드 ID 없이 들어온다)
 * - `sentProposalId` — 03a 보낸 사람 [스레드 열기] · 알림에서 그 제안서 카드로
 * - `tab=sent` · `requestId` — 보낸 요청(B7) · 그 줄 · `creatorId` — 그 사람에게 기다리는 중인 요청 줄(03a 보내기 창)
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
    searchParams.get("tab") === "sent" ? "sent" : "connected"
  const requestIdParam = Number(searchParams.get("requestId")) || null
  const creatorIdParam = Number(searchParams.get("creatorId")) || null
  const requestOfCreator =
    creatorIdParam === null
      ? undefined
      : sentRequests.find(
          item => item.creatorId === creatorIdParam && item.status === "WAITING"
        )
  // 보낸 요청은 한 번에 다 받아 두므로 찾기도 화면에서 거른다
  const sentKeyword = debouncedKeyword.replace(/\s/g, "").toLowerCase()
  const shownRequests = sentKeyword
    ? sentRequests.filter(request =>
        request.showroomName
          .replace(/\s/g, "")
          .toLowerCase()
          .includes(sentKeyword)
      )
    : sentRequests
  // 방금 보낸 요청은 목록이 다시 읽히기 전에도 상세를 연다
  const selectedRequestId =
    requestIdParam ??
    requestOfCreator?.requestId ??
    sentRequests[0]?.requestId ??
    null

  const threadIdParam = Number(searchParams.get("threadId"))
  const sentProposalParam = Number(searchParams.get("sentProposalId")) || null
  const counterpartParam = searchParams.get("counterpart")
  // 연결 id로 오면(초안 제출 알림 · 계약 상세 connectionId) 그 연결의 스레드를 고른다
  const connectionIdParam = Number(searchParams.get("connectionId")) || null
  const wantsOperator = searchParams.get("operator") === "1"
  const selectedThread =
    threads.find(thread => thread.threadId === threadIdParam) ??
    (wantsOperator
      ? threads.find(thread => thread.operatorChannel)
      : undefined) ??
    (connectionIdParam
      ? threads.find(
          // 같은 연결의 이슈가 따로 있다 — 스레드(CONNECTION)만 고른다
          thread =>
            !thread.operatorChannel &&
            thread.kind === "CONNECTION" &&
            thread.connectionId === connectionIdParam
        )
      : undefined) ??
    (counterpartParam
      ? threads.find(
          // 같은 상대의 이슈가 따로 있다 — 상대 이름으로 오면 스레드를 고른다
          thread =>
            !thread.operatorChannel &&
            thread.kind !== "SETTLEMENT_ADJUSTMENT" &&
            thread.counterpartName === counterpartParam
        )
      : undefined) ??
    threads[0]

  /** 이슈의 짝 — 같은 연결의 1:1 스레드(종료 뒤 잠금 줄의 링크) */
  const pairThread =
    selectedThread?.kind === "SETTLEMENT_ADJUSTMENT"
      ? (threads.find(
          thread =>
            thread.kind === "CONNECTION" &&
            thread.connectionId === selectedThread.connectionId
        ) ?? null)
      : null

  const openThread = (threadId: number) =>
    setSearchParams({ threadId: String(threadId) })
  const openSentRequest = (requestId: number) =>
    setSearchParams({ tab: "sent", requestId: String(requestId) })
  /** 검색 줄 [보낸 요청 보기] — 그 사람에게 기다리는 중인 요청 줄 */
  const openSentRequestOf = (creatorId: number) =>
    setSearchParams({ tab: "sent", creatorId: String(creatorId) })

  return (
    <>
      {/*
        시안 05 A1 `.page-h` — 셸이 여백을 걷어 간 화면(FULL_BLEED)이라 제목 줄도 화면이 그린다.
        패딩 24 · 24 · 16 · 가운데 정렬 · 아래 목록 칸의 윗선(cs-wrap border-top)이 경계다.
      */}
      {/* 정지 배너(시안 15 S7 · S8) — 셸은 이 화면에 배너를 그리지 않는다 */}
      <div className="shrink-0 px-6 pt-6 empty:hidden [&>*]:mb-0">
        <SuspensionBanner />
      </div>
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
          tabs={{
            tab,
            onTabChange: next =>
              setSearchParams(next === "sent" ? { tab: "sent" } : {}),
            sentWaitingCount: sentRequests.filter(
              request => request.status === "WAITING"
            ).length,
            sentList: (
              <SentRequestList
                requests={shownRequests}
                isSearching={sentKeyword.length > 0}
                isLoading={isLoadingSent}
                selectedId={selectedRequestId}
                onSelect={openSentRequest}
              />
            ),
          }}
        />

        {tab === "sent" ? (
          <SentRequestDetail
            key={selectedRequestId ?? 0}
            requestId={selectedRequestId}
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
            operatorRequest={
              selectedThread.operatorChannel
                ? readOperatorRequest(searchParams)
                : null
            }
            pairThread={pairThread}
            onOpenThread={openThread}
          />
        ) : isLoading ? (
          // 목록을 받기 전엔 고를 대화가 없다 — 「대화를 선택해 주세요」가 잠깐 비치지 않게
          <div className="flex flex-1 items-center justify-center bg-sz-n-50 text-[12px] text-sz-n-500">
            대화를 불러오는 중…
          </div>
        ) : (
          <div className="flex flex-1 flex-col items-center justify-center gap-2 bg-sz-n-50 p-10 text-center">
            <div className="text-[13px] font-semibold text-sz-n-600">
              스레드를 골라 주세요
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
          onSent={sent => openSentRequest(sent.requestId)}
          onOpenThread={openThread}
          onViewSentRequest={openSentRequestOf}
        />
      </div>
    </>
  )
}
