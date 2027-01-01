import StatusBadge from "@/common/components/StatusBadge/StatusBadge"
import type { Columns } from "@/common/components/Table/types"
import { formatDateTimeShort } from "@/common/utils/formatDate"
import type { ProductInquiryListItem } from "@/features/productInquiry/types"
import { answerDeadlineView } from "@/features/productInquiry/utils/answerDeadline"
import {
  getInquiryStatusVariant,
  inquiryStatusLabel,
} from "@/features/productInquiry/utils/statusBadge"
import { cn } from "@/lib/utils"
import { Lock } from "lucide-react"

/**
 * 시안 A1(07-inquiries rev.6 · U-2) — 열 6개: 문의 유형 104 · 질문 · 상품 200 · 등록일 190 · 답변 기한 120 · 상태 112.
 *
 * - 행의 칩은 **상태 하나**. 문의 유형은 글자로, 비밀글은 질문 앞 자물쇠로 보인다.
 * - 「공개여부」 · 「답변일」 열은 없앴다 — 답변일은 등록일 칸 호버(title)로 본다.
 * - 답변 기한은 답변 대기 건만 — 다음 영업일까지면 주황, 지나면 빨강(서버 판정).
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
    grow: true,
    // 시안 `tbody tr:hover .t-q{color:accent-600}` — 행 위에서 눌러야 할 곳을 가리킨다
    render: (value, record) => (
      <span
        className={cn(
          "block truncate group-hover:text-sz-accent-600",
          record.exposureStatus === "DELETED"
            ? "text-sz-n-500"
            : "font-medium text-sz-n-900"
        )}
      >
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
    render: (value, record) => (
      <span
        title={
          record.answeredAt
            ? `답변 ${formatDateTimeShort(record.answeredAt)}`
            : undefined
        }
        className="whitespace-nowrap tabular-nums text-sz-n-500"
      >
        {formatDateTimeShort(value as string)}
      </span>
    ),
  },
  {
    key: "dueAt",
    label: "답변 기한",
    width: 120,
    align: "center",
    render: (_, record) => {
      const deadline = answerDeadlineView(record)
      if (!deadline) return null
      return (
        <span
          className={cn(
            "whitespace-nowrap tabular-nums text-sz-n-500",
            deadline.className
          )}
        >
          {deadline.label}
        </span>
      )
    },
  },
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
