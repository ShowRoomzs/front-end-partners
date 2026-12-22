import type { PendingCell } from "@/features/home/utils/pendingCells"
import { formatNumber } from "@/features/home/utils/format"
import { Link } from "react-router-dom"

/**
 * 처리 대기 — 시안 `.ha-sl` + `.ha-bar.a`. 칸 전체가 그 메뉴로 가는 입구다.
 * 내역(준비 시작 · 송장 등록 등)과 칩은 두지 않는다 — 각 메뉴의 처리 대기 바가 보여 준다.
 * 전부 0건이면 5칸 대신 한 줄 안내(H2).
 */
export default function PendingTasksSection(props: {
  cells: Array<PendingCell>
}) {
  const { cells } = props
  const total = cells.reduce((sum, cell) => sum + cell.count, 0)

  return (
    <section className="mb-4">
      <div className="mb-2 text-[12px] font-semibold text-sz-n-700">
        처리 대기{" "}
        <b className="ml-0.5 text-sz-accent-600">{formatNumber(total)}건</b>
      </div>
      {total === 0 ? (
        <div className="rounded-[8px] border border-sz-n-200 bg-white p-[22px] text-center">
          <div className="text-[13px] font-semibold text-sz-n-900">
            오늘 처리할 일이 없어요
          </div>
          <div className="mt-1 text-[12px] text-sz-n-500">
            새 주문 · 반품 · 문의가 들어오면 여기에 보여요
          </div>
        </div>
      ) : (
        <div className="grid grid-cols-5 overflow-hidden rounded-[8px] border border-sz-n-200 bg-white">
          {cells.map(cell => (
            <Link
              key={cell.menu}
              to={cell.to}
              title={`${cell.menu}의 처리 대기로 이동`}
              className="group border-l border-sz-n-100 px-4 pt-3 pb-3.5 first:border-l-0 hover:bg-sz-n-50"
            >
              <span className="text-[12px] font-medium text-sz-n-600 group-hover:text-sz-accent-600">
                {cell.menu} ›
              </span>
              <div className="mt-0.5 flex items-baseline gap-2 text-[24px] font-bold text-sz-n-900 tabular-nums">
                {formatNumber(cell.count)}
                <i className="-ml-[5px] text-[12px] font-medium text-sz-n-600 not-italic">
                  건
                </i>
                {cell.late > 0 && (
                  <em className="text-[11px] font-semibold text-sz-danger-text not-italic">
                    기한 경과 {formatNumber(cell.late)}건
                  </em>
                )}
              </div>
            </Link>
          ))}
        </div>
      )}
    </section>
  )
}
