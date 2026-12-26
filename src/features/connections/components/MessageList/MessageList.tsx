import UploadingChip from "@/features/connections/components/Attachment/UploadingChip"
import SystemCard, {
  SysBar,
  type AdjustmentResponse,
} from "@/features/connections/components/IssueThread/SystemCard"
import MessageBubble from "@/features/connections/components/MessageBubble/MessageBubble"
import type { AdjustmentView } from "@/features/connections/services/adjustmentService"
import type {
  AttachmentSummary,
  MessageItem,
} from "@/features/connections/services/threadService"
import type { OutgoingMessage } from "@/features/connections/types"
import {
  formatDayMark,
  formatMessageTime,
} from "@/features/connections/utils/format"
import { parseServerDateTime } from "@/common/utils/formatDate"
import { useCallback, useEffect, useMemo, useRef, type ReactNode } from "react"

/** 대화 사이에 끼우는 화면 카드(콘텐츠 초안 · DEV) — 시각 순으로 말풍선과 섞인다 */
export interface TimelineExtra {
  key: string
  at: string
  node: ReactNode
}

interface MessageListProps {
  messages: Array<MessageItem>
  outgoing: Array<OutgoingMessage>
  counterpartName: string
  /** 첫 페이지를 아직 못 받았다 — 빈 본문 대신 불러오는 중 안내를 띄운다 */
  isLoading?: boolean
  hasOlderMessages: boolean
  isFetchingOlder: boolean
  onLoadOlder: () => void
  onRetry: (clientMessageId: string) => void
  onCancel: (clientMessageId: string) => void
  /** `senderLabel`은 라이트박스 상단의 "보낸 사람 · 시각" 표기다 */
  onClickImage: (
    images: Array<AttachmentSummary>,
    index: number,
    senderLabel: string
  ) => void
  onPlayVideo: (attachment: AttachmentSummary) => void
  /** 이슈 스레드의 고정 카드 — 정산 조정 카드의 버튼 · 이름을 여기서 읽는다(1:1 스레드면 null) */
  issueView?: AdjustmentView | null
  /** 응답 요청이 나가는 중 — 카드 버튼을 잠근다 */
  isResponding?: boolean
  onRespond?: (response: AdjustmentResponse, proposalId: number) => void
  /**
   * 시스템 카드를 화면이 직접 그린다(연결 요청 수락 첫 카드 · 제안서 카드 · 회색 한 줄) — null이면 기본 카드
   */
  renderCard?: (message: MessageItem) => ReactNode | null
  extras?: Array<TimelineExtra>
}

/** 맨 아래로 본다고 칠 여유(px) — 이 안이면 새 내용이 붙을 때 아래로 따라간다 */
const STICK_TO_BOTTOM_PX = 120

/**
 * 스레드 본문 (시안 `.th-body`).
 *
 * **열면 가장 최근 메시지(맨 아래)부터 보인다.** 첫 페이지를 받기 전에 빈 본문에서 「맨 아래로 내렸다」고
 * 끝내면 메시지가 들어온 뒤 위쪽에 머문다 — 그래서 「맨 아래에 붙어 있음」을 상태로 들고, 본문 높이가
 * 바뀔 때마다(첫 페이지 도착 · 이미지 로드 · 이슈 카드 버튼) 붙어 있으면 다시 맨 아래로 내린다.
 * 사용자가 위로 올려 과거 대화를 읽는 중이면 붙어 있지 않으므로 폴링으로 새 메시지가 와도 끌어내리지 않는다.
 * 내가 보낸 메시지는 읽던 자리와 상관없이 맨 아래로 내린다.
 *
 * 오래된 메시지는 위로 스크롤할 때 이어서 불러온다. 그때 스크롤이 튀지 않도록
 * 불러오기 전후의 `scrollHeight` 차이만큼 위치를 보정한다 — 보정하지 않으면
 * 새로 붙은 높이만큼 읽던 자리가 아래로 밀려난다.
 */
