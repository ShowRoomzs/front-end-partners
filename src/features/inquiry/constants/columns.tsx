import type { Columns } from "@/common/components/Table/types"
import { parseServerDateTime } from "@/common/utils/formatDate"
import type { AnswerTemplateItem } from "@/features/inquiry/services/answerTemplateService"

/**
 * 시안 T1(07-inquiries rev.6 · U-4) — 열 = 제목 230 · 문의 유형 110 · 답변 내용(한 줄) · 수정일 120.
 * 「사용 여부」 · 「등록일」 열은 없다(U-9). 행 클릭 = 수정(T2a).
 */
export const ANSWER_TEMPLATE_COLUMNS: Columns<AnswerTemplateItem> = [
  {
    key: "title",
    label: "템플릿 제목",
    width: 230,
    render: value => (
      <span className="block truncate font-medium text-sz-n-900 group-hover:text-sz-accent-600">
        {value as string}
      </span>
    ),
  },
  {
    key: "categoryName",
    label: "문의 유형",
    width: 110,
    render: value => <span className="text-sz-n-700">{value as string}</span>,
  },
  {
    key: "content",
    label: "답변 내용",
    width: 420,
    render: value => (
      <span className="block truncate text-sz-n-700">{value as string}</span>
    ),
  },
  {
    key: "modifiedAt",
    label: "수정일",
    width: 120,
    align: "center",
    render: value => (
      <span className="tabular-nums text-sz-n-500">
        {parseServerDateTime(value as string).format("YYYY.MM.DD")}
      </span>
    ),
  },
]
