import { Checkbox } from "@/components/ui/checkbox"

export type Term = {
  key: string
  label: string
  /** "보기" 클릭 시 약관 원문 노출 */
  onView?: () => void
}

type TermsAgreementProps = {
  terms: Term[]
  checked: Record<string, boolean>
  onChange: (next: Record<string, boolean>) => void
}

// 전체 동의 + 개별 필수 약관. 미동의 시 에러 문구를 노출하지 않는다(스펙 확정: 버튼 비활성만).
export function TermsAgreement({
  terms,
  checked,
  onChange,
}: TermsAgreementProps) {
  const allChecked = terms.length > 0 && terms.every(t => checked[t.key])

  const toggleAll = () => {
    const next: Record<string, boolean> = {}
    terms.forEach(t => {
      next[t.key] = !allChecked
    })
    onChange(next)
  }
  const toggleOne = (key: string) =>
    onChange({ ...checked, [key]: !checked[key] })

  const boxClass = "size-[18px] rounded-[5px]"

  return (
    <div className="mt-1 text-[14px]">
      <div className="mb-1.5 flex min-h-12 items-center gap-2.5 rounded-[8px] bg-sz-n-50 px-3.5">
        <Checkbox
          aria-label="전체 동의"
          className={boxClass}
          checked={allChecked}
          onCheckedChange={toggleAll}
        />
        <span
          className="cursor-pointer font-semibold text-sz-n-900"
          onClick={toggleAll}
        >
          전체 동의
        </span>
      </div>
      {terms.map(t => (
        <div key={t.key} className="flex min-h-10 items-center gap-2.5 px-3.5">
          <Checkbox
            aria-label={t.label}
            className={boxClass}
            checked={!!checked[t.key]}
            onCheckedChange={() => toggleOne(t.key)}
          />
          <span
            className="cursor-pointer text-sz-n-900"
            onClick={() => toggleOne(t.key)}
          >
            {t.label}
            <span className="ml-1 text-[12px] text-sz-accent-500">(필수)</span>
          </span>
          {t.onView && (
            <button
              type="button"
              onClick={t.onView}
              aria-label={`${t.label} 보기`}
              className="ml-auto shrink-0 text-[12px] text-sz-n-500 underline underline-offset-[3px] hover:text-sz-n-700"
            >
              보기
            </button>
          )}
        </div>
      ))}
    </div>
  )
}
