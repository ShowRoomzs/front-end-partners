import BackButton from "@/common/components/BackButton/BackButton"
import { cn } from "@/lib/utils"
import type { ReactNode } from "react"

/*
  K3 상세 레이아웃 — DS v1.4 「3. 상세 화면 — 왼쪽 카드 + 오른쪽 고정 패널」 · 파트너센터판.
  적용: 15 정산 관리 상세(ui-partner-13 rev.16 `.sx`) · 16 성과 관리 상세(ui-partner-12 rev.15).

  쇼룸 스튜디오 `common/components/DetailLayout`과 같은 틀이지만, 파트너 시안은 패널 금액 칸(`.amt`)이
  인디고 상자가 아니라 구분선 + 24/700 숫자이고 단계 점에 위험색(`.x` 지급 실패)이 있다 — 값은 시안 `.sx .*`.
  파트너센터 공용(src/common)에 K3 부품이 아직 없어 성과 폴더에 두고 정산도 여기서 가져다 쓴다(공용으로 올릴 후보).

  - 오른쪽 패널(320): 상태 문장(D-N 배지) → 핵심 금액 → 진행 단계 → 버튼 → 안내 · 그 아래 증빙 · 이력 카드
  - **행동 버튼은 패널에만** — 같은 행동을 왼쪽 카드에 두지 않는다
  - 왼쪽 카드: 제목 14/600 + 오른쪽 메타 · 결론 문장 15/600(핵심 값만 인디고) · 표 · 카드 아래 회색 한 줄
*/

/** 왼쪽 카드 열 + 오른쪽 고정 패널(320) · 간격 16(시안 `.ck-3`) */
export function DetailLayout(props: { children: ReactNode; panel: ReactNode }) {
  return (
    <div className="grid grid-cols-[minmax(0,1fr)_320px] items-start gap-4">
      <div className="flex min-w-0 flex-col gap-3">{props.children}</div>
      {/* 시안 `.ck-side` — 본문이 스크롤돼도 패널은 위에 붙어 있다 */}
      <aside className="sticky top-4 flex min-w-0 flex-col gap-3">
        {props.panel}
      </aside>
    </div>
  )
}

/** 상세 머리(시안 `.page-h`) — 왼쪽 뒤로가기(AK-55) · 제목 20/700 + 상태 배지 하나 · 아래 12 회색 · 오른쪽 이전/다음 */
export function DetailHeader(props: {
  /** 제목 왼쪽 뒤로가기 — 오른쪽 [목록]을 대신한다 */
  back?: { label: string; onClick: () => void }
  title: ReactNode
  badge?: ReactNode
  description?: ReactNode
  right?: ReactNode
  /** report — 제목 700 · 아래 줄 옅은 회색(성과 12 · 정산 13). 계약 · 공구는 600 · 진한 회색 */
  variant?: "default" | "report"
}) {
  const isReport = props.variant === "report"
  return (
    <div
      className={cn(
        "mb-4 flex justify-between",
        props.back ? "items-center" : "items-start"
      )}
    >
      {props.back && <BackButton {...props.back} />}
      <div className="min-w-0 flex-1">
        <div
          className={cn(
            "flex flex-wrap items-center gap-1.5 text-[20px] leading-[1.4] text-sz-n-900",
            isReport ? "font-bold" : "font-semibold"
          )}
        >
          {props.title}
          {props.badge !== undefined && (
            <span className="ml-1.5 inline-flex leading-[1.6]">
              {props.badge}
            </span>
          )}
        </div>
        {props.description !== undefined && (
          <div
            className={cn(
              "mt-1 text-[12px]",
              isReport ? "text-sz-n-500" : "text-sz-n-600"
            )}
          >
            {props.description}
          </div>
        )}
      </div>
      {props.right !== undefined && (
        <div className="ml-4 flex shrink-0 items-center gap-1.5">
          {props.right}
        </div>
      )}
    </div>
  )
}

