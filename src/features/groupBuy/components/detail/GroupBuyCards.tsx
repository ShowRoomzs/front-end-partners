import {
  K3Card,
  K3Group,
  K3Row,
  K3_TABLE,
  K3_TH,
} from "@/common/components/DetailLayout/DetailLayout"
import { rewardColumnLabel, rewardText } from "@/common/utils/unitReward"
import { withholdingRateText } from "@/common/constants/withholding"
import { paymentDaysText } from "@/features/contracts/constants/labels"
import type { ContractDetailResponse } from "@/features/contracts/types"
import { formatKRW, formatNumber } from "@/features/contracts/utils/format"
import {
  ReasonBox,
  ValueLink,
} from "@/features/groupBuy/components/detail/CardParts"
import { GbBadge } from "@/features/groupBuy/components/shared/GbParts"
import { POST_REJECT_REASON_LABEL } from "@/features/groupBuy/constants/params"
import type { SalesView } from "@/features/groupBuy/utils/sales"
import {
  type Detail,
  ENDED_STAGE_LABEL,
  endedStage,
  hasNamedOptions,
  isAdminClosure,
  lastEventAt,
  md,
  mdDate,
  mdwt,
  postStatusLabel,
  rewardSourceOf,
} from "@/features/groupBuy/utils/view"
import type { SettlementDetail } from "@/features/settlement/types"
import { cn } from "@/lib/utils"

/*
  왼쪽 카드의 고정 순서(시안 09 rev.11) — 판매 요약 → 상품별 판매(오픈 전에는 공구 상품) →
  인플루언서 게시물 → 계약 조건. 읽기 전용이고 버튼은 오른쪽 패널에만 있다.
*/

/* ─────────────── 판매 요약(시안 `.v3-sum`) ─────────────── */

interface SummaryText {
  title: string
  aside: string
  amount: string
  order: string
  reward: string
}

function summaryText(
  detail: Detail,
  settlement: SettlementDetail | null
): SummaryText {
  const { groupBuy, orderClosure } = detail
  const unclosed = orderClosure?.unclosedCount
  const order =
    unclosed === undefined
      ? "누적"
      : unclosed > 0
        ? `남은 주문 ${formatNumber(unclosed)}건`
        : "모두 완료"
  const live = {
    title: "판매 요약",
    amount: "취소 · 반품 제외",
    order,
    reward: "예상 · 정산 때 확정",
  }

  switch (groupBuy.status) {
    case "ENDED": {
      const stage = endedStage(settlement)
      if (stage === "closing") {
        return {
          ...live,
          aside: "판매 종료 · 구매확정 또는 취소 · 환불 후 확정",
        }
      }
      return {
        ...live,
        aside: `주문 완료 · ${ENDED_STAGE_LABEL[stage]}`,
        reward: stage === "adjusting" ? "협의 후 확정" : "정산 관리에서 확인",
      }
    }
    case "SETTLED": {
      const finalizedAt = lastEventAt(detail, "SALES_FINALIZED")
      const confirmed = orderClosure?.purchaseConfirmedCount
      const refunded = orderClosure?.refundedCount
      return {
        title: "확정 실적",
        aside: finalizedAt ? `${mdDate(finalizedAt)} 확정` : "확정",
        amount: "확정",
        // 판매 모듈이 내역을 모르면 「확정」만
        order:
          typeof confirmed === "number" && typeof refunded === "number"
            ? `확정 ${formatNumber(confirmed)} · 환불 ${formatNumber(refunded)}`
            : "확정",
        reward: "지급 완료",
      }
    }
    case "SUSPENDED":
      return {
        title: "중단 시점 실적",
        aside: "접수분은 판매 관리에서 계속 처리",
        amount: "확정 시 변동",
        order,
        reward: "확정분 지급",
      }
    default:
      return { ...live, aside: "판매 관리 집계 · 잠정" }
  }
}

