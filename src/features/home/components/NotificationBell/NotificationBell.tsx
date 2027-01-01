import toast from "@/common/lib/toast"
import { formatListTime } from "@/common/utils/formatListTime"
import NotificationCategoryIcon from "@/features/home/components/NotificationBell/NotificationCategoryIcon"
import {
  useGetNotificationList,
  useGetNotificationSummary,
  useMarkAllNotificationsRead,
  useMarkNotificationRead,
} from "@/features/home/hooks/useNotifications"
import type { NotificationItem } from "@/features/home/types"
import TermsChangeModal from "@/features/home/components/NotificationBell/TermsChangeModal"
import {
  notificationTermsId,
  resolveNotificationPath,
} from "@/features/home/utils/notificationTarget"
import { cn } from "@/lib/utils"
import { useEffect, useRef, useState } from "react"
import { useNavigate } from "react-router-dom"

/**
 * 탑바 종 알림 — 시안 ui-partner-22 rev.7(쇼룸 스튜디오 03 H1a와 같은 문법 · `.bl` · `.nd`).
 *
 * - 종 = 테두리 없는 34px 버튼 · 안 읽은 알림이 있으면 숫자 없이 8px 빨간 점(흰 테두리 2px) · 건수는 창 머리 「안 읽음 N」
 * - 한 건 = 분류 아이콘 · 제목 한 줄 · 보조 한 줄 · 시간(목록 시간 규칙 `formatListTime`) · 안 읽은 건은 아이콘만 인디고 + 오른쪽 점
 * - 전체 / 안 읽음 탭 없음 · 알림 안에 버튼 없음 · 줄을 누르면 읽음 처리 + 그 건의 상세로 이동 + 창 닫힘
 * - 지워진 대상은 이동하지 않고 토스트 「이미 삭제된 항목이에요」 — 창은 열어 둬 다른 알림을 바로 누를 수 있게 한다
 * - 바깥 클릭 · Esc로 닫힘 — 브랜드 메뉴도 바깥 클릭에 닫히므로 둘이 동시에 열리지 않는다
 *
 * 문구(title · body)는 서버가 굳혀 내린 값을 그대로 쓴다 — 해요체 · 한 줄 길이는 서버 문구 표(Y-23)가 바꾼다.
 * 요약 첫 조회가 실패하면 종 자체를 그리지 않는다 — 빈 종이 「알림 없음」으로 오독된다.
 */
export default function NotificationBell(props: { enabled: boolean }) {
  const { enabled } = props
  const [open, setOpen] = useState(false)
  const [termsId, setTermsId] = useState<number | null>(null)
  const rootRef = useRef<HTMLDivElement>(null)
  const {
    data: summary,
    error,
    refetch: refetchSummary,
  } = useGetNotificationSummary(enabled)

  useEffect(() => {
    if (!open) return
    const onPointerDown = (event: MouseEvent) => {
      if (!rootRef.current?.contains(event.target as Node)) setOpen(false)
    }
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") setOpen(false)
    }
    document.addEventListener("mousedown", onPointerDown)
    document.addEventListener("keydown", onKeyDown)
    return () => {
      document.removeEventListener("mousedown", onPointerDown)
      document.removeEventListener("keydown", onKeyDown)
    }
  }, [open])

  // 첫 조회가 실패하면 숨긴다 — 받은 적 있는 값이 있으면 그대로 둔다
  if (!enabled || (error && !summary)) return null

  const unreadCount = summary?.unreadCount ?? 0

  const toggle = () => {
    // 열 때 점도 맞춘다 — 폴링 사이에 온 알림이 목록에만 보이지 않게
    if (!open) void refetchSummary()
    setOpen(prev => !prev)
  }

  return (
    // 창은 벨이 아니라 탑바 오른쪽 끝(본문 오른쪽 선)에 맞춘다(시안 22 N1)
    <div ref={rootRef}>
      <button
        type="button"
        onClick={toggle}
        aria-label={unreadCount > 0 ? "새 알림 있음" : "알림"}
        aria-expanded={open}
        aria-haspopup="dialog"
        className={cn(
          "relative flex h-[34px] w-[34px] cursor-pointer items-center justify-center rounded-[6px] text-sz-n-600 hover:bg-sz-n-100 hover:text-sz-n-900",
          open && "bg-sz-n-100 text-sz-n-900"
        )}
      >
        <svg
          className="h-[18px] w-[18px]"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
          aria-hidden
        >
          <path d="M18 8a6 6 0 0 0-12 0c0 7-3 9-3 9h18s-3-2-3-9" />
          <path d="M13.73 21a2 2 0 0 1-3.46 0" />
        </svg>
        {unreadCount > 0 && (
          <span
            aria-hidden
            className="absolute top-1.5 right-[7px] h-2 w-2 rounded-full bg-sz-danger-text shadow-[0_0_0_2px_#fff]"
          />
        )}
      </button>

      {open && (
        <NotificationDropdown
          unreadCount={unreadCount}
          onClose={() => setOpen(false)}
          onOpenTerms={setTermsId}
        />
      )}
      {termsId !== null && (
        <TermsChangeModal
          documentId={termsId}
          onClose={() => setTermsId(null)}
        />
      )}
    </div>
  )
}