/** 상세 오른쪽 위 테두리 버튼 [목록](Y-19 · 시안 `.btn-secondary`) */
export function ListButton(props: { onClick: () => void }) {
  return (
    <button
      type="button"
      onClick={props.onClick}
      className="inline-flex h-8 items-center whitespace-nowrap rounded-[6px] border border-sz-n-300 bg-white px-3 text-[12px] font-medium text-sz-n-900 hover:border-sz-n-400 hover:bg-sz-n-100"
    >
      목록
    </button>
  )
}

/* ─────────────── 왼쪽 카드 ─────────────── */

/** 결론 문장 안 핵심 값 — 인디고. 한 문장에 핵심 값만 */
export function Em({ children }: { children: ReactNode }) {
  return <b className="font-semibold text-sz-accent-600">{children}</b>
}

/**
 * 왼쪽 카드(시안 `.v3c` · `.v3h` · `.v3b`) — 제목 14/600 · 오른쪽 메타 12 회색 ·
 * 결론 문장 15/600(`.lead`) · 본문 · 카드 아래 회색 한 줄(`.foot`).
 */
export function K3Card(props: {
  title: ReactNode
  /** 제목 줄 오른쪽 — 짧은 상태 글자나 기준 */
  aside?: ReactNode
  /** 결론 문장(15/600) — 핵심 값만 `<Em>`으로 */
  lead?: ReactNode
  children?: ReactNode
  /** 카드 아래 회색 한 줄 — 긴 문단 금지 */
  foot?: ReactNode
  /** 카드 머리 오른쪽에 메타 대신 넣을 요소(‹ 날짜 › 같은 조작) */
  headRight?: ReactNode
  /** 본문 여백 — `flush`는 자체 여백이 있는 행 묶음(`K3Group`)용 · 제목 아래에 구분선이 온다 */
  body?: "padded" | "flush"
  className?: string
}) {
  const {
    title,
    aside,
    lead,
    children,
    foot,
    headRight,
    body = "padded",
    className,
  } = props
  return (
    <section
      className={cn("rounded-[8px] border border-sz-n-200 bg-white", className)}
    >
      <div className="flex items-center justify-between gap-3 px-5 pt-3.5">
        <h3 className="m-0 text-[14px] font-semibold text-sz-n-900">{title}</h3>
        {headRight ??
          (aside !== undefined && (
            <span className="shrink-0 text-[12px] text-sz-n-500">{aside}</span>
          ))}
      </div>
      <div
        data-k3={body === "flush" ? "rows" : undefined}
        className={body === "flush" ? "px-0.5 pt-1" : "px-5 pb-4 pt-3"}
      >
        {lead !== undefined && (
          <p className="m-0 mb-3 text-[15px] font-semibold leading-[1.45] text-sz-n-900">
            {lead}
          </p>
        )}
        {children}
        {foot !== undefined && (
          <div className="pt-2.5 text-[12px] leading-[1.5] text-sz-n-500 [&_button]:text-sz-accent-600 [&_button:hover]:underline">
            {foot}
          </div>
        )}
      </div>
    </section>
  )
}

/** 라벨 · 값 격자(시안 `.inf` — 라벨 110 · 13) */
export function InfoGrid(props: {
  rows: Array<{ label: ReactNode; value: ReactNode } | null | false>
}) {
  return (
    <div className="grid grid-cols-[110px_minmax(0,1fr)] gap-x-3 gap-y-2 text-[13px]">
      {props.rows.map((row, index) =>
        row ? (
          <InfoRowPair key={index} label={row.label} value={row.value} />
        ) : null
      )}
    </div>
  )
}

function InfoRowPair(props: { label: ReactNode; value: ReactNode }) {
  return (
    <>
      <span className="text-sz-n-600">{props.label}</span>
      <b className="font-medium tabular-nums text-sz-n-900">{props.value}</b>
    </>
  )
}

