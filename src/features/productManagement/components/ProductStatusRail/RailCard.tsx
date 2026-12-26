import type { ReactNode } from "react"

/** 시안 04 `.st-card` — 오른쪽 레일 카드 */
export function RailCard(props: {
  title: string
  note?: string
  children: ReactNode
}) {
  const { title, note, children } = props
  return (
    <section className="overflow-hidden rounded-[8px] border border-sz-n-200 bg-white">
      <h2 className="border-b border-sz-n-200 bg-sz-n-50 px-4 py-3.5 text-[13px] font-semibold text-sz-n-900">
        {title}
        {note && (
          <span className="ml-1 text-[11px] font-normal text-sz-n-500">
            {note}
          </span>
        )}
      </h2>
      {children}
    </section>
  )
}