function SumCell(props: {
  label: string
  value: number | null | undefined
  unit: string
  sub: string
}) {
  const { label, value, unit, sub } = props
  return (
    <div className="flex min-w-0 flex-col gap-1 border-l border-sz-n-100 pl-5 pr-3 last:pr-0 first:border-l-0 first:pl-0 @max-[540px]:odd:border-l-0 @max-[540px]:odd:pl-0">
      <span className="text-[12px] text-sz-n-600">{label}</span>
      <b className="whitespace-nowrap text-[18px] font-semibold tracking-[-.2px] tabular-nums text-sz-n-900">
        {formatNumber(value)}
        <small className="ml-px text-[13px] font-medium">{unit}</small>
      </b>
      <em className="text-[11px] not-italic tabular-nums text-sz-n-500 [word-break:keep-all]">
        {sub}
      </em>
    </div>
  )
}

export function SalesSummaryCard(props: {
  detail: Detail
  settlement: SettlementDetail | null
  sales: SalesView
}) {
  const { detail, settlement, sales } = props
  const text = summaryText(detail, settlement)
  return (
    <K3Card title={text.title} aside={text.aside}>
      {/* 좁은 창(카드 540px 미만)에서는 2칸씩 두 줄 */}
      <div className="@container">
        <div className="grid grid-cols-2 gap-y-4 @min-[540px]:grid-cols-4">
          <SumCell
            label="판매 금액"
            value={sales.amount}
            unit="원"
            sub={text.amount}
          />
          <SumCell
            label="주문"
            value={detail.sales?.orderCount ?? detail.orderClosure?.totalCount}
            unit="건"
            sub={text.order}
          />
          <SumCell
            label="판매 수량"
            value={sales.quantity}
            unit="개"
            sub={sales.breakdown || "—"}
          />
          <SumCell
            label="인플루언서 리워드"
            value={sales.reward}
            unit="원"
            sub={text.reward}
          />
        </div>
      </div>
    </K3Card>
  )
}

/* ─────────────── 상품 표(시안 `.v3-tb`) ─────────────── */

/** 표 행 간격은 시안 값(11px) */
const TD = "border-b border-sz-n-100 py-[11px] text-sz-n-800"
const R = "text-right tabular-nums whitespace-nowrap pl-3"
const TFOOT = "pt-3 text-[13px] font-semibold text-sz-n-900"

const rewardLabel = (detail: Detail) => rewardColumnLabel(detail.items)

/** 상품명 — 누르면 상품 상세(새 탭) */
function ProductName({ item }: { item: Detail["items"][number] }) {
  if (item.productId === null) {
    return <>{item.productName}</>
  }
  return (
    <button
      type="button"
      className="cursor-pointer text-left hover:text-sz-accent-600 hover:underline"
      onClick={() => window.open(`/product/edit/${item.productId}`, "_blank")}
    >
      {item.productName}
    </button>
  )
}

