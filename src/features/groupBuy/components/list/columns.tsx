import type { Columns } from "@/common/components/Table/types"
import { periodText } from "@/features/contracts/utils/format"
import { GbBadge } from "@/features/groupBuy/components/shared/GbParts"
import type { GroupBuyListItem } from "@/features/groupBuy/types"
import {
  groupBuyStatusLabel,
  postStatusLabel,
} from "@/features/groupBuy/utils/view"
import { SanctionHoldBadge } from "@/features/suspension"

/**
 * 시안 A1 컬럼 6종(나머지 / 156 / 92 / 272 / 124 / 128 · 본문 1150 기준).
 * 공용 Table은 셀을 px로 고정하므로 합이 본문 폭을 넘으면 상태 열이 잘린다 — 1280 화면 본문(974)에
 * 들어가게 시안 비율로 줄여 두고, fitWidth가 넓은 화면에서 비율대로 다시 늘린다(1440에서 시안과 같은 비율).
 * 공구명에 폭을 안 주면 긴 제목이 한 줄 길이로 측정돼 표가 밀리므로 공구명도 폭을 준다.
 * 관리 열이 없다(행 전체 클릭). 게시물은 인플루언서 소관 값이라 공구 상태와 별 열이다.
 */
export const GROUP_BUY_COLUMNS: Columns<GroupBuyListItem> = [
  {
    key: "title",
    label: "공구명",
    width: 283,
    render: value => (
      <span className="block truncate font-medium text-sz-n-900 group-hover:text-sz-accent-600">
        {value as string}
      </span>
    ),
  },
  {
    key: "creatorName",
    label: "인플루언서",
    width: 132,
    render: value => (
      <span className="block truncate">{(value as string | null) ?? "—"}</span>
    ),
  },
  {
    key: "itemCount",
    label: "상품 수",
    width: 78,
    align: "center",
    render: value => <span className="tabular-nums">{value as number}</span>,
  },
  {
    key: "startAt",
    label: "공구 기간",
    width: 250,
    align: "center",
    render: (_value, record) => (
      <span className="whitespace-nowrap tabular-nums text-sz-n-500">
        {periodText(record.startAt, record.endAt) ?? "—"}
      </span>
    ),
  },
  {
    key: "postStatusLabel",
    label: "게시물",
    width: 122,
    align: "center",
    render: (value, record) => (
      <GbBadge tone={record.postStatusTone}>
        {postStatusLabel(record.postStatus, value as string)}
      </GbBadge>
    ),
  },
  {
    key: "statusLabel",
    label: "상태",
    width: 108,
    align: "center",
    // 사유 · 기한 같은 보조 문구는 목록에 쓰지 않고 상세에서 보여 준다(시안 A1)
    render: (value, record) => (
      // 시안 15 S3 · R2 — 오픈 전 공구의 정지 보류는 상태를 바꾸지 않고 옆에 보조 배지만
      <span className="inline-flex flex-wrap justify-center gap-1">
        <GbBadge tone={record.statusTone}>
          {groupBuyStatusLabel(record.status, value as string)}
        </GbBadge>
        <SanctionHoldBadge hold={record.sanctionHold} />
      </span>
    ),
  },
]
