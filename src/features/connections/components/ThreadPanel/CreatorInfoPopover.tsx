import { parseServerDateTime } from "@/common/utils/formatDate"
import { useActivityHistory } from "@/features/connections/hooks/useConnectionRequests"
import { ChevronDown } from "lucide-react"
import { useEffect, useRef, useState } from "react"

/**
 * 헤더 인플루언서명 ▾ → 정보 펼침(04 A1a · Y-5) — 쇼룸 정보(쇼룸 · 인스타그램 · 연결일) + 활동 이력 3줄
 * (정산 조정 협의 · 운영팀 중재 이슈 · 공구 중단 이력 · 금액 · 매출은 보이지 않음).
 * 활동 이력 = `GET /seller/connections/threads/{threadId}/activity-history`(스튜디오 S1a와 짝).
 * 인스타그램 주소는 서버 응답에 없어 줄을 뺐다 · 연결일은 수락 첫 카드에서 읽는다(없으면 줄을 뺀다).
 */
export default function CreatorInfoPopover(props: {
  threadId: number
  name: string
  connectedAt: string | null
}) {
  const { threadId, name, connectedAt } = props
  const [isOpen, setIsOpen] = useState(false)
  const boxRef = useRef<HTMLDivElement>(null)
  const { data: history, isLoading } = useActivityHistory(threadId, isOpen)

  useEffect(() => {
    if (!isOpen) return
    const handle = (event: MouseEvent) => {
      if (!boxRef.current?.contains(event.target as Node)) setIsOpen(false)
    }
    document.addEventListener("mousedown", handle)
    return () => document.removeEventListener("mousedown", handle)
  }, [isOpen])

  const connected = connectedAt
    ? parseServerDateTime(connectedAt).format("YYYY.MM.DD")
    : null

  const rows: Array<{ label: string; value: React.ReactNode }> = [
    { label: "쇼룸", value: name },
    ...(connected ? [{ label: "연결일", value: connected }] : []),
  ]
  const historyRows = history
    ? [
        { label: "정산 조정 협의", entry: history.settlementAdjustment },
        { label: "운영팀 중재 이슈", entry: history.operatorMediation },
        { label: "공구 중단 이력", entry: history.groupBuySuspension },
      ]
    : []

  return (
    <div ref={boxRef} className="relative">
      <button
        type="button"
        aria-expanded={isOpen}
        onClick={() => setIsOpen(open => !open)}
        className="flex max-w-full items-center gap-1 text-[13px] font-semibold text-sz-n-900"
      >
        <span className="truncate">{name}</span>
        <ChevronDown className="size-3.5 shrink-0 text-sz-n-500" aria-hidden />
      </button>
      {isOpen && (
        <div className="absolute top-full left-0 z-20 mt-2 w-[300px] rounded-[8px] border border-sz-n-200 bg-white p-4 shadow-[0_8px_24px_rgba(26,27,31,0.12)]">
          <div className="text-[11px] font-semibold text-sz-n-500">
            쇼룸 정보
          </div>
          <dl className="mt-2 flex flex-col gap-1.5 text-[12px]">
            {rows.map(row => (
              <div key={row.label} className="flex gap-2.5">
                <dt className="w-[72px] shrink-0 text-sz-n-500">{row.label}</dt>
                <dd className="min-w-0 flex-1 truncate text-sz-n-900">
                  {row.value}
                </dd>
              </div>
            ))}
          </dl>
          <div className="mt-3.5 border-t border-sz-n-100 pt-3 text-[11px] font-semibold text-sz-n-500">
            인플루언서 활동 이력
          </div>
          {isLoading && (
            <div className="mt-2 text-[12px] text-sz-n-500">불러오는 중…</div>
          )}
          <dl className="mt-2 flex flex-col gap-1.5 text-[12px]">
            {historyRows.map(row => (
              <div key={row.label} className="flex gap-2.5">
                <dt className="flex-1 text-sz-n-600">{row.label}</dt>
                <dd className="text-right text-sz-n-900 tabular-nums">
                  {row.entry.count === 0 ? "없음" : `${row.entry.count}건`}
                  {row.entry.count > 0 &&
                    (row.entry.latestAt || row.entry.latestResultLabel) && (
                      <span className="block text-[11px] text-sz-n-500">
                        {[
                          row.entry.latestAt &&
                            `최근 ${parseServerDateTime(row.entry.latestAt).format("YYYY.MM.DD")}`,
                          row.entry.latestResultLabel,
                        ]
                          .filter(Boolean)
                          .join(" · ")}
                      </span>
                    )}
                </dd>
              </div>
            ))}
          </dl>
          <div className="mt-2.5 text-[11px] leading-[1.6] text-sz-n-500">
            금액 · 매출은 보이지 않아요
          </div>
        </div>
      )}
    </div>
  )
}
