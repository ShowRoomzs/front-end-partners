import StatusBadge from "@/common/components/StatusBadge/StatusBadge"
import type { Columns } from "@/common/components/Table/types"
import { formatDateTimeShort } from "@/common/utils/formatDate"
import type { ProductInquiryListItem } from "@/features/productInquiry/types"
import { formatWaitingElapsed } from "@/features/productInquiry/utils/elapsed"
import { getAnswerDeadlineMock } from "@/features/productInquiry/utils/answerDeadline.devMock"
import {
  getInquiryStatusVariant,
  inquiryStatusLabel,
} from "@/features/productInquiry/utils/statusBadge"
import { cn } from "@/lib/utils"
import { Lock } from "lucide-react"

const DEADLINE_TONE_CLASS = {
  normal: "font-medium text-sz-n-700",
  soon: "font-semibold text-sz-warning-text",
  overdue: "font-semibold text-sz-danger-text",
}

const isAnswerWaiting = (record: ProductInquiryListItem) =>
  record.status === "WAITING" && record.exposureStatus === "NORMAL"

/** 「답변 기한」 열 — 답변 대기가 아니면 비운다 */
const DEADLINE_COLUMNS: Columns<ProductInquiryListItem> = getAnswerDeadlineMock
  ? [
      {
        key: "virtual",
        label: "답변 기한",
        width: 120,
        align: "center",
        render: (_, record) => {
          if (!isAnswerWaiting(record)) return null
          const deadline = getAnswerDeadlineMock!(record.createdAt)
          return (
            <span
              className={cn(
                "whitespace-nowrap tabular-nums",
                DEADLINE_TONE_CLASS[deadline.tone]
              )}
            >
              {deadline.label}
            </span>
          )
        },
      },
    ]
  : []

/**
 * 시안 A1(07-inquiries rev.6 · U-2) — 열 5개: 문의 유형 104 · 질문 · 상품 200 · 등록일 190 · 상태 112.
 *
 * - 행의 칩은 **상태 하나**. 문의 유형은 글자로, 비밀글은 질문 앞 자물쇠로 보인다.
 * - 「공개여부」 · 「답변일」 열은 없앴다 — 답변일은 등록일 칸 호버(title)로 본다.
 * - 답변 대기 건은 등록일 옆에 경과(「2일 전」)를 붙인다. 답변 기한(AK-45)은 서버 대기 — 개발 모드만 열로 보인다.
 * - 관리 열 없이 행 전체 클릭으로 상세에 들어간다.
 */
export const PRODUCT_INQUIRY_COLUMNS: Columns<ProductInquiryListItem> = [
  {
    key: "typeName",
    label: "문의 유형",
    width: 104,
    render: value => <span className="text-sz-n-700">{value as string}</span>,
  },
  {
    key: "content",
    label: "질문",
    // 시안은 나머지 폭 — fitWidth가 비율로 나누므로 넉넉한 값을 준다
    width: 420,
    // 시안 `tbody tr:hover .t-q{color:accent-600}` — 행 위에서 눌러야 할 곳을 가리킨다
    render: (value, record) => (
      <span className="block truncate font-medium text-sz-n-900 group-hover:text-sz-accent-600">
        {record.secret && (
          <Lock
            aria-label="비밀글"
            className="mr-1.5 inline-block size-3 align-[-1px] text-sz-n-500"
            strokeWidth={2}
          />
        )}
        {value as string}
      </span>
    ),
  },
  {
    key: "productName",
    label: "상품",
    width: 200,
    render: value => (
      <span className="block truncate text-sz-n-700">{value as string}</span>
    ),
  },
  {
    key: "createdAt",
    label: "등록일",
    width: 190,
    align: "center",
    render: (value, record) => {
      const showElapsed = !getAnswerDeadlineMock && isAnswerWaiting(record)
      return (
        <span
          title={
            record.answeredAt
              ? `답변 ${formatDateTimeShort(record.answeredAt)}`
              : undefined
          }
          className="whitespace-nowrap tabular-nums text-sz-n-500"
        >
          {formatDateTimeShort(value as string)}
          {showElapsed && (
            <span className="ml-1.5">
              {formatWaitingElapsed(value as string)} 전
            </span>
          )}
        </span>
      )
    },
  },
  ...DEADLINE_COLUMNS,
  {
    key: "statusLabel",
    label: "상태",
    width: 112,
    align: "center",
    render: (value, record) => (
      <StatusBadge
        variant={getInquiryStatusVariant(record.status, record.exposureStatus)}
      >
        {inquiryStatusLabel(
          record.status,
          record.exposureStatus,
          value as string
        )}
      </StatusBadge>
    ),
  },
]
