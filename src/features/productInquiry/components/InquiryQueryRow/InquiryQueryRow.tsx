import Btn from "@/features/contracts/components/shared/Btn"
import {
  QUERY_INPUT_CLASS,
  QUERY_SELECT_CLASS,
  SELECT_CHEVRON_STYLE,
} from "@/features/productInquiry/constants/params"

/**
 * 조회 한 줄(시안 `.q1` · U-2) — 셀렉트 몇 개 · 검색 칸 · [검색] 보조 · 오른쪽 끝 [초기화].
 * 문의 목록(문의 유형 · 공개여부 · 상품명·질문 검색)과 답변 템플릿 목록(문의 유형 · 제목 검색)이 같이 쓴다.
 */
export default function InquiryQueryRow(props: {
  selects: Array<{
    label: string
    value: string
    /** 첫 줄 = 「○○ 전체」(value "") */
    allLabel: string
    options: Array<{ value: string; label: string }>
    onChange: (value: string) => void
  }>
  keyword: string
  placeholder: string
  onKeywordChange: (keyword: string) => void
  onSearch: () => void
  onReset: () => void
}) {
  const { selects, keyword, placeholder, onKeywordChange, onSearch, onReset } =
    props

  return (
    <div className="mb-4 flex shrink-0 items-center gap-2 rounded-[8px] border border-sz-n-200 bg-white px-4 py-3">
      {selects.map(select => (
        <select
          key={select.label}
          aria-label={select.label}
          value={select.value}
          onChange={event => select.onChange(event.target.value)}
          style={SELECT_CHEVRON_STYLE}
          className={QUERY_SELECT_CLASS}
        >
          <option value="">{select.allLabel}</option>
          {select.options.map(option => (
            <option key={option.value} value={option.value}>
              {option.label}
            </option>
          ))}
        </select>
      ))}
      <input
        value={keyword}
        placeholder={placeholder}
        onChange={event => onKeywordChange(event.target.value)}
        onKeyDown={event => {
          if (event.key === "Enter") onSearch()
        }}
        className={QUERY_INPUT_CLASS}
      />
      <Btn variant="secondary" onClick={onSearch}>
        검색
      </Btn>
      <span className="flex-1" />
      <Btn variant="ghost" onClick={onReset}>
        초기화
      </Btn>
    </div>
  )
}