/** 카드 안 표(시안 `.tb`) — 머리 12 회색 · 행 12 */
export const K3_TABLE = "w-full border-collapse text-[12px]"
export const K3_TH =
  "border-b border-sz-n-200 py-2 text-left text-[12px] font-medium text-sz-n-500"
export const K3_TD = "border-b border-sz-n-100 py-2.5 text-sz-n-700"
/** 마지막 행 밑줄 없음 */
export const K3_TBODY = "[&>tr:last-child>td]:border-b-0"
/** 보조 한 줄(시안 `.tb td .ex`) */
export function CellSub({ children }: { children: ReactNode }) {
  return (
    <span className="mt-0.5 block text-[12px] text-sz-n-500">{children}</span>
  )
}

/** 라벨 · 값 묶음(`K3Group`)과 `K3Foot`을 담는 카드(시안 `.ck-card`) — 안쪽 여백 없음 */
export function K3Plain({ children }: { children: ReactNode }) {
  return (
    <section className="rounded-[8px] border border-sz-n-200 bg-white">
      {children}
    </section>
  )
}

/** 카드 맨 아래 구분선 + 회색 안내(시안 `.ck-tfoot`) */
export function K3Foot({ children }: { children: ReactNode }) {
  return (
    <div className="border-t border-sz-n-100 px-[18px] pb-3.5 pt-2.5 text-[11px] leading-[1.6] text-sz-n-500">
      {children}
    </div>
  )
}

/** 라벨 · 값 행 묶음(시안 `.ck-g` · `.ck-gt` · `.ck-gs`) — 제목 11/600 회색 · 옆에 보조 글자 */
export function K3Group(props: {
  title?: ReactNode
  note?: ReactNode
  children: ReactNode
}) {
  const { title, note, children } = props
  return (
    <div className="border-t border-sz-n-100 py-2 first:border-t-0">
      {title !== undefined && (
        <div className="px-[18px] pb-0.5 pt-2.5 text-[11px] font-semibold tracking-[.2px] text-sz-n-500">
          {title}
          {note !== undefined && (
            <span className="ml-1.5 font-normal">{note}</span>
          )}
        </div>
      )}
      {children}
    </div>
  )
}

/** 라벨 · 값 한 행(시안 `.ck-r`) — 라벨 140 · 값 12/500 · 아래 회색 한 줄 · 오른쪽 ⓘ */
export function K3Row(props: {
  label: ReactNode
  children: ReactNode
  /** 값 아래 회색 한 줄 */
  sub?: ReactNode
  /** ⓘ에 올리면 보이는 설명 — `\n`으로 줄을 나눈다 */
  tip?: string
  /** 오른쪽 동그란 「↗」 — 그 내용이 있는 곳으로 간다 */
  link?: { label: string; onClick: () => void }
}) {
  const { label, children, sub, tip, link } = props
  return (
    <div className="grid grid-cols-[140px_minmax(0,1fr)_20px] items-start gap-3 px-[18px] py-[9px] text-[12px] in-data-[k3=rows]:text-[13px]">
      <span className="break-keep text-sz-n-500 in-data-[k3=rows]:text-sz-n-600">
        {label}
      </span>
      <span className="font-medium tabular-nums text-sz-n-900">
        {children}
        {sub !== undefined && (
          <span className="mt-[3px] block text-[11px] font-normal leading-[1.5] text-sz-n-500">
            {sub}
          </span>
        )}
      </span>
      {tip ? (
        <InfoTip text={tip} />
      ) : link ? (
        <button
          type="button"
          aria-label={link.label}
          title={link.label}
          onClick={link.onClick}
          className="mt-0.5 flex size-4 cursor-pointer items-center justify-center rounded-full border border-sz-n-300 text-[10px] font-semibold text-sz-n-500 hover:border-sz-n-500"
        >
          ↗
        </button>
      ) : (
        <span />
      )}
    </div>
  )
}

