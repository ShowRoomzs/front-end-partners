import useDebounce from "@/common/hooks/useDebounce"
import { parseServerDateTime } from "@/common/utils/formatDate"
import CounterpartAvatar from "@/features/connections/components/CounterpartAvatar/CounterpartAvatar"
import { useCreatorCandidates } from "@/features/connections/hooks/useConnectionRequests"
import { isCreatorKeywordSearchable } from "@/features/connections/services/requestService"
import type { CreatorCandidate } from "@/features/connections/types"
import { formatFollowerCount } from "@/features/connections/utils/format"
import { INPUT_CLASS } from "@/features/contracts/components/shared/styles"
import Btn from "@/features/contracts/components/shared/Btn"
import { cn } from "@/lib/utils"
import { Search, X } from "lucide-react"
import {
  Fragment,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react"

interface CreatorSearchFieldProps {
  selected: CreatorCandidate | null
  onSelect: (candidate: CreatorCandidate) => void
  /** [바꾸기] — 사람만 다시 찾는다(메시지 · 제안서 · 첨부는 부모가 그대로 둔다) */
  onChange: () => void
  /** request = 연결·소통 B1(연결됨은 [스레드 열기]) · proposal = 03a P3h(연결됨도 고름 → P3i) */
  mode: "request" | "proposal"
  /** proposal 모드 — 이 제안서의 답을 기다리는 사람은 고를 수 없다 */
  proposalId?: number | null
  disabled?: boolean
  onOpenThread?: (threadId: number) => void
  /** 「요청 중」 줄 [보낸 요청 보기] — 그 사람(creatorId)의 요청 줄로 */
  onViewSentRequest?: (creatorId: number) => void
}

/** 띄어쓰기 · 밑줄은 빼고 비교(Y-4) — 굵게 칠할 자리를 찾을 때도 같은 규칙 */
const normalize = (value: string) =>
  value.replace(/[\s_]/g, "").replace(/^@/, "").toLowerCase()

const shortDate = (value: string) => parseServerDateTime(value).format("MM.DD")

/** 맞는 글자를 굵게 — 원문에서 띄어쓰기 · 밑줄을 건너뛰며 맞춘다 */
function Highlight(props: {
  text: string
  keyword: string
  /** 고를 수 없는 줄 — 맞는 글자도 회색 */
  muted?: boolean
}) {
  const { text, keyword } = props
  const query = normalize(keyword)
  if (!query) return <>{text}</>
  const chars = Array.from(text)
  const plain: Array<{ ch: string; index: number }> = []
  chars.forEach((ch, index) => {
    if (!/[\s_]/.test(ch)) plain.push({ ch: ch.toLowerCase(), index })
  })
  const joined = plain.map(item => item.ch).join("")
  const at = joined.indexOf(query)
  if (at < 0) return <>{text}</>
  const from = plain[at].index
  const to = plain[at + query.length - 1].index
  return (
    <>
      {chars.slice(0, from).join("")}
      <b className={cn("font-bold", !props.muted && "text-sz-n-900")}>
        {chars.slice(from, to + 1).join("")}
      </b>
      {chars.slice(to + 1).join("")}
    </>
  )
}

/** 시안 `.btn-sm` — 28px · 11px */
const SMALL_BTN = "h-7 shrink-0 px-2.5 text-[11px]"

/** 이름 옆 작은 상태 글자(점 달린 배지는 쓰지 않음) */
function StateTag(props: { tone: "gray" | "green"; children: ReactNode }) {
  return (
    <span
      className={cn(
        "ml-1.5 inline-block h-[17px] rounded-[4px] border px-[5px] align-[1px] text-[10.5px] leading-[15px] font-medium",
        props.tone === "green"
          ? "border-transparent bg-sz-success-bg text-sz-success-text"
          : "border-sz-n-200 bg-white text-sz-n-500"
      )}
    >
      {props.children}
    </span>
  )
}

type RowKind =
  | { kind: "pick"; note: string | null }
  | { kind: "requested" }
  | { kind: "connected" }
  | { kind: "blocked"; note: string }

function rowKind(
  candidate: CreatorCandidate,
  mode: "request" | "proposal",
  proposalId: number | null
): RowKind {
  if (!candidate.connectable) {
    return {
      kind: "blocked",
      note: "지금은 연결 요청을 받을 수 없는 쇼룸이에요",
    }
  }
  if (
    mode === "proposal" &&
    proposalId !== null &&
    candidate.waitingProposalIds.includes(proposalId)
  ) {
    return { kind: "blocked", note: "이 제안서의 답을 기다리는 중이에요" }
  }
  if (candidate.connectionStatus === "REQUESTED") return { kind: "requested" }
  if (candidate.connectionStatus === "CONNECTED") {
    return mode === "proposal"
      ? { kind: "pick", note: null }
      : { kind: "connected" }
  }
  return {
    kind: "pick",
    note: candidate.lastRejectedAt
      ? `${shortDate(candidate.lastRejectedAt)}에 거절했어요`
      : null,
  }
}

/**
 * 받는 사람 검색 칸(04 B1 · B1a · B2 · 03a P3f · P3h).
 *
 * 처음 열면 이 칸에 커서 · 2글자부터 0.3초 쉬면 찾음 · 쇼룸명 · @아이디 둘 다 · 맞는 글자 굵게 ·
 * 줄 = 프로필 · 쇼룸명 · @아이디 · 팔로워 · 고를 수 있는 사람 먼저, 요청 중 · 연결됨 · 고를 수 없는 쇼룸은
 * 아래 묶음 · 위/아래 키 · Enter · 최대 20명(목록 안 스크롤). 고르면 목록이 닫히고 카드 + [바꾸기].
 * 검색 규칙(2글자 · 아이디 · 밑줄 무시 · 정렬 · 최대 20명)은 서버 몫(Y-4) — 1글자면 서버가 400이라 부르지 않는다.
 */
export default function CreatorSearchField(props: CreatorSearchFieldProps) {
  const {
    selected,
    onSelect,
    onChange,
    mode,
    proposalId = null,
    disabled = false,
    onOpenThread,
    onViewSentRequest,
  } = props
  const [keyword, setKeyword] = useState("")
  const [activeIndex, setActiveIndex] = useState(0)
  const [isSlow, setIsSlow] = useState(false)
  const inputRef = useRef<HTMLInputElement>(null)
  const debounced = useDebounce(keyword, 300)
  const { data, isFetching } = useCreatorCandidates(
    debounced,
    mode === "proposal" ? proposalId : null
  )

  const trimmed = keyword.trim()
  const isSearchable = isCreatorKeywordSearchable(trimmed)

  // 검색이 1초 넘게 걸리면 「찾는 중」
  useEffect(() => {
    if (!isFetching) {
      setIsSlow(false)
      return
    }
    const timer = setTimeout(() => setIsSlow(true), 1000)
    return () => clearTimeout(timer)
  }, [isFetching])

  const { pickable, others } = useMemo(() => {
    const rows = (isSearchable ? (data ?? []) : []).map(candidate => ({
      candidate,
      state: rowKind(candidate, mode, proposalId),
    }))
    // 03a P3h — 이미 연결된 쇼룸(고르면 스레드로 감)은 새로 보내는 사람 아래 묶음
    const picks = rows.filter(row => row.state.kind === "pick")
    const isLinked = (row: (typeof rows)[number]) =>
      row.candidate.connectionStatus === "CONNECTED"
    return {
      pickable: [
        ...picks.filter(row => !isLinked(row)),
        ...picks.filter(isLinked),
      ],
      others: rows.filter(row => row.state.kind !== "pick"),
    }
  }, [data, isSearchable, mode, proposalId])

  useEffect(() => setActiveIndex(0), [debounced])

  const pick = (candidate: CreatorCandidate) => {
    onSelect(candidate)
    setKeyword("")
  }

  const handleKeyDown = (event: React.KeyboardEvent<HTMLInputElement>) => {
    if (pickable.length === 0) return
    if (event.key === "ArrowDown") {
      event.preventDefault()
      setActiveIndex(index => Math.min(index + 1, pickable.length - 1))
    } else if (event.key === "ArrowUp") {
      event.preventDefault()
      setActiveIndex(index => Math.max(index - 1, 0))
    } else if (event.key === "Enter") {
      event.preventDefault()
      const row = pickable[activeIndex]
      if (row) pick(row.candidate)
    }
  }

  const firstLinkedIndex = pickable.findIndex(
    row => row.candidate.connectionStatus === "CONNECTED"
  )
  // 03a P3b — 고른 사람이 있어도 찾는 칸은 그대로 보인다(다시 찾으면 바뀐다)
  const selectedCard = selected && (
    <div className="flex items-center gap-2.5 rounded-[6px] border border-sz-n-200 bg-white px-3 py-2.5">
      <CounterpartAvatar
        name={selected.showroomName}
        imageUrl={selected.profileImageUrl}
        className="h-8 w-8"
      />
      <div className="min-w-0 flex-1">
        <div className="truncate text-[12px] font-semibold text-sz-n-900">
          {selected.showroomName}
          {selected.connectionStatus === "CONNECTED" && (
            <StateTag tone="green">연결됨</StateTag>
          )}
        </div>
        <div className="truncate text-[11px] text-sz-n-500">
          {[
            selected.showroomHandle ? `@${selected.showroomHandle}` : null,
            formatFollowerCount(selected.followerCount),
          ]
            .filter(Boolean)
            .join(" · ")}
        </div>
      </div>
      <Btn
        variant="secondary"
        className={SMALL_BTN}
        disabled={disabled}
        onClick={() => {
          onChange()
          setKeyword("")
          setTimeout(() => inputRef.current?.focus())
        }}
      >
        바꾸기
      </Btn>
    </div>
  )
  if (selectedCard && mode === "request") return selectedCard

  const hasRows = pickable.length + others.length > 0
  const showList = trimmed.length > 0

  return (
    <div className="relative">
      <div className="relative">
        <Search
          className="absolute top-1/2 left-2.5 size-3.5 -translate-y-1/2 text-sz-n-400"
          aria-hidden
        />
        <input
          ref={inputRef}
          autoFocus
          aria-label="받는 사람 검색"
          disabled={disabled}
          className={cn(INPUT_CLASS, "h-[38px] w-full pr-8 pl-8")}
          placeholder={
            mode === "proposal"
              ? "쇼룸명 · 아이디로 찾기"
              : "쇼룸명이나 @아이디로 찾아요"
          }
          value={keyword}
          onChange={event => setKeyword(event.target.value)}
          onKeyDown={handleKeyDown}
        />
        {keyword && (
          <button
            type="button"
            aria-label="검색어 지우기"
            onClick={() => {
              setKeyword("")
              inputRef.current?.focus()
            }}
            className="absolute top-1/2 right-2.5 flex size-[18px] -translate-y-1/2 items-center justify-center rounded-full bg-sz-n-300 text-white hover:bg-sz-n-400"
          >
            <X className="size-2.5" strokeWidth={3} aria-hidden />
          </button>
        )}
      </div>

      {selectedCard && <div className="mt-2">{selectedCard}</div>}

      {!showList && !selected && (
        <div className="mt-[5px] text-[11px] text-sz-n-500">
          받는 사람을 골라 주세요
          {mode === "request" && " · 쇼룸명이나 @아이디로 찾아요"}
        </div>
      )}

      {showList && !isSearchable && (
        <div className="mt-[5px] text-[11px] text-sz-n-500">
          2글자부터 찾아요
        </div>
      )}

      {/* 찾기 시작한 첫 1초는 보일 것이 없어 빈 테두리를 그리지 않는다 */}
      {showList && isSearchable && (hasRows || !isFetching || isSlow) && (
        <div
          className={cn(
            "mt-1 overflow-y-auto rounded-[8px] border border-sz-n-200 bg-white shadow-[0_8px_24px_rgba(26,27,31,0.12)]",
            // 보내기 창(P3h)은 목록이 아래 칸 위로 겹친다
            mode === "proposal"
              ? "absolute inset-x-0 top-full z-10 max-h-[min(446px,50vh)]"
              : "max-h-[280px]"
          )}
        >
          {isFetching && isSlow && !hasRows && (
            <div className="px-3 py-3 text-[12px] text-sz-n-500">찾는 중</div>
          )}
          {!isFetching && !hasRows && (
            <div className="px-3 py-3 text-[12px] leading-[1.6] text-sz-n-600">
              「{trimmed}」에 맞는 쇼룸이 없어요
              <br />
              <span className="text-[11px] text-sz-n-500">
                쇼룸명이나 @아이디를 다시 확인해 주세요
              </span>
            </div>
          )}

          {pickable.map((row, index) => {
            const { candidate, state } = row
            return (
              <Fragment key={candidate.creatorId}>
                {mode === "proposal" && index === firstLinkedIndex && (
                  <GroupTitle hasLine={index > 0}>
                    이미 연결된 쇼룸 · 고르면 스레드로 보내요
                  </GroupTitle>
                )}
                <button
                  type="button"
                  onMouseEnter={() => setActiveIndex(index)}
                  onClick={() => pick(candidate)}
                  className={cn(
                    "group flex w-full items-center gap-2.5 px-3 py-2 text-left",
                    mode === "request" &&
                      "border-b border-sz-n-100 last:border-b-0",
                    index === activeIndex && "bg-sz-n-50"
                  )}
                >
                  <CandidateLine
                    candidate={candidate}
                    keyword={trimmed}
                    tag={
                      candidate.connectionStatus === "CONNECTED" ? (
                        <StateTag tone="green">연결됨</StateTag>
                      ) : null
                    }
                  />
                  <span className="shrink-0 text-[11px] text-sz-n-500">
                    {state.kind === "pick" && state.note}
                  </span>
                  <span
                    className={cn(
                      "shrink-0 text-[11px] font-semibold text-sz-accent-600",
                      index === activeIndex ? "visible" : "invisible"
                    )}
                  >
                    고르기
                  </span>
                </button>
              </Fragment>
            )
          })}

          {others.length > 0 && (
            <>
              {mode === "proposal" ? (
                <GroupTitle hasLine={pickable.length > 0}>
                  지금은 보낼 수 없는 쇼룸
                </GroupTitle>
              ) : (
                pickable.length > 0 && (
                  <div className="border-t border-sz-n-200 bg-sz-n-50 px-3 py-1.5 text-[11px] font-semibold text-sz-n-500">
                    이미 요청했거나 연결된 쇼룸
                  </div>
                )
              )}
              {others.map(({ candidate, state }) => (
                <div
                  key={candidate.creatorId}
                  className={cn(
                    "flex items-center gap-2.5 px-3 py-2",
                    mode === "request" &&
                      "border-b border-sz-n-100 last:border-b-0"
                  )}
                >
                  <CandidateLine
                    candidate={candidate}
                    keyword={trimmed}
                    muted={state.kind === "blocked" || mode === "proposal"}
                    tag={
                      state.kind === "requested" ? (
                        <StateTag tone="gray">요청 중</StateTag>
                      ) : state.kind === "connected" ||
                        (mode === "proposal" &&
                          candidate.connectionStatus === "CONNECTED") ? (
                        <StateTag tone="green">연결됨</StateTag>
                      ) : null
                    }
                  />
                  {state.kind === "requested" && (
                    <>
                      {candidate.requestedAt && (
                        <span className="shrink-0 text-[11px] text-sz-n-500">
                          {shortDate(candidate.requestedAt)}에{" "}
                          {mode === "proposal"
                            ? "연결 요청을 보냈어요"
                            : "보냈어요"}
                        </span>
                      )}
                      {onViewSentRequest && (
                        <Btn
                          variant="secondary"
                          className={SMALL_BTN}
                          onClick={() => onViewSentRequest(candidate.creatorId)}
                        >
                          보낸 요청 보기
                        </Btn>
                      )}
                    </>
                  )}
                  {state.kind === "connected" &&
                    candidate.threadId !== null &&
                    onOpenThread && (
                      <Btn
                        variant="secondary"
                        className={SMALL_BTN}
                        onClick={() => onOpenThread(candidate.threadId!)}
                      >
                        스레드 열기
                      </Btn>
                    )}
                  {state.kind === "blocked" && (
                    <span className="shrink-0 text-[11px] text-sz-n-500">
                      {state.note}
                    </span>
                  )}
                </div>
              ))}
              {mode === "request" &&
                others.some(row => row.state.kind === "requested") && (
                  <div className="border-t border-sz-n-100 px-3 py-1.5 text-[11px] text-sz-n-500">
                    요청 중에는 제안서를 더 붙일 수 없어요 · 보낸 요청에서
                    취소한 뒤 다시 보낼 수 있어요
                  </div>
                )}
            </>
          )}
          {mode === "proposal" && hasRows && (
            <div className="border-t border-sz-n-100 px-3 py-2 text-[11px] text-sz-n-500">
              {(pickable.length + others.length).toLocaleString("ko-KR")}명
            </div>
          )}
        </div>
      )}
    </div>
  )
}

/** P3h 묶음 제목 */
function GroupTitle(props: { children: ReactNode; hasLine: boolean }) {
  return (
    <div
      className={cn(
        "px-3 pt-2.5 pb-1 text-[11px] font-medium text-sz-n-500",
        props.hasLine && "border-t border-sz-n-100"
      )}
    >
      {props.children}
    </div>
  )
}

function CandidateLine(props: {
  candidate: CreatorCandidate
  keyword: string
  tag: ReactNode
  muted?: boolean
}) {
  const { candidate, keyword, tag, muted = false } = props
  return (
    <>
      <CounterpartAvatar
        name={candidate.showroomName}
        imageUrl={candidate.profileImageUrl}
        className={cn("h-8 w-8", muted && "opacity-50")}
      />
      <span className="min-w-0 flex-1">
        <span
          className={cn(
            "block truncate text-[12px] leading-5",
            muted ? "text-sz-n-500" : "text-sz-n-700"
          )}
        >
          <Highlight
            text={candidate.showroomName}
            keyword={keyword}
            muted={muted}
          />
          {tag}
        </span>
        <span className="mt-px block truncate text-[11px] leading-[19px] text-sz-n-500">
          {candidate.showroomHandle && (
            <>
              @{candidate.showroomHandle}
              {candidate.followerCount !== null && " · "}
            </>
          )}
          {formatFollowerCount(candidate.followerCount)}
        </span>
      </span>
    </>
  )
}
