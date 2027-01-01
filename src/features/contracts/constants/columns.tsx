import StatusBadge from "@/common/components/StatusBadge/StatusBadge"
import type { Columns } from "@/common/components/Table/types"
import type { ContractListItem } from "@/features/contracts/types"
import { periodText } from "@/features/contracts/utils/format"
import { nextActionOf } from "@/features/contracts/utils/nextAction"
import {
  contractStatusLabel,
  toneToVariant,
} from "@/features/contracts/utils/statusBadge"

/**
 * 시안 A1 컬럼 6종 — 폭도 시안 그대로다(나머지 / 150 / 82 / 280 / 150 / 124).
 * 관리 열이 없다(행 전체 클릭). 작성중 행은 공구명·기간이 비어 있을 수 있고,
 * 서버는 표시 문구를 지어내지 않으므로 여기서 회색으로 채운다.
 */
export const CONTRACT_COLUMNS: Columns<ContractListItem> = [
  {
    key: "title",
    label: "공구명",
    // 나머지 열은 고정 폭 — 1280에서도 「상태」까지 보이도록 남는 폭만 갖는다
    grow: true,
    render: value =>
      value ? (
        <span className="block truncate font-medium text-sz-n-900 group-hover:text-sz-accent-600">
          {value as string}
        </span>
      ) : (
        <span className="block truncate font-medium text-sz-n-400">
          (공구명 미입력)
        </span>
      ),
  },
  {
    key: "counterpartyName",
    label: "계약 상대",
    width: 150,
    render: value => (
      <span className="block truncate text-sz-n-700">
        {(value as string | null) ?? "—"}
      </span>
    ),
  },
  {
    key: "itemCount",
    label: "상품 수",
    width: 82,
    align: "center",
    render: value => <span className="tabular-nums">{value as number}</span>,
  },
  {
    key: "startAt",
    label: "공구 기간",
    width: 254,
    align: "center",
    render: (_value, record) => {
      const text = periodText(record.startAt, record.endAt)
      return text ? (
        <span className="whitespace-nowrap tabular-nums text-sz-n-500">
          {text}
        </span>
      ) : (
        <span className="text-sz-n-400">미설정</span>
      )
    },
  },
  {
    key: "deadline",
    label: "다음 할 일",
    // 「원고료(고정 지급) 08.26까지」가 잘리지 않는 폭
    width: 176,
    align: "center",
    render: (_value, record) => {
      const { text, urgent } = nextActionOf(record)
      return (
        <span
          className={
            urgent
              ? "whitespace-nowrap font-semibold tabular-nums text-sz-warning-text"
              : "whitespace-nowrap tabular-nums text-sz-n-400"
          }
        >
          {text}
        </span>
      )
    },
  },
  {
    key: "statusLabel",
    label: "상태",
    width: 124,
    align: "center",
    // 시안 15 S4 — 정지 보류는 상태를 바꾸지 않는다(「다음 할 일」이 말한다)
    render: (value, record) => (
      <StatusBadge variant={toneToVariant(record.statusTone)}>
        {contractStatusLabel(record.status, value as string)}
      </StatusBadge>
    ),
  },
]
