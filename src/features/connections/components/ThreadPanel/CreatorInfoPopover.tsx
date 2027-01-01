import { parseServerDateTime } from "@/common/utils/formatDate"
import { useActivityHistory } from "@/features/connections/hooks/useConnectionRequests"
import { cn } from "@/lib/utils"
import { ChevronDown } from "lucide-react"
import { useEffect, useRef, useState, type ReactNode } from "react"

/**
 * 헤더 인플루언서명 ▾ → 정보 펼침(04 A1a · Y-5) — 쇼룸 정보(쇼룸 · 인스타그램 · 연결일) + 활동 이력 3줄
 * (정산 조정 협의 · 운영팀 중재 이슈 · 공구 중단 이력).
 * 활동 이력 = `GET /seller/connections/threads/{threadId}/activity-history`(스튜디오 S1a와 짝).
 * 인스타그램 주소가 없으면 줄을 뺀다 · 연결일은 응답에 없으면 수락 첫 카드에서 읽는다.
 */
export default function CreatorInfoPopover(props: {
  threadId: number
  name: string
  connectedAt: string | null
}) {
  const { threadId, name } = props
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

  const connectedAt = history?.connectedAt ?? props.connectedAt
  const connected = connectedAt
    ? parseServerDateTime(connectedAt).format("YYYY.MM.DD")
    : null

  const rows: Array<InfoRow> = [
    { label: "쇼룸", value: `${name}의 쇼룸` },
    ...(history?.instagramUrl
      ? [
          {
            label: "인스타그램",
            value: (
              <a
                href={history.instagramUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="font-medium text-sz-accent-600 no-underline"
              >
                바로가기 ↗
              </a>
            ),
          },
        ]
      : []),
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
        className={cn(
          "-ml-1.5 flex max-w-full items-center gap-1.5 rounded-[6px] px-1.5 py-[3px] text-[13px] font-semibold text-sz-n-900 hover:bg-sz-n-100",
          isOpen && "bg-sz-n-100"
        )}
      >
        <span className="truncate">{name}</span>
        <ChevronDown className="size-3.5 shrink-0 text-sz-n-500" aria-hidden />
      </button>
      {isOpen && (
        <div className="absolute top-full left-0 z-20 mt-[26px] flex w-[320px] flex-col gap-3 rounded-[8px] border border-sz-n-200 bg-white px-4 py-3.5 shadow-[0_8px_24px_rgba(26,27,31,0.12)]">
          <InfoGroup title="쇼룸 정보" rows={rows} />
          <InfoGroup
            title="인플루언서 활동 이력"
            rows={
              isLoading
                ? [{ label: "불러오는 중…", value: "" }]
                : historyRows.map(({ label, entry }) => ({
                    label,
                    value: entry.count === 0 ? "없음" : `${entry.count}건`,
                    sub:
                      entry.count === 0
                        ? undefined
                        : [
                            entry.latestAt &&
                              `최근 ${parseServerDateTime(entry.latestAt).format("YYYY.MM.DD")}`,
                            entry.latestResultLabel,
                          ]
                            .filter(Boolean)
                            .join(" · "),
                  }))
            }
          />
        </div>
      )}
    </div>
  )
}

interface InfoRow {
  label: string
  value: ReactNode
  sub?: string
}

/** 시안 `.bdd .cr` — 왼쪽 이름 · 오른쪽 값, 줄마다 아랫선 */
function InfoGroup(props: { title: string; rows: Array<InfoRow> }) {
  return (
    <div>
      <h4 className="mb-1.5 text-[11px] font-semibold text-sz-n-500">
        {props.title}
      </h4>
      <dl>
        {props.rows.map(row => (
          <div
            key={row.label}
            className="flex justify-between gap-2.5 border-b border-sz-n-100 py-[7px] text-[12px] last:border-b-0"
          >
            <dt className="shrink-0 text-sz-n-600">{row.label}</dt>
            <dd className="min-w-0 text-right font-medium text-sz-n-900">
              {row.value}
              {row.sub && (
                <span className="block text-[11px] font-normal text-sz-n-500">
                  {row.sub}
                </span>
              )}
            </dd>
          </div>
        ))}
      </dl>
    </div>
  )
}