/** ⓘ 말풍선(시안 `.ck-r .i`) — 키보드 포커스로도 열린다 */
export function InfoTip(props: { text: string }) {
  return (
    <span
      tabIndex={0}
      role="img"
      aria-label={props.text}
      className="group/tip relative mt-0.5 flex size-4 shrink-0 cursor-help items-center justify-center rounded-full border border-sz-n-300 text-[10px] font-semibold text-sz-n-500 outline-none focus:border-sz-n-500"
    >
      i
      <span className="pointer-events-none absolute right-0 top-[22px] z-10 hidden w-60 whitespace-pre-line rounded-[6px] bg-sz-n-900 px-2.5 py-2 text-left text-[11px] font-normal leading-[1.5] text-white group-hover/tip:block group-focus/tip:block">
        {props.text}
      </span>
    </span>
  )
}

/* ─────────────── 오른쪽 패널 ─────────────── */

/** 패널 카드(시안 `.ck-card.pad`) — 흰 바탕 · 16/18 여백 */
export function PanelCard(props: { children: ReactNode; className?: string }) {
  return (
    <section
      className={cn(
        "rounded-[8px] border border-sz-n-200 bg-white px-[18px] py-4",
        props.className
      )}
    >
      {props.children}
    </section>
  )
}

/** 기한 배지(시안 `.ck-dd`) — 기본 경고색 · `info`는 파랑 · `success`는 초록(끝남) · `muted`는 회색(상대 사정으로 멈춤) */
export function DueBadge(props: {
  children: ReactNode
  tone?: "warning" | "info" | "danger" | "success" | "muted"
}) {
  const { children, tone = "warning" } = props
  return (
    <span
      className={cn(
        "inline-flex h-7 min-w-11 shrink-0 items-center justify-center rounded-[6px] px-2 text-[12px] font-bold tabular-nums",
        tone === "warning" && "bg-sz-warning-bg text-sz-warning-text",
        tone === "info" && "bg-sz-info-bg text-sz-info-text",
        tone === "danger" && "bg-sz-danger-bg text-sz-danger-text",
        tone === "success" && "bg-sz-success-bg text-sz-success-text",
        tone === "muted" && "bg-sz-n-100 text-sz-n-600"
      )}
    >
      {children}
    </span>
  )
}

/** 상태 문장(시안 `.ck-st`) — (D-N 배지) · 문장 16/600 · 보조 12 회색 */
export function PanelStatus(props: {
  title: ReactNode
  sub?: ReactNode
  due?: ReactNode
}) {
  return (
    <div className="flex flex-col items-start gap-1">
      {props.due}
      <b className="mt-1 text-[16px] font-semibold leading-[1.45] text-sz-n-900">
        {props.title}
      </b>
      {props.sub !== undefined && (
        <span className="text-[12px] leading-[1.6] text-sz-n-600">
          {props.sub}
        </span>
      )}
    </div>
  )
}

/** 핵심 금액(시안 `.amt`) — 구분선 · 라벨 12 · 금액 24/700 · 아래 작은 행들 */
export function PanelAmount(props: {
  label: ReactNode
  amount: ReactNode
  /** 라벨 11 · 금액 22 — 이슈 패널(시안 14 `.rp2`) */
  compact?: boolean
  /** `divided` — 위 줄과 회색 선으로 가른다(정산의 「원천세로 낼 돈」) */
  rows?: Array<
    { label: ReactNode; value: ReactNode; divided?: boolean } | null | false
  >
}) {
  return (
    <div className="mt-3.5 border-t border-sz-n-100 pt-3">
      <div
        className={
          props.compact
            ? "text-[11px] text-sz-n-500"
            : "text-[12px] text-sz-n-600"
        }
      >
        {props.label}
      </div>
      <div
        className={cn(
          "mt-0.5 font-bold tabular-nums text-sz-n-900",
          props.compact
            ? "mb-1.5 text-[22px] leading-[1.6]"
            : "mb-1 text-[24px] leading-[1.3]"
        )}
      >
        {props.amount}
      </div>
      {props.rows?.map((row, index) =>
        row ? (
          <div
            key={index}
            className={cn(
              "flex justify-between gap-3 py-1 text-[12px]",
              row.divided && "mt-2.5 border-t border-sz-n-200 pt-2.5"
            )}
          >
            <span className="text-sz-n-600">{row.label}</span>
            <b className="text-right font-medium tabular-nums text-sz-n-900">
              {row.value}
            </b>
          </div>
        ) : null
      )}
    </div>
  )
}

