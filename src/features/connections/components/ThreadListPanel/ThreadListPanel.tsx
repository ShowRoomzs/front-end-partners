import { formatListTime } from "@/common/utils/formatListTime"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import CounterpartAvatar from "@/features/connections/components/CounterpartAvatar/CounterpartAvatar"
import { issueListPreview } from "@/features/connections/components/IssueThread/issueView"
import type { ThreadListItem } from "@/features/connections/services/threadService"
import { SuspensionBlockedTip } from "@/features/suspension"
import { cn } from "@/lib/utils"
import type { ReactNode } from "react"

export type ConnectionsTab = "connected" | "sent"

interface ThreadListPanelProps {
  threads: Array<ThreadListItem>
  selectedThreadId: number | null
  keyword: string
  isLoading: boolean
  onKeywordChange: (keyword: string) => void
  onSelectThread: (threadId: number) => void
  onClickRequest: () => void
  /** 이용 정지 — [+ 연결 요청]을 끄고 말풍선 */
  requestBlocked?: boolean
  /**
   * [연결됨 | 보낸 요청 N] 탭(04 A1 · B7) — 보낸 요청 API가 없는 배포본은 탭 없이 연결됨 목록만.
   * 숫자 = 기다리는 중 건수.
   */
  tabs?: {
    tab: ConnectionsTab
    onTabChange: (tab: ConnectionsTab) => void
    sentWaitingCount: number
    /** 보낸 요청 탭의 목록 */
    sentList: ReactNode
  }
}

function ThreadRow(props: {
  thread: ThreadListItem
  isActive: boolean
  onSelect: () => void
}) {
  const { thread, isActive, onSelect } = props
  // 정산 조정 이슈(시안 14) — 같은 상대의 스레드 줄과 따로 선다
  const isIssue = thread.kind === "SETTLEMENT_ADJUSTMENT"

  return (
    <button
      type="button"
      onClick={onSelect}
      className={cn(
        "flex w-full items-center gap-2.5 px-3.5 py-2.5 text-left leading-[1.6]",
        thread.operatorChannel && "border-b border-sz-n-100",
        isActive ? "bg-sz-accent-50" : "hover:bg-sz-n-50"
      )}
    >
      {!thread.operatorChannel && (
        <CounterpartAvatar
          name={thread.counterpartName}
          imageUrl={thread.counterpartImageUrl}
          className="h-8 w-8"
        />
      )}
      <div className="min-w-0 flex-1">
        <div className="flex items-center justify-between gap-1.5">
          <span className="flex min-w-0 items-center gap-1.5">
            {thread.operatorChannel && (
              <span className="inline-flex h-[18px] shrink-0 items-center rounded-[4px] bg-sz-n-100 px-1.5 text-[10px] font-semibold text-sz-n-600">
                운영
              </span>
            )}
            {isIssue && (
              <span className="shrink-0 rounded-[4px] bg-sz-warning-bg px-1.5 py-px text-[10px] leading-[1.6] font-semibold text-sz-warning-text">
                이슈
              </span>
            )}
            <span className="truncate text-[13px] font-semibold text-sz-n-900">
              {thread.counterpartName}
            </span>
          </span>
          <span className="shrink-0 text-[11px] text-sz-n-400">
            {formatListTime(thread.lastMessageAt)}
          </span>
        </div>
        <div className="mt-[3px] flex items-center justify-between gap-2">
          <span className="min-w-0 flex-1 truncate text-[12px] text-sz-n-600">
            {isIssue
              ? issueListPreview(thread.adjustment)
              : (thread.lastMessagePreview ?? "")}
          </span>
          {thread.unreadCount > 0 && (
            <span className="inline-flex h-[18px] min-w-[18px] shrink-0 items-center justify-center rounded-[9px] bg-sz-accent-500 px-[5px] text-[11px] font-semibold text-white">
              {thread.unreadCount}
            </span>
          )}
        </div>
      </div>
    </button>
  )
}

