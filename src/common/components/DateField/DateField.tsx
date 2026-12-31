import { cn } from "@/lib/utils"

/**
 * 조회 줄의 날짜 칸 — 평소에는 시안처럼 「2026.08.01」로 보이고,
 * 누르면 브라우저 날짜 칸(달력 · 직접 입력)이 그대로 열린다.
 */
export default function DateField(props: {
  value: string
  onChange: (value: string) => void
  label: string
  title?: string
  min?: string
  max?: string
  invalid?: boolean
  className?: string
}) {
  const { value, onChange, label, title, min, max, invalid, className } = props
  return (
    <span
      title={title}
      className={cn(
        "relative inline-flex h-8 w-[112px] shrink-0 items-center rounded-[6px] border bg-white text-[13px] tabular-nums text-sz-n-900 focus-within:w-[136px] focus-within:border-sz-accent-500 focus-within:ring-[3px] focus-within:ring-sz-accent-50",
        invalid ? "border-sz-danger-text" : "border-sz-n-300",
        className
      )}
    >
      <span aria-hidden className="px-2.5">
        {value.replaceAll("-", ".")}
      </span>
      <input
        type="date"
        aria-label={label}
        aria-invalid={invalid}
        className="absolute inset-0 size-full cursor-pointer rounded-[5px] bg-white px-2.5 opacity-0 outline-none focus:opacity-100"
        value={value}
        min={min}
        max={max}
        onChange={event => onChange(event.target.value)}
      />
    </span>
  )
}