/** B4~B7a — 상품별 판매 수량 · 금액 · 리워드 */
export function ItemSalesCard(props: { detail: Detail; sales: SalesView }) {
  const { detail, sales } = props
  const isSettled = detail.groupBuy.status === "SETTLED"
  const money = (quantity: number | null, value: number | null) =>
    quantity !== null && value === null ? (
      <span className="text-sz-n-400">준비 중</span>
    ) : (
      formatKRW(value)
    )
  return (
    <K3Card
      title="상품별 판매"
      foot={`${isSettled ? "확정 수량 기준" : "주문 · 배송 · 환불은 판매 관리에서 처리해요"} · 상품명을 누르면 상품 상세로 가요`}
    >
      <div className="overflow-x-auto">
        <table className={cn(K3_TABLE, "text-[13px]")}>
          <thead>
            <tr>
              <th className={K3_TH}>상품</th>
              <th className={cn(K3_TH, R)}>공구가</th>
              <th className={cn(K3_TH, R)}>{rewardLabel(detail)}</th>
              <th className={cn(K3_TH, R)}>판매 수량</th>
              <th className={cn(K3_TH, R)}>판매 금액</th>
              <th className={cn(K3_TH, R)}>리워드</th>
            </tr>
          </thead>
          <tbody>
            {sales.rows.map(({ item, quantity, amount, reward }, index) => (
              <tr key={`${item.productId ?? "x"}-${index}`}>
                <td className={cn(TD, "min-w-[96px]")}>
                  <ProductName item={item} />
                </td>
                <td className={cn(TD, R)}>{formatKRW(item.groupBuyPrice)}</td>
                <td className={cn(TD, R)}>
                  {rewardText(rewardSourceOf(item))}
                </td>
                <td className={cn(TD, R)}>
                  {quantity === null ? "—" : `${formatNumber(quantity)}개`}
                </td>
                <td className={cn(TD, R)}>{money(quantity, amount)}</td>
                <td className={cn(TD, R, "font-semibold text-sz-n-900")}>
                  {money(quantity, reward)}
                </td>
              </tr>
            ))}
          </tbody>
          <tfoot>
            <tr>
              <td className={TFOOT}>합계</td>
              <td />
              <td />
              <td className={cn(TFOOT, R)}>
                {sales.quantity === null
                  ? "—"
                  : `${formatNumber(sales.quantity)}개`}
              </td>
              <td className={cn(TFOOT, R)}>{formatKRW(sales.amount)}</td>
              <td className={cn(TFOOT, R)}>{formatKRW(sales.reward)}</td>
            </tr>
          </tfoot>
        </table>
      </div>
    </K3Card>
  )
}

