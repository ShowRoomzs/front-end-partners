import { cn } from "@/lib/utils"

type StepperProps = {
  steps: string[]
  /** 현재 진행 중 단계(0-based). 이보다 앞 단계는 done — 모두 끝났으면 `steps.length` */
  current: number
}

// 단계 막대(시안 02 `.steps` · AK-63) — 지난 단계와 지금 단계는 인디고, 지금 단계 이름만 굵게.
export function Stepper({ steps, current }: StepperProps) {
  return (
    <ol className="m-0 mb-8 grid list-none auto-cols-fr grid-flow-col gap-1.5 p-0 text-[12px]">
      {steps.map((label, i) => (
        <li
          key={label}
          aria-current={i === current ? "step" : undefined}
          className={cn(
            i === current
              ? "font-semibold text-sz-accent-500"
              : i < current
                ? "text-sz-n-600"
                : "text-sz-n-500"
          )}
        >
          <span
            className={cn(
              "mb-2 block h-1 rounded-[2px]",
              i <= current ? "bg-sz-accent-500" : "bg-sz-n-200"
            )}
          />
          {label}
        </li>
      ))}
    </ol>
  )
}
