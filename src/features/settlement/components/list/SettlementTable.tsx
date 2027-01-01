import StatusBadge from "@/common/components/StatusBadge/StatusBadge"
import type { SettlementListItem } from "@/features/settlement/types"
import {
  formatMonthDay,
  formatPeriod,
  formatWon,
} from "@/features/settlement/utils/format"
import {
  listView,
  viewLabel,
  viewVariant,
} from "@/features/settlement/utils/status"
import { cn } from "@/lib/utils"

const HEAD_CLASS =
  "whitespace-nowrap border-b border-sz-n-200 bg-sz-n-100 px-4 py-[11px] text-[11px] font-semibold tracking-[.2px] text-sz-n-600"
const CELL_CLASS = "px-4 py-[13px] text-[12px] align-middle"

/**
 * 시안 L1 표(rev.12) — 열은 **확정 거래액 → 수수료 → 리워드 → 내 수취액** 계산 순서 그대로.
 * 「정산 대상 기간」 열은 없고(공구명에 올리면 보인다) 셀은 한 줄이다. 조회 전용이라 체크박스·관리 열이 없다.
 * 「내 수취액」은 서버 `brandPayoutAmount`(차감 반영 후 = 이번 지급액)다.
 * 상태 칩은 브랜드 몫 기준(utils/status.ts) — 지급 실패만 위험색 · 지급일 칸 「재지급 예정」(L3).
 */
export default function SettlementTable(props: {
  rows: Array<SettlementListItem>
  onRowClick: (row: SettlementListItem) => void
}) {
  const { rows, onRowClick } = props

  return (
    <table className="w-full table-fixed border-collapse">
      <thead>
        <tr>
          <td className={HEAD_CLASS}>공구명</td>
          <td className={cn(HEAD_CLASS, "w-[104px]")}>인플루언서</td>
          <td className={cn(HEAD_CLASS, "w-[116px] text-center")}>
            확정 거래액
          </td>
          <td className={cn(HEAD_CLASS, "w-[104px] text-center")}>수수료</td>
          <td className={cn(HEAD_CLASS, "w-[104px] text-center")}>리워드</td>
          <td className={cn(HEAD_CLASS, "w-[116px] text-center")}>내 수취액</td>
          <td className={cn(HEAD_CLASS, "w-[124px] text-center")}>상태</td>
          <td className={cn(HEAD_CLASS, "w-[132px] text-center")}>
            지급(예정)일
          </td>
        </tr>
      </thead>
      <tbody>
        {rows.map(row => (
          <Row key={row.settlementId} row={row} onClick={onRowClick} />
        ))}
      </tbody>
    </table>
  )
}

/**
 * 현금영수증 요약을 칸에 쓰는가 — 브랜드 몫이 이미 지급된 행만(65 설계 3-3: 브랜드 몫이 지급 예정 · 재지급 예정이면
 * `schedule` 표시가 먼저다. 두 몫의 지급은 따로 끝날 수 있다).
 */
function receiptOf(row: SettlementListItem) {
  return row.schedule.kind === "PAID" ? row.cashReceipt : null
}

/**
 * 지급(예정)일 칸 — 서버 `schedule`(브랜드 지급 행 기준).
 * 정산 확인 중 「MM.DD까지 확인」 · 지급 예정 「MM.DD 예정」 · 지급 완료 날짜 · 브랜드 몫 지급 실패 「재지급 예정」(L3) · 그 외 「—」.
 *
 * 현금영수증 건(L4 · 65 설계 3-3 「지급(예정)일 칸」 파트너센터 열 그대로):
 * | status        | submitOverdue | 칸                              |
 * | PENDING_INPUT | false         | 지급일                          |
 * | PENDING_INPUT | true          | 현금영수증 미제출(경고색)       |
 * | SUBMITTED     | false         | MM.DD까지 확인(`autoConfirmAt`) |
 * | REJECTED      | false         | 지급일(Q3)                      |
 * | VERIFIED      | false         | 지급일                          |
 */
function payoutCell(row: SettlementListItem) {
  const receipt = receiptOf(row)
  if (receipt?.status === "PENDING_INPUT" && receipt.submitOverdue)
    return "현금영수증 미제출"
  if (receipt?.status === "SUBMITTED" && receipt.autoConfirmAt)
    return `${formatMonthDay(receipt.autoConfirmAt)}까지 확인`
  const { kind, date } = row.schedule
  if (kind === "RETRY") return "재지급 예정"
  if (!date) return null
  switch (kind) {
    case "REVIEW_DUE":
      return `${formatMonthDay(date)}까지 확인`
    case "PAYOUT_DUE":
      return `${formatMonthDay(date)} 예정`
    case "PAID":
      return formatMonthDay(date)
    default:
      return null
  }
}

function Row(props: {
  row: SettlementListItem
  onClick: (row: SettlementListItem) => void
}) {
  const { row, onClick } = props
  const payout = payoutCell(row)
  const view = listView(row)
  const receipt = receiptOf(row)
  const receiptOverdue =
    receipt?.status === "PENDING_INPUT" && receipt.submitOverdue

  return (
    <tr
      onClick={() => onClick(row)}
      // 행 전체가 상세로 가는 링크라 키보드로도 열 수 있게 한다(Enter · Space)
      tabIndex={0}
      onKeyDown={event => {
        if (event.key === "Enter" || event.key === " ") {
          event.preventDefault()
          onClick(row)
        }
      }}
      className="group cursor-pointer border-t border-sz-n-100 outline-none first:border-t-0 hover:bg-sz-accent-50 focus-visible:bg-sz-accent-50"
    >
      <td className={CELL_CLASS}>
        <span
          title={`정산 대상 기간 ${formatPeriod(row.periodStartAt, row.periodEndAt)}`}
          className="block truncate font-medium text-sz-n-900 group-hover:text-sz-accent-600"
        >
          {row.groupBuyTitle}
        </span>
      </td>
      <td className={cn(CELL_CLASS, "truncate")}>
        {row.influencer.showroomName}
      </td>
      <td
        className={cn(CELL_CLASS, "whitespace-nowrap text-center tabular-nums")}
      >
        {formatWon(row.confirmedSalesAmount)}
      </td>
      <td
        className={cn(CELL_CLASS, "whitespace-nowrap text-center tabular-nums")}
      >
        {formatWon(row.feeAmount)}
      </td>
      <td
        className={cn(CELL_CLASS, "whitespace-nowrap text-center tabular-nums")}
      >
        {formatWon(row.rewardAmount)}
      </td>
      <td
        className={cn(CELL_CLASS, "whitespace-nowrap text-center tabular-nums")}
      >
        <b>{formatWon(row.brandPayoutAmount)}</b>
      </td>
      <td className={cn(CELL_CLASS, "text-center")}>
        <StatusBadge variant={viewVariant(view)}>{viewLabel(view)}</StatusBadge>
      </td>
      <td
        title={
          receiptOverdue && row.cashReceipt?.submitDueDate
            ? `지급 ${formatMonthDay(row.schedule.date)} · 현금영수증 제출 기한 ${formatMonthDay(row.cashReceipt.submitDueDate)} 지남`
            : undefined
        }
        className={cn(
          CELL_CLASS,
          "text-center whitespace-nowrap tabular-nums",
          receiptOverdue
            ? "text-sz-warning-text"
            : payout === null
              ? "text-sz-n-400"
              : "text-sz-n-500"
        )}
      >
        {payout ?? "—"}
      </td>
    </tr>
  )
}