/** 완료 초록 · 현재 인디고 · 미진행 빈 원 · 실패 위험색(13) · 종결로 멈춤 회색(08 · 09) · 건너뜀 취소선(09) — 시안 `.ck-steps li` */
export type PanelStepState =
  | "done"
  | "current"
  | "todo"
  | "failed"
  | "stopped"
  | "skipped"
  | "warning"

export function PanelSteps(props: {
  steps: Array<{ label: ReactNode; meta?: ReactNode; state: PanelStepState }>
}) {
  return (
    <ol className="m-0 mt-3.5 flex list-none flex-col gap-0.5 p-0">
      {props.steps.map((step, index) => (
        <li
          key={index}
          aria-current={step.state === "current" ? "step" : undefined}
          className={cn(
            "relative flex justify-between gap-2 py-1 pl-5 text-[12px] text-sz-n-500",
            "before:absolute before:left-0.5 before:top-2.5 before:size-3 before:rounded-full before:border-[1.5px] before:border-sz-n-300 before:bg-white",
            step.state === "done" &&
              "text-sz-n-700 before:border-sz-success-text before:bg-sz-success-text",
            step.state === "current" &&
              "font-semibold text-sz-accent-600 before:border-sz-accent-500 before:bg-sz-accent-500",
            step.state === "failed" &&
              "font-semibold text-sz-danger-text before:border-sz-danger-text before:bg-sz-danger-text",
            step.state === "warning" &&
              "font-semibold text-sz-warning-text before:border-sz-warning-text before:bg-sz-warning-text",
            step.state === "stopped" &&
              "text-sz-n-700 before:border-sz-n-400 before:bg-sz-n-400",
            step.state === "skipped" && "text-sz-n-400 line-through"
          )}
        >
          {step.label}
          {step.meta !== undefined && (
            <span className="text-right text-[11px]">{step.meta}</span>
          )}
        </li>
      ))}
    </ol>
  )
}

/** 행동 버튼 묶음(시안 `.ck-sbtn`) — 세로 · 간격 8 · 버튼은 꽉 채운다 */
export function PanelActions(props: { children: ReactNode }) {
  return (
    <div className="mt-3.5 flex flex-col gap-2 [&>*]:w-full [&>*]:justify-center">
      {props.children}
    </div>
  )
}

/** 버튼 아래 가운데 회색 글자 버튼(시안 `.ck-rej`) — 되돌리기 어려운 보조 행동. 올리면 위험색 밑줄 */
export function PanelQuietAction(props: {
  children: ReactNode
  onClick: () => void
  disabled?: boolean
  title?: string
}) {
  return (
    <button
      type="button"
      onClick={props.onClick}
      disabled={props.disabled}
      title={props.title}
      className="cursor-pointer py-1 text-center text-[12px] leading-[14px] text-sz-n-500 hover:text-sz-danger-text hover:underline disabled:cursor-not-allowed disabled:text-sz-n-400 disabled:no-underline"
    >
      {props.children}
    </button>
  )
}

/** 패널 맨 아래 작은 안내(시안 `.ck-fine`) */
export function PanelFine({ children }: { children: ReactNode }) {
  return (
    <p className="m-0 mt-2.5 text-[11px] leading-[1.6] text-sz-n-500">
      {children}
    </p>
  )
}