/** 제목 안의 `emphasis`(상대 이름 · 금액 · 「반려」 같은 결과 낱말)만 굵게 — 시안 `.nd-tt b` */
function NotificationTitle(props: { item: NotificationItem }) {
  const { title, emphasis } = props.item
  const index = emphasis ? title.indexOf(emphasis) : -1
  if (!emphasis || index < 0) return <>{title}</>
  return (
    <>
      {title.slice(0, index)}
      <b>{emphasis}</b>
      {title.slice(index + emphasis.length)}
    </>
  )
}

function NotificationDropdown(props: {
  unreadCount: number
  onClose: () => void
  onOpenTerms: (documentId: number) => void
}) {
  const { unreadCount, onClose, onOpenTerms } = props
  const navigate = useNavigate()
  const { data, isLoading, isError } = useGetNotificationList(true)
  const markRead = useMarkNotificationRead()
  const markAllRead = useMarkAllNotificationsRead()
  const items = data?.content ?? []
  const hasUnread = unreadCount > 0 || items.some(item => !item.read)

  const checkingRef = useRef(false)
  const handleClick = async (item: NotificationItem) => {
    if (checkingRef.current) return
    if (!item.read) markRead.mutate(item.notificationId)
    const termsId = notificationTermsId(item)
    if (termsId !== null) {
      onClose()
      onOpenTerms(termsId)
      return
    }
    checkingRef.current = true
    const { path, gone } = await resolveNotificationPath(item).finally(() => {
      checkingRef.current = false
    })
    if (gone) {
      // 이동하지 않고 오류 토스트만 — 창은 열어 둬 다른 알림을 바로 누를 수 있게 한다(22 · 17 T5)
      toast.error("이미 삭제된 항목이에요")
      return
    }
    onClose()
    if (path) navigate(path)
  }

  return (
    <div
      role="dialog"
      aria-label="알림"
      className="absolute top-full right-6 z-40 w-[380px] overflow-hidden rounded-[10px] border border-sz-n-200 bg-white text-left shadow-[0_8px_24px_rgba(26,27,31,0.10)]"
    >
      <div className="flex items-center gap-2 px-4 pt-3.5 pb-2.5">
        <span className="text-[13px] font-semibold text-sz-n-900">알림</span>
        {unreadCount > 0 && (
          <span className="text-[11px] font-semibold text-sz-accent-600 tabular-nums">
            안 읽음 {unreadCount}
          </span>
        )}
        <button
          type="button"
          onClick={() => markAllRead.mutate()}
          disabled={!hasUnread || markAllRead.isPending}
          className="ml-auto cursor-pointer text-[11px] text-sz-n-500 hover:text-sz-n-900 hover:underline disabled:cursor-default disabled:text-sz-n-300 disabled:no-underline"
        >
          모두 읽음
        </button>
      </div>

      {isLoading ? (
        <div className="px-4 pt-9 pb-10 text-center text-[12px] text-sz-n-500">
          불러오는 중…
        </div>
      ) : isError ? (
        <div className="px-4 pt-9 pb-10 text-center text-[12px] text-sz-n-500">
          알림을 불러오지 못했어요
        </div>
      ) : items.length === 0 ? (
        <div className="px-4 pt-9 pb-10 text-center text-[12px] text-sz-n-500">
          받은 알림이 없어요
        </div>
      ) : (
        <div className="max-h-[440px] overflow-y-auto px-1.5 pb-1.5">
          {items.map(item => (
            <button
              key={item.notificationId}
              type="button"
              onClick={() => void handleClick(item)}
              className="flex w-full cursor-pointer items-start gap-3 rounded-[8px] p-2.5 text-left hover:bg-sz-n-50"
            >
              <span
                className={cn(
                  "flex h-8 w-8 shrink-0 items-center justify-center rounded-full",
                  item.read
                    ? "bg-sz-n-100 text-sz-n-600"
                    : "bg-sz-accent-50 text-sz-accent-600"
                )}
              >
                <NotificationCategoryIcon item={item} />
              </span>
              <span className="flex min-w-0 flex-1 flex-col">
                <span
                  className={cn(
                    "truncate text-[12px] leading-[1.45]",
                    item.read
                      ? "text-sz-n-600 [&_b]:font-medium [&_b]:text-sz-n-700"
                      : "text-sz-n-700 [&_b]:font-semibold [&_b]:text-sz-n-900"
                  )}
                >
                  <NotificationTitle item={item} />
                </span>
                {item.body && (
                  <span className="mt-px truncate text-[11px] text-sz-n-500">
                    {item.body}
                  </span>
                )}
              </span>
              <span className="flex shrink-0 flex-col items-end gap-2 pt-0.5">
                <span className="text-[10px] whitespace-nowrap text-sz-n-500 tabular-nums">
                  {formatListTime(item.createdAt)}
                </span>
                {!item.read && (
                  <i
                    aria-label="안 읽음"
                    className="block h-[7px] w-[7px] rounded-full bg-sz-accent-500"
                  />
                )}
              </span>
            </button>
          ))}
        </div>
      )}

      <div className="border-t border-sz-n-100 px-4 py-2.5 text-center text-[10px] text-sz-n-500">
        최근 30일 알림까지 보여요
      </div>
    </div>
  )
}
