import { parseServerDateTime } from "@/common/utils/formatDate"
import { useActivityHistory } from "@/features/connections/hooks/useConnectionRequests"
import { ChevronDown } from "lucide-react"
import { useEffect, useRef, useState } from "react"

/**
 * 헤더 인플루언서명 ▾ → 정보 펼침(04 A1a · Y-5) — 쇼룸 정보(쇼룸 · 인스타그램 · 연결일) + 활동 이력 3줄
 * (정산 조정 협의 · 운영팀 중재 이슈 · 공구 중단 이력 · 금액 · 매출은 보이지 않음).
 * 서버에 연결 상대 정보 · 활동 이력 API가 없어 DEV에서만 쓴다(스튜디오 S1a와 짝).
 */
export default function CreatorInfoPopover(props: {
  creatorId: number | null
  name: string
  connectedAt: string | null
}) {
  const { creatorId, name, connectedAt } = props
  const [isOpen, setIsOpen] = useState(false)
  const boxRef = useRef<HTMLDivElement>(null)
  const { data: history } = useActivityHistory(creatorId, isOpen)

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
    {
      label: "인스타그램",
      value: history?.instagramUrl ? (
        <a
          href={history.instagramUrl}
          target="_blank"
          rel="noreferrer"
          className="font-medium text-sz-accent-600 hover:underline"
        >
          바로가기 ↗
        </a>
      ) : (
        ""
      ),
    },
    { label: "연결일", value: connected ?? "" },
  ]
  const historyRows = history
    ? [
        { label: "정산 조정 협의", count: history.settlementAdjustmentCount },
        { label: "운영팀 중재 이슈", count: history.mediationIssueCount },
        { label: "공구 중단 이력", count: history.groupBuySuspensionCount },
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
          <dl className="mt-2 flex flex-col gap-1.5 text-[12px]">
            {historyRows.map(row => (
              <div key={row.label} className="flex gap-2.5">
                <dt className="flex-1 text-sz-n-600">{row.label}</dt>
                <dd className="text-sz-n-900 tabular-nums">
                  {row.count === 0 ? "없음" : `${row.count}건`}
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