/** 패널 카드 안 묶음 제목(시안 `.ck-gt`) — 「증빙」 · 「이력」 */
export function PanelGroupTitle({ children }: { children: ReactNode }) {
  return (
    <div className="pb-2 text-[11px] font-semibold text-sz-n-500">
      {children}
    </div>
  )
}

/** 패널 안 파일 상자(시안 `.ck-file`) — 라벨 · 파일명 · [파일 보기] */
export function PanelFile(props: {
  label: ReactNode
  name: ReactNode
  meta?: ReactNode
  action?: ReactNode
}) {
  return (
    <div className="mt-3 flex flex-col gap-0.5 rounded-[6px] bg-sz-n-50 px-3 py-2.5">
      <span className="text-[11px] text-sz-n-500">{props.label}</span>
      <b className="break-all text-[12px] font-semibold text-sz-n-900">
        {props.name}
      </b>
      {props.meta !== undefined && (
        <span className="text-[11px] text-sz-n-500">{props.meta}</span>
      )}
      {props.action}
    </div>
  )
}

/** 증빙 한 줄(시안 `.ck-doc`) — 이름 12/600 · 상태 11 n-700 · 금액 11 회색 · 오른쪽 [받기] */
export function PanelDoc(props: {
  name: ReactNode
  status: ReactNode
  detail?: ReactNode
  /** 없으면 버튼 칸을 그리지 않는다 */
  action?: ReactNode
  title?: string
}) {
  return (
    <div
      title={props.title}
      className="flex items-center gap-2.5 border-t border-sz-n-100 py-[9px] first:border-t-0 first:pt-0 last:pb-0"
    >
      <div className="flex min-w-0 flex-1 flex-col gap-px">
        <b className="text-[12px] font-semibold text-sz-n-900">{props.name}</b>
        <span className="text-[11px] text-sz-n-700">{props.status}</span>
        {props.detail !== undefined && (
          <span className="text-[11px] text-sz-n-500">{props.detail}</span>
        )}
      </div>
      {props.action}
    </div>
  )
}

/** 증빙 [받기] 버튼(시안 `.dlb`) */
export function DocButton(props: {
  onClick?: () => void
  disabled?: boolean
  loading?: boolean
  children?: ReactNode
  title?: string
}) {
  return (
    <button
      type="button"
      onClick={props.onClick}
      disabled={props.disabled || props.loading}
      title={props.title}
      className="h-7 shrink-0 cursor-pointer rounded-[6px] border border-sz-n-300 bg-white px-2.5 text-[12px] text-sz-n-900 hover:bg-sz-n-100 disabled:cursor-not-allowed disabled:border-sz-n-200 disabled:bg-sz-n-100 disabled:text-sz-n-400"
    >
      {props.loading ? "다운로드 중…" : (props.children ?? "다운로드")}
    </button>
  )
}

/** 이력(시안 `.ck-hist`) — 별도 패널 카드 · 최신이 위. 제목만 낱말 단위로 줄을 바꾸고 날짜 · 처리자는 한 줄 */
export function PanelHistory(props: {
  title?: string
  items: Array<{ label: ReactNode; at: ReactNode }>
}) {
  if (props.items.length === 0) return null
  return (
    <PanelCard>
      <PanelGroupTitle>{props.title ?? "이력"}</PanelGroupTitle>
      <ul className="m-0 mt-2 list-none p-0">
        {props.items.map((item, index) => (
          <li
            key={index}
            className="flex justify-between gap-3 border-b border-sz-n-100 py-1.5 text-[12px] last:border-b-0"
          >
            <b className="min-w-0 font-medium text-sz-n-900 [overflow-wrap:anywhere] [word-break:keep-all]">
              {item.label}
            </b>
            <span className="max-w-[65%] shrink-0 truncate tabular-nums text-sz-n-500">
              {item.at}
            </span>
          </li>
        ))}
      </ul>
    </PanelCard>
  )
}
