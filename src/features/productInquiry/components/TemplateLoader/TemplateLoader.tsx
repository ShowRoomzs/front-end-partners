import { ANSWER_TEMPLATE_LIST_PATH } from "@/features/inquiry/constants/answerTemplate"
import { useGetAllAnswerTemplates } from "@/features/inquiry/hooks/useGetAnswerTemplateList"
import type { AnswerTemplateItem } from "@/features/inquiry/services/answerTemplateService"
import { INQUIRY_TYPE_LABEL } from "@/features/productInquiry/constants/params"
import type { ProductInquiryTypeCode } from "@/features/productInquiry/types"
import { cn } from "@/lib/utils"
import { useEffect, useMemo, useRef, useState } from "react"
import { useNavigate } from "react-router-dom"

/** 10개가 넘으면 목록 위에 제목 검색(U-7) */
const SEARCH_THRESHOLD = 10

/**
 * [템플릿 불러오기](시안 B2a `.tpl` · `.tplmenu` · U-1 · U-7).
 *
 * - 이 문의와 **같은 유형**을 먼저, 그 안에서 수정일순(서버가 수정일 최신순으로 준다) · 그 아래 「다른 유형」
 * - 10개가 넘으면 목록 위에 제목 검색
 * - 고르면 부모가 「빈 칸이면 채우고, 쓰던 내용이 있으면 뒤에 이어 붙인다」(확인창 없음)
 * - 맨 아래 [템플릿 관리 ›] → T1
 */
export default function TemplateLoader(props: {
  inquiryType: ProductInquiryTypeCode
  onPick: (content: string) => void
}) {
  const { inquiryType, onPick } = props
  const navigate = useNavigate()
  const [isOpen, setIsOpen] = useState(false)
  const [keyword, setKeyword] = useState("")
  const rootRef = useRef<HTMLDivElement>(null)

  const { data, isLoading } = useGetAllAnswerTemplates(isOpen)
  const templates = useMemo(() => data?.content ?? [], [data])

  // 바깥을 누르면 닫는다
  useEffect(() => {
    if (!isOpen) return
    const handle = (event: MouseEvent) => {
      if (!rootRef.current?.contains(event.target as Node)) {
        setIsOpen(false)
      }
    }
    document.addEventListener("mousedown", handle)
    return () => document.removeEventListener("mousedown", handle)
  }, [isOpen])

  const { same, others } = useMemo(() => {
    const query = keyword.trim()
    const filtered = query
      ? templates.filter(item => item.title.includes(query))
      : templates
    return {
      same: filtered.filter(item => item.category === inquiryType),
      others: filtered.filter(item => item.category !== inquiryType),
    }
  }, [templates, keyword, inquiryType])

  const pick = (item: AnswerTemplateItem) => {
    onPick(item.content)
    setIsOpen(false)
    setKeyword("")
  }

  return (
    <div ref={rootRef} className="relative">
      <button
        type="button"
        aria-expanded={isOpen}
        onClick={() => setIsOpen(open => !open)}
        className={cn(
          "relative h-[30px] cursor-pointer rounded-[6px] border bg-white pl-2.5 pr-7 text-[12px] text-sz-n-900",
          "after:absolute after:right-2.5 after:top-[12px] after:border-4 after:border-transparent after:border-t-sz-n-500",
          isOpen
            ? "border-sz-accent-500 ring-[3px] ring-sz-accent-50"
            : "border-sz-n-300 hover:bg-sz-n-50"
        )}
      >
        템플릿 불러오기
      </button>

      {isOpen && (
        <div className="absolute left-0 top-9 z-10 w-[340px] rounded-[8px] border border-sz-n-200 bg-white p-1.5 shadow-[0_8px_24px_rgba(26,27,31,0.12),0_2px_6px_rgba(26,27,31,0.08)]">
          {templates.length > SEARCH_THRESHOLD && (
            <input
              autoFocus
              value={keyword}
              onChange={event => setKeyword(event.target.value)}
              placeholder="템플릿 제목 검색"
              className="mb-1 h-8 w-full rounded-[6px] border border-sz-n-300 px-2.5 text-[12px] outline-none placeholder:text-sz-n-400 focus:border-sz-accent-500"
            />
          )}

          <div className="max-h-[280px] overflow-y-auto">
            {isLoading ? (
              <p className="m-0 px-2 py-2 text-[12px] text-sz-n-500">
                불러오는 중…
              </p>
            ) : templates.length === 0 ? (
              <p className="m-0 px-2 py-2 text-[12px] text-sz-n-500">
                아직 템플릿이 없어요
              </p>
            ) : same.length + others.length === 0 ? (
              <p className="m-0 px-2 py-2 text-[12px] text-sz-n-500">
                맞는 템플릿이 없어요
              </p>
            ) : (
              <>
                {same.length > 0 && (
                  <Group
                    title={`${INQUIRY_TYPE_LABEL[inquiryType]} · 이 문의와 같은 유형`}
                    items={same}
                    onPick={pick}
                  />
                )}
                {others.length > 0 && (
                  <Group title="다른 유형" items={others} onPick={pick} />
                )}
              </>
            )}
          </div>

          <button
            type="button"
            onClick={() => navigate(ANSWER_TEMPLATE_LIST_PATH)}
            className="mt-1 block w-full cursor-pointer border-t border-sz-n-100 px-2 pb-1 pt-2 text-left text-[12px] text-sz-accent-600 hover:underline"
          >
            템플릿 관리 ›
          </button>
        </div>
      )}
    </div>
  )
}

function Group(props: {
  title: string
  items: Array<AnswerTemplateItem>
  onPick: (item: AnswerTemplateItem) => void
}) {
  return (
    <>
      <div className="px-2 pb-1 pt-1.5 text-[11px] font-semibold text-sz-n-500">
        {props.title}
      </div>
      {props.items.map(item => (
        <button
          key={item.templateId}
          type="button"
          title={item.content}
          onClick={() => props.onPick(item)}
          className="block w-full cursor-pointer truncate rounded-[6px] px-2 py-[7px] text-left text-[12px] text-sz-n-900 hover:bg-sz-accent-50 hover:text-sz-accent-600"
        >
          {item.title}
        </button>
      ))}
    </>
  )
}
