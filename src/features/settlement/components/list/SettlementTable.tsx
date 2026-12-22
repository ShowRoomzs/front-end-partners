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
 * 지급(예정)일 칸 — 서버 `schedule`(브랜드 지급 행 기준) 그대로.
 * 정산 확인 중 「MM.DD까지 확인」 · 지급 예정 「MM.DD 예정」 · 지급 완료 날짜 · 그 외 「—」.
 * 정산이 아직 지급 예정이어도 브랜드 몫이 나갔으면 지급일이 온다.
 * 현금영수증 건(L4): 기한이 지나도록 안 올렸으면 「현금영수증 미제출」(경고색) · 올라와 확인 대기면 「MM.DD까지 확인」 ·
 * 제출 전(기한 안)은 지급일 그대로.
 */
function payoutCell(row: SettlementListItem) {
  if (listView(row) === "FAILED") return "재지급 예정"
  // L4(rev.17) — 현금영수증 요약은 서버 미제공(요청서 S-4 · DEV 목업만). 없으면 지금처럼 지급일
  const receipt = listView(row) === "PAID" ? row.cashReceipt : null
  if (receipt?.submitOverdue) return "현금영수증 미제출"
  if (receipt?.status === "SUBMITTED" && receipt.autoConfirmAt)
    return `${formatMonthDay(receipt.autoConfirmAt)}까지 확인`
  const { kind, date } = row.schedule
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
  const receiptOverdue =
    view === "PAID" && row.cashReceipt?.submitOverdue === true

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
      <td className={cn(CELL_CLASS, "text-center tabular-nums")}>
        {formatWon(row.confirmedSalesAmount)}
      </td>
      <td className={cn(CELL_CLASS, "text-center tabular-nums")}>
        {formatWon(row.feeAmount)}
      </td>
      <td className={cn(CELL_CLASS, "text-center tabular-nums")}>
        {formatWon(row.rewardAmount)}
      </td>
      <td className={cn(CELL_CLASS, "text-center tabular-nums")}>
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