export default function MessageList(props: MessageListProps) {
  const {
    messages,
    outgoing,
    counterpartName,
    isLoading = false,
    hasOlderMessages,
    isFetchingOlder,
    onLoadOlder,
    onRetry,
    onCancel,
    onClickImage,
    onPlayVideo,
    issueView = null,
    isResponding = false,
    onRespond,
    renderCard,
    extras,
  } = props

  // 말풍선 · 시스템 카드와 화면 카드를 시각 순으로 섞는다(같은 시각이면 메시지 먼저)
  const timeline = useMemo(() => {
    const items: Array<
      | { type: "message"; at: string; message: MessageItem }
      | { type: "extra"; at: string; extra: TimelineExtra }
    > = messages.map(message => ({
      type: "message" as const,
      at: message.createdAt,
      message,
    }))
    if (!extras || extras.length === 0) return items
    const time = (value: string) => parseServerDateTime(value).valueOf()
    return [
      ...items,
      ...extras.map(extra => ({
        type: "extra" as const,
        at: extra.at,
        extra,
      })),
    ].sort((a, b) => time(a.at) - time(b.at))
  }, [messages, extras])

  const scrollRef = useRef<HTMLDivElement>(null)
  const contentRef = useRef<HTMLDivElement>(null)
  const previousScrollHeight = useRef<number | null>(null)
  /** 맨 아래에 붙어 있다 — 처음 열 때는 붙은 채로 시작한다 */
  const isPinnedToBottom = useRef(true)
  const previousOutgoingCount = useRef(outgoing.length)
  const lastMessageId = messages.at(-1)?.messageId ?? null

  const scrollToBottom = useCallback(() => {
    const element = scrollRef.current
    if (element) {
      element.scrollTop = element.scrollHeight
    }
  }, [])

  /*
    새 메시지가 오면 맨 아래로 따라간다. 단 **이미 맨 아래에 붙어 있을 때만** —
    과거 대화를 읽는 중에 폴링으로 새 메시지가 들어왔다고 화면을 끌어내리면
    읽던 자리를 잃는다. 내가 방금 보낸 메시지(전송 중 말풍선이 늘었다)는 예외로 항상 내린다.
  */
  useEffect(() => {
    if (outgoing.length > previousOutgoingCount.current) {
      isPinnedToBottom.current = true
    }
    previousOutgoingCount.current = outgoing.length
    if (previousScrollHeight.current === null && isPinnedToBottom.current) {
      scrollToBottom()
    }
  }, [lastMessageId, outgoing.length, scrollToBottom])

  /*
    본문 높이가 뒤늦게 바뀌는 경우 — 첫 페이지 도착 직후의 이미지 로드, 이슈 카드 버튼, 종결 안내 등.
    붙어 있으면 다시 맨 아래로 내린다. 이전 메시지를 붙이는 중이면 아래 보정 효과가 맡는다.
  */
  useEffect(() => {
    const content = contentRef.current
    if (!content || typeof ResizeObserver === "undefined") {
      return
    }
    const observer = new ResizeObserver(() => {
      if (previousScrollHeight.current === null && isPinnedToBottom.current) {
        scrollToBottom()
      }
    })
    observer.observe(content)
    return () => observer.disconnect()
  }, [scrollToBottom])

  // 이전 메시지를 붙인 직후 읽던 위치를 그대로 유지
  useEffect(() => {
    const element = scrollRef.current
    if (!element || previousScrollHeight.current === null || isFetchingOlder) {
      return
    }
    element.scrollTop = element.scrollHeight - previousScrollHeight.current
    previousScrollHeight.current = null
  }, [isFetchingOlder, messages.length])

  const handleScroll = useCallback(() => {
    const element = scrollRef.current
    if (!element) {
      return
    }
    isPinnedToBottom.current =
      element.scrollHeight - element.scrollTop - element.clientHeight <
      STICK_TO_BOTTOM_PX
    if (!hasOlderMessages || isFetchingOlder) {
      return
    }
    if (element.scrollTop < 80) {
      previousScrollHeight.current = element.scrollHeight
      onLoadOlder()
    }
  }, [hasOlderMessages, isFetchingOlder, onLoadOlder])

  return (
    <div
      ref={scrollRef}
      onScroll={handleScroll}
      className="flex flex-1 flex-col overflow-y-auto p-5"
    >
      {/* 높이 변화를 재는 안쪽 틀 — 바깥은 스크롤 상자라 내용이 늘어도 자기 크기는 그대로다 */}
      <div ref={contentRef} className="flex flex-1 flex-col items-start gap-4">
        {isLoading && messages.length === 0 && (
          <div className="my-auto self-center text-[12px] text-sz-n-500">
            대화를 불러오는 중…
          </div>
        )}

        {isFetchingOlder && (
          <div className="self-center text-[11px] text-sz-n-400">
            이전 메시지를 불러오는 중…
          </div>
        )}

        {timeline.map((item, index) => {
          const dayMark = formatDayMark(item.at)
          const showDayMark =
            index === 0 || dayMark !== formatDayMark(timeline[index - 1].at)
          const dayMarkNode = showDayMark && (
            <div className="self-center text-center text-[11px] text-sz-n-400">
              {dayMark}
            </div>
          )

          if (item.type === "extra") {
            return (
              <div key={item.extra.key} className="contents">
                {dayMarkNode}
                {item.extra.node}
              </div>
            )
          }
          const message = item.message

          return (
            <div key={message.messageId} className="contents">
              {dayMarkNode}
              {message.messageType === "SYSTEM" ? (
                (renderCard?.(message) ?? (
                  <SystemCard
                    message={message}
                    view={issueView}
                    pendingResponse={isResponding}
                    onRespond={(response, proposalId) =>
                      onRespond?.(response, proposalId)
                    }
                  />
                ))
              ) : (
                <MessageBubble
                  isMine={message.mine}
                  senderName={counterpartName}
                  content={message.content}
                  attachments={message.attachments}
                  timestamp={formatMessageTime(message.createdAt)}
                  onClickImage={(images, index) =>
                    onClickImage(
                      images,
                      index,
                      `${message.mine ? "나" : counterpartName} · ${formatMessageTime(
                        message.createdAt
                      )}`
                    )
                  }
                  onPlayVideo={onPlayVideo}
                />
              )}
            </div>
          )
        })}

        {/* 시안 T3 — 합의로 닫힌 이슈는 끝에 종결 안내를 남긴다(같은 사안 재요청 불가) */}
        {issueView?.status === "AGREED" && (
          <SysBar>
            <b>종결된 이슈예요.</b> 같은 사안으로 다시 요청할 수 없어요 · 일반
            대화는 대화방에서 계속할 수 있어요
          </SysBar>
        )}

        {outgoing.map(message => (
          <MessageBubble
            key={message.clientMessageId}
            isMine
            content={message.content}
            timestamp={message.status === "failed" ? "" : "전송 중…"}
            isFailed={message.status === "failed"}
            failureReason={message.error}
            onRetry={() => onRetry(message.clientMessageId)}
            onCancel={() => onCancel(message.clientMessageId)}
          >
            {message.attachments.map(attachment => (
              <UploadingChip
                key={attachment.localId}
                attachment={attachment}
                isMine
              />
            ))}
          </MessageBubble>
        ))}
      </div>
    </div>
  )
}
