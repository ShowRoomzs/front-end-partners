import Btn from "@/features/contracts/components/shared/Btn"
import { SUSPENSION_COPY } from "@/features/suspension/constants/copy"
import { useAccountSuspension } from "@/features/suspension/hooks/useAccountSuspension"
import type { MemberAccountSanction } from "@/features/suspension/types"
import {
  formatBannerPeriod,
  formatSuspendedAt,
  formatTermDate,
} from "@/features/suspension/utils/format"
import {
  SETTLEMENT_ACCOUNT_PATH,
  appealPath,
} from "@/features/suspension/utils/paths"
import { cn } from "@/lib/utils"
import { Fragment, useState, type ReactNode } from "react"
import { Link, useNavigate } from "react-router-dom"

interface SuspensionBannerProps {
  /**
   * 정지 상세를 이미 가진 화면(예: 홈 응답의 `account.sanction`)이 넘긴다.
   * 생략하면 `useAccountSuspension()`으로 직접 읽는다 — 셸 · 각 화면 어디에 둬도 같은 배너가 된다.
   */
  sanction?: MemberAccountSanction | null
  className?: string
}

/**
 * 계정 이용 정지 배너 — 시안 ui-partner-15 rev.7 `.sb`(S1 한 줄 · S1a [자세히] 펼침) · DS v1.4 6.
 *
 * 한 줄 = 정지 사실 · 사유 · 기간 + [자세히] [운영팀에 소명하기] · 아이콘 없음 · 닫기 없음.
 * 자동 해제일 · 이의 신청 기한 · 못 하는 일 · 그대로 되는 일은 [자세히]로 펼친다.
 * 정지가 아니면 아무것도 그리지 않는다.
 */
export default function SuspensionBanner(props: SuspensionBannerProps) {
  const fromQuery = useAccountSuspension()
  const sanction =
    props.sanction !== undefined ? props.sanction : fromQuery.sanction
  if (!sanction) return null
  return <BannerBody sanction={sanction} className={props.className} />
}

function BannerBody(props: {
  sanction: MemberAccountSanction
  className?: string
}) {
  const { sanction, className } = props
  const navigate = useNavigate()
  const [expanded, setExpanded] = useState(false)
  const term = sanction.term ?? null
  const autoRelease = formatTermDate(term?.autoReleaseAt)
  const appealDeadline = formatTermDate(term?.appealDeadlineAt)

  const rows: Array<[string, ReactNode]> = [
    [SUSPENSION_COPY.rowSuspendedAt, formatSuspendedAt(sanction)],
    [
      SUSPENSION_COPY.rowAutoRelease,
      autoRelease
        ? `${autoRelease} · ${SUSPENSION_COPY.autoReleaseSuffix}`
        : SUSPENSION_COPY.autoReleaseNone,
    ],
    [
      SUSPENSION_COPY.rowAppeal,
      `${
        appealDeadline
          ? SUSPENSION_COPY.appealDeadline(appealDeadline)
          : SUSPENSION_COPY.appealDeadlineRule(term?.appealBusinessDays)
      } · ${SUSPENSION_COPY.appealWhere}`,
    ],
  ]
  if (sanction.reasonDetail) {
    rows.push([SUSPENSION_COPY.rowOperatorNote, sanction.reasonDetail])
  }
  rows.push(
    [SUSPENSION_COPY.rowBlocked, SUSPENSION_COPY.blocked],
    [SUSPENSION_COPY.rowAllowed, SUSPENSION_COPY.allowed]
  )
  if (sanction.payoutHeld) {
    rows.push([
      SUSPENSION_COPY.rowPayout,
      <>
        {SUSPENSION_COPY.payoutHeld}
        <Link
          to={SETTLEMENT_ACCOUNT_PATH}
          className="ml-2 whitespace-nowrap text-sz-accent-600"
        >
          {SUSPENSION_COPY.payoutHeldLink}
        </Link>
      </>,
    ])
  }

  return (
    <div
      role="alert"
      className={cn(
        "mb-4 flex min-h-12 shrink-0 flex-wrap items-center gap-x-2.5 gap-y-1 rounded-[8px] bg-sz-danger-bg py-[7px] pr-2 pl-4 text-left text-[12px] leading-[1.5] text-sz-n-700",
        className
      )}
    >
      <b className="whitespace-nowrap text-[13px] font-semibold text-sz-danger-text">
        {SUSPENSION_COPY.bannerTitle}
      </b>
      <span className="whitespace-nowrap">
        {SUSPENSION_COPY.reasonLabel}{" "}
        <b className="font-medium text-sz-n-900">{sanction.reasonLabel}</b> ·{" "}
        {formatBannerPeriod(sanction)}
      </span>
      <span className="ml-auto flex flex-none items-center gap-2.5">
        <button
          type="button"
          aria-expanded={expanded}
          onClick={() => setExpanded(prev => !prev)}
          className="cursor-pointer whitespace-nowrap px-1 text-[12px] text-sz-n-700 underline underline-offset-2"
        >
          {expanded ? SUSPENSION_COPY.collapse : SUSPENSION_COPY.expand}
        </button>
        <Btn variant="secondary" onClick={() => navigate(appealPath(sanction))}>
          {SUSPENSION_COPY.appealButton}
        </Btn>
      </span>

      {expanded && (
        <div className="mt-[7px] mr-2 grid basis-full grid-cols-[96px_1fr] gap-x-3 gap-y-1.5 border-t border-[#F0C9C9] pt-3 pb-[9px]">
          {rows.map(([label, value]) => (
            <Fragment key={label}>
              <span className="text-sz-n-600">{label}</span>
              <div className="text-sz-n-900">{value}</div>
            </Fragment>
          ))}
        </div>
      )}
    </div>
  )
}