/** B1~B3 — 판매 전에는 같은 자리에 계약 확정값(정가 · 공구가 · 1개당 리워드 · 최소 물량) */
export function ItemsCard({ detail }: { detail: Detail }) {
  const { status } = detail.groupBuy
  const isBeforeOpen = status === "PREPARING" || status === "READY"
  return (
    <K3Card
      title="공구 상품"
      foot={`계약의 확정값이라 바꿀 수 없어요${isBeforeOpen ? " · 오픈 후에는 이 자리에 판매 수량 · 금액이 붙어요" : ""}`}
    >
      <div className="overflow-x-auto">
        <table className={cn(K3_TABLE, "text-[13px]")}>
          <thead>
            <tr>
              <th className={K3_TH}>상품</th>
              <th className={cn(K3_TH, R)}>정가</th>
              <th className={cn(K3_TH, R)}>공구가</th>
              <th className={cn(K3_TH, R)}>{rewardLabel(detail)}</th>
              <th className={cn(K3_TH, R)}>최소 물량</th>
            </tr>
          </thead>
          <tbody>
            {detail.items.map((item, index) => (
              <tr key={`${item.productId ?? "x"}-${index}`}>
                <td className={cn(TD, "min-w-[96px]")}>
                  <ProductName item={item} />
                </td>
                <td className={cn(TD, R)}>{formatKRW(item.regularPrice)}</td>
                <td className={cn(TD, R)}>
                  {formatKRW(item.groupBuyPrice)}
                  {/* 옵션가가 붙는 옵션은 판매가가 달라 옵션마다 적는다 */}
                  {item.options
                    .filter(
                      option =>
                        option.variantName !== null &&
                        option.salePrice !== item.groupBuyPrice
                    )
                    .map((option, optionIndex) => (
                      <Sub key={optionIndex}>
                        {option.variantName} {formatKRW(option.salePrice)}
                      </Sub>
                    ))}
                </td>
                <td className={cn(TD, R)}>
                  {rewardText(rewardSourceOf(item))}
                </td>
                <td className={cn(TD, R)}>
                  {item.minQuantity === null
                    ? "—"
                    : `${formatNumber(item.minQuantity)}개`}
                  {hasNamedOptions(item) && (
                    <Sub>
                      {item.options
                        .map(
                          option =>
                            `${option.variantName ?? "단품"} ${formatNumber(option.minQuantity)}`
                        )
                        .join(" · ")}
                    </Sub>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </K3Card>
  )
}

function Sub({ children }: { children: React.ReactNode }) {
  return (
    <span className="mt-0.5 block text-[11px] text-sz-n-500 [word-break:keep-all]">
      {children}
    </span>
  )
}

/* ─────────────── 인플루언서 게시물 ─────────────── */

/** 게시물 아래 회색 한 줄 — 왜 내려갔는지까지 */
function postFoot(detail: Detail): string {
  switch (detail.groupBuy.status) {
    case "ENDED":
      return "공구가 종료돼 쇼룸에서 내려갔어요 · 원문은 분쟁에 대비해 그대로 보관돼요"
    case "SETTLED":
      return "정산 완료 후에도 원문은 보관돼요"
    case "SUSPENDED":
      return isAdminClosure(detail)
        ? "원문은 이의 제기 근거로 보관돼요 · 게시물을 고칠 권한은 인플루언서에게 있어요"
        : "공구 중단으로 강제로 내려갔어요 · 원문은 분쟁에 대비해 그대로 보관돼요"
    case "TERMINATED":
      return "계약 해지로 예약된 게시물은 공개되지 않았어요 · 원문은 그대로 보관돼요"
    default:
      return "게시물은 인플루언서가 관리해요 · 사실과 다른 내용은 스레드로 수정을 요청하고, 법령 위반이 의심되면 운영팀에 신고해 주세요"
  }
}

/** 등록 · 오픈 · 반려 / 노출 중지 / 내려감 */
function postMeta(detail: Detail): string {
  const { post, groupBuy, timeline } = detail
  const openedAt = post.openedAt ?? groupBuy.openedAt
  const parts: Array<string | null> = [
    post.submittedAt ? `등록 ${md(post.submittedAt)}` : null,
  ]
  switch (post.status) {
    case "PENDING_APPROVAL":
      parts.push("운영팀 검토 중")
      break
    case "REJECTED": {
      // 서버가 마지막 반려 시각을 내린다 — 이력 조회는 구버전 응답 대비
      const at = post.rejectedAt ?? lastEventAt(detail, "OPEN_REJECTED")
      parts.push(at ? `${md(at)} 반려` : "반려")
      break
    }
    case "SCHEDULED":
      parts.push(`오픈 예정 ${md(timeline.startAt)}`)
      break
    case "EXPOSED":
      parts.push(`오픈 ${md(openedAt)}`)
      break
    // 옛 서버 HIDDEN · 새 서버 EXPOSURE_SUSPENDED(기-08)
    case "EXPOSURE_SUSPENDED":
    case "HIDDEN":
      parts.push(
        openedAt ? `오픈 ${md(openedAt)}` : null,
        `${md(post.hiddenAt)} 운영팀 노출 중지`
      )
      break
    case "CLOSED": {
      const reason =
        groupBuy.status === "TERMINATED"
          ? "계약 해지로 비공개"
          : groupBuy.status === "SUSPENDED"
            ? isAdminClosure(detail)
              ? "운영팀 중단으로 내려감"
              : "중단으로 내려감"
            : "노출 종료"
      parts.push(
        openedAt ? `오픈 ${md(openedAt)}` : null,
        `${md(post.closedAt ?? groupBuy.endedAt)} ${reason}`
      )
      break
    }
  }
  return parts.filter(Boolean).join(" · ")
}

/** 열람 전용 — 고칠 권한은 인플루언서에게 있다 */
export function PostCard({ detail }: { detail: Detail }) {
  const { post } = detail
  const hasPost = post.status !== "NOT_WRITTEN" && post.status !== "WRITING"
  const badge = (
    <GbBadge tone={post.statusTone}>
      {postStatusLabel(post.status, post.statusLabel)}
    </GbBadge>
  )

  if (!hasPost) {
    return (
      <K3Card title="인플루언서 게시물" aside={badge}>
        <p className="m-0 text-[12px] text-sz-n-500">
          아직 등록된 게시물이 없어요 · 등록되면 여기서 볼 수 있어요
        </p>
      </K3Card>
    )
  }

  return (
    <K3Card title="인플루언서 게시물" aside={badge} foot={postFoot(detail)}>
      <b className="mb-1 block text-[13px] font-semibold text-sz-n-900">
        {post.title ?? "(제목 없음)"}
      </b>
      {post.content && (
        <p className="m-0 mb-2 whitespace-pre-line text-[13px] leading-[1.55] text-sz-n-600">
          {post.content}
        </p>
      )}
      <div className="text-[12px] tabular-nums text-sz-n-500">
        {postMeta(detail)}
      </div>
      {post.status === "REJECTED" && post.rejectReason && (
        <ReasonBox title="반려 사유 · 운영팀" className="mt-3">
          {post.rejectReason.detail ??
            POST_REJECT_REASON_LABEL[post.rejectReason.code] ??
            post.rejectReason.code}
        </ReasonBox>
      )}
    </K3Card>
  )
}

/* ─────────────── 계약 조건 ─────────────── */

function periodNote(detail: Detail): string {
  const { groupBuy, timeline, extension } = detail
  switch (groupBuy.status) {
    case "TERMINATED":
      return "시작 전 해지"
    case "SUSPENDED":
      return groupBuy.openedAt === null
        ? "시작 전 중단"
        : `${timeline.elapsedDays}일차 중단`
    default:
      return extension.status === "ACCEPTED" && extension.days
        ? `${timeline.totalDays}일 (${extension.days}일 연장)`
        : `${timeline.totalDays}일`
  }
}

export function ContractTermsCard(props: {
  detail: Detail
  /** 원 계약 — 공구 응답에 없는 리워드 세금 · 지급 기한을 읽는다. 못 읽으면 그 줄만 뺀다 */
  contract: ContractDetailResponse | undefined
  onOpenContract: () => void
}) {
  const { detail, contract, onOpenContract } = props
  const { timeline, fixedFee, contentDuty } = detail
  const withholdingType = contract?.settlement.withholdingType
  const contents = [
    contentDuty.feed ? `피드 ${contentDuty.feed}` : null,
    contentDuty.reels ? `릴스 ${contentDuty.reels}` : null,
    contentDuty.story ? `스토리 ${contentDuty.story}` : null,
  ].filter(Boolean)

  return (
    <K3Card title="계약 조건" aside="계약에서 상속 · 바꿀 수 없음" body="flush">
      <div className="border-t border-sz-n-100">
        <K3Group>
          <K3Row label="공구 기간">
            {mdwt(timeline.startAt)} – {mdwt(timeline.endAt)} ·{" "}
            {periodNote(detail)}
          </K3Row>
          <K3Row
            label="원고료(고정 지급)"
            tip={
              fixedFee.amount
                ? `${fixedFee.triggerLabel ?? "계약서에 적은 지급 시점"} 브랜드가 직접 지급 · ${paymentDaysText(contract?.fixedFee.paymentBusinessDays)} 내에(계약서 제7조②) · SHOWROOMZ는 보관 · 보증 · 회수 대행 없음`
                : undefined
            }
          >
            {fixedFee.amount ? formatKRW(fixedFee.amount) : "없음"}
          </K3Row>
          {withholdingType === "WITHHOLDING_3_3" && (
            <K3Row
              label="리워드 세금"
              tip="원천징수의무자 브랜드 · SHOWROOMZ가 위임받아 공제 · 신고와 납부는 브랜드"
            >
              비사업자 · 원천징수{" "}
              {withholdingRateText(detail.afterEnd?.settledAt)}
            </K3Row>
          )}
          {withholdingType === "TAX_INVOICE" && (
            <K3Row label="리워드 세금">사업자 · 세금계산서</K3Row>
          )}
          <K3Row
            label="콘텐츠 의무"
            tip="계약서 기준 참고용 · SHOWROOMZ는 이행을 집계하지 않아요"
          >
            {contents.join(" · ") || "없음"}
          </K3Row>
          <K3Row label="원 계약">
            {detail.contract.contractNumber}
            <ValueLink onClick={onOpenContract}>계약 보기 ›</ValueLink>
          </K3Row>
        </K3Group>
      </div>
    </K3Card>
  )
}
