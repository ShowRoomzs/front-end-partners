import TemplateLoader from "@/features/productInquiry/components/TemplateLoader/TemplateLoader"
import { ANSWER_MAX_LENGTH } from "@/features/productInquiry/constants/params"
import { appendTemplate } from "@/features/productInquiry/utils/appendTemplate"
import type { ProductInquiryTypeCode } from "@/features/productInquiry/types"
import { cn } from "@/lib/utils"

/**
 * 답변 입력(시안 B1 ~ B3 `.arow` · `.ata` · `.acnt`) — 등록 · 수정 공용.
 *
 * 버튼은 여기 없다 — [답변 등록] · [저장]은 오른쪽 패널에만 있다(U-3 「행동 버튼은 패널에만」).
 * **에러 문구가 없다.** 상한은 `maxlength`로 입력 자체를 막고(카운터만 상한 색), 미입력은
 * 패널 버튼 비활성으로만 알린다.
 */
export default function AnswerEditor(props: {
  value: string
  onChange: (value: string) => void
  inquiryType: ProductInquiryTypeCode
}) {
  const { value, onChange, inquiryType } = props
  const isAtMax = value.length >= ANSWER_MAX_LENGTH

  return (
    <div className="flex flex-col">
      <div className="mb-2 flex items-center justify-between">
        <TemplateLoader
          inquiryType={inquiryType}
          onPick={content => onChange(appendTemplate(value, content))}
        />
      </div>
      <textarea
        aria-label="답변"
        value={value}
        onChange={event => onChange(event.target.value)}
        maxLength={ANSWER_MAX_LENGTH}
        placeholder="답변을 입력해 주세요"
        className="min-h-[132px] w-full resize-y rounded-[6px] border border-sz-n-300 bg-white px-[11px] py-[9px] text-[13px] leading-[1.6] text-sz-n-900 outline-none placeholder:text-sz-n-400 focus:border-sz-accent-500 focus:ring-[3px] focus:ring-sz-accent-50"
      />
      <span
        className={cn(
          "mt-1 self-end text-[11px] tabular-nums",
          isAtMax ? "font-semibold text-sz-warning-text" : "text-sz-n-500"
        )}
      >
        {value.length.toLocaleString("ko-KR")} /{" "}
        {ANSWER_MAX_LENGTH.toLocaleString("ko-KR")}
      </span>
    </div>
  )
}