/**
 * 왼쪽 목록(04 A1 · `.cs-list`) — 운영팀(「운영」 태그 · 맨 위 고정) + 「인플루언서 N」 구역.
 * 연결된 인플루언서만(보낸 요청은 「보낸 요청」 탭) · 안 읽음 = 파랑 숫자 · 선택 줄 왼쪽 막대 없음 ·
 * 시간 = 알림 창과 같은 규칙(`formatListTime` · Y-21). [+ 연결 요청]은 목록 하단.
 */
export default function ThreadListPanel(props: ThreadListPanelProps) {
  const {
    threads,
    selectedThreadId,
    keyword,
    isLoading,
    onKeywordChange,
    onSelectThread,
    onClickRequest,
    requestBlocked = false,
    tabs,
  } = props

  const operatorThreads = threads.filter(thread => thread.operatorChannel)
  const creatorThreads = threads.filter(thread => !thread.operatorChannel)
  const creatorCount = new Set(
    creatorThreads.map(thread => thread.creatorId ?? thread.threadId)
  ).size
  const isSentTab = tabs?.tab === "sent"
  const isNarrow =
    !isSentTab &&
    threads.some(
      thread =>
        thread.threadId === selectedThreadId &&
        thread.kind === "SETTLEMENT_ADJUSTMENT"
    )

  return (
    <div
      className={cn(
        "flex shrink-0 flex-col border-r border-sz-n-200 bg-white",
        // 이슈를 고르면 오른쪽 조정 패널 자리만큼 줄인다(시안 14)
        isNarrow ? "w-[280px]" : "w-[320px]"
      )}
    >
      <div className="shrink-0 border-b border-sz-n-100 p-3.5">
        <Input
          value={keyword}
          onChange={event => onKeywordChange(event.target.value)}
          placeholder="쇼룸명 검색"
          className="h-9"
        />
        {tabs && (
          <div
            role="tablist"
            className="mt-2.5 flex rounded-[6px] bg-sz-n-100 p-[3px]"
          >
            {(
              [
                { value: "connected", label: "연결됨" },
                { value: "sent", label: "보낸 요청" },
              ] as const
            ).map(item => (
              <button
                key={item.value}
                type="button"
                role="tab"
                aria-selected={tabs.tab === item.value}
                onClick={() => tabs.onTabChange(item.value)}
                className={cn(
                  "flex-1 rounded-[4px] px-1 py-[5px] text-center text-[12px] font-medium",
                  tabs.tab === item.value
                    ? "bg-white text-sz-n-900 shadow-[0_1px_2px_rgba(0,0,0,0.06)]"
                    : "text-sz-n-600"
                )}
              >
                {item.label}
                {item.value === "sent" && tabs.sentWaitingCount > 0 && (
                  <span className="ml-1 font-semibold text-sz-accent-600">
                    {tabs.sentWaitingCount}
                  </span>
                )}
              </button>
            ))}
          </div>
        )}
      </div>

      <div className="flex-1 overflow-y-auto">
        {isSentTab ? (
          tabs.sentList
        ) : (
          <>
            {isLoading && threads.length === 0 && (
              <div className="px-4 py-8 text-center text-[12px] text-sz-n-500">
                불러오는 중…
              </div>
            )}
            {operatorThreads.map(thread => (
              <ThreadRow
                key={thread.threadId}
                thread={thread}
                isActive={thread.threadId === selectedThreadId}
                onSelect={() => onSelectThread(thread.threadId)}
              />
            ))}
            {creatorThreads.length > 0 && (
              <div className="px-3.5 pt-2.5 pb-1 text-[11px] font-semibold text-sz-n-500">
                인플루언서 {creatorCount}
              </div>
            )}
            {creatorThreads.map(thread => (
              <ThreadRow
                key={thread.threadId}
                thread={thread}
                isActive={thread.threadId === selectedThreadId}
                onSelect={() => onSelectThread(thread.threadId)}
              />
            ))}
          </>
        )}
      </div>

      <div className="flex h-16 shrink-0 items-center border-t border-sz-n-100 px-4">
        <SuspensionBlockedTip
          blocked={requestBlocked}
          placement="top"
          className="w-full"
        >
          <Button
            type="button"
            size="lg"
            className="w-full text-[12px]"
            disabled={requestBlocked}
            onClick={onClickRequest}
          >
            + 연결 요청
          </Button>
        </SuspensionBlockedTip>
      </div>
    </div>
  )
}
