import BrandAvatar from "@/common/components/ProfileAvatar/BrandAvatar"
import ChannelLink from "@/features/proposals/components/ChannelLink"
import LinkProductDetail from "@/features/proposals/components/preview/LinkProductDetail"
import {
  LOWEST_PRICE_LINE,
  SALE_METHOD_LABEL,
  SAMPLE_LABEL,
} from "@/features/proposals/constants"
import {
  formatWon,
  itemRewardLabel,
  namedOptions,
  rewardRangeLabel,
} from "@/features/proposals/utils/calc"
import { mmdd, replyDueDate } from "@/features/proposals/utils/period"
import {
  dispatchLabel,
  influencerTitle,
} from "@/features/proposals/utils/summary"
import type { ProposalContent, ProposalItem } from "@/features/proposals/types"
import { cn } from "@/lib/utils"
import { ChevronRight } from "lucide-react"
import { useLayoutEffect, useRef, useState, type ReactNode } from "react"

function Sec(props: { title: string; children: ReactNode }) {
  return (
    <section className="border-t-8 border-sz-n-100 px-5 pt-5 pb-[22px]">
      <h5 className="m-0 mb-3.5 text-[14px] font-semibold">{props.title}</h5>
      {props.children}
    </section>
  )
}

/** 인플루언서가 먼저 볼 조건 — 인디고 · 600(AK-59) */
function Point(props: { children: ReactNode }) {
  return (
    <strong className="font-semibold tabular-nums text-sz-accent-500">
      {props.children}
    </strong>
  )
}

/** 아직 적지 않은 필수 칸 — 저장하기 전 미리보기(P3g) */
function Unfilled() {
  return <span className="font-normal text-sz-n-500">아직 적지 않았어요</span>
}

function Kv(props: { rows: Array<[string, ReactNode]>; className?: string }) {
  const rows = props.rows.filter(([, value]) => value)
  if (rows.length === 0) return null
  return (
    <div
      className={cn(
        "grid grid-cols-[102px_minmax(0,1fr)] gap-3 text-[12.5px] leading-[1.6]",
        props.className
      )}
    >
      {rows.map(([label, value]) => (
        <div key={label} className="contents">
          <span className="text-sz-n-500">{label}</span>
          <b className="font-medium break-words">{value}</b>
        </div>
      ))}
    </div>
  )
}

function ProductRow(props: {
  item: ProposalItem
  onOpen: (() => void) | null
}) {
  const { item, onOpen } = props
  const optionCount = namedOptions(item).length
  const body = (
    <>
      <span className="block size-[72px] shrink-0 overflow-hidden rounded-[8px] bg-sz-n-200">
        {item.imageUrl && (
          <img src={item.imageUrl} alt="" className="size-full object-cover" />
        )}
      </span>
      <span className="min-w-0 flex-1 text-[13.5px] leading-6">
        <b className="block font-medium">{item.productName}</b>
        <span className="block tabular-nums">
          정가 {formatWon(item.regularPrice)} ·{" "}
          <strong className="font-semibold">
            공구가{" "}
            {item.groupBuyPrice !== null ? formatWon(item.groupBuyPrice) : "—"}
          </strong>
        </span>
        <span className="block text-[13px] font-semibold tabular-nums text-sz-accent-500">
          리워드 1개당 {itemRewardLabel(item) ?? "—"}
        </span>
        {optionCount > 1 && (
          <span className="mt-0.5 block text-[12.5px] font-medium">
            옵션 {optionCount}개
          </span>
        )}
      </span>
      {onOpen && (
        <ChevronRight
          className="size-[18px] shrink-0 text-sz-n-500"
          aria-hidden
        />
      )}
    </>
  )
  const className =
    "flex w-full items-center gap-3.5 border-b border-sz-n-100 py-4 text-left [h5+&]:pt-0"
  return onOpen ? (
    <button type="button" className={className} onClick={onOpen}>
      {body}
    </button>
  ) : (
    <div className={className}>{body}</div>
  )
}

/**
 * P3a 제안 링크 — 인플루언서가 보는 휴대폰 화면(스튜디오 01m I1과 같음 · 스크롤).
 * 상품을 누르면 같은 화면 안에서 상품 상세(P3m)가 열리고, 뒤로 가면 보던 자리로 돌아온다.
 * 지워졌거나 미진열인 상품은 눌리지 않는다.
 */
export default function LinkPreview(props: {
  content: ProposalContent
  /** 지금 진열 중인 상품 */
  displayedProductIds: Set<number>
}) {
  const { content, displayedProductIds } = props
  const [openItem, setOpenItem] = useState<ProposalItem | null>(null)
  const scrollRef = useRef<HTMLDivElement>(null)
  const savedTop = useRef(0)

  useLayoutEffect(() => {
    if (!openItem && scrollRef.current)
      scrollRef.current.scrollTop = savedTop.current
  }, [openItem])

  if (openItem) {
    return (
      <LinkProductDetail
        item={openItem}
        brandName={content.brand.brandName}
        onBack={() => setOpenItem(null)}
      />
    )
  }

  const items = content.items.filter(item => item.productId !== null)
  const due = replyDueDate(content)
  const reward = rewardRangeLabel(content)
  const hasSample = content.sampleType !== null && content.sampleType !== "NONE"
  const contact = [
    content.managerName,
    content.managerEmail,
    content.showManagerPhone ? content.managerPhone : null,
  ]
    .filter(Boolean)
    .join(" · ")

  return (
    <div className="flex h-full flex-col text-[13px] leading-[1.2] text-sz-n-900">
      <div ref={scrollRef} className="min-h-0 flex-1 overflow-y-auto">
        <div className="px-5 pt-[18px] pb-5">
          <div className="mb-3.5 flex items-center gap-2">
            <BrandAvatar src={content.brand.imageUrl} size={32} />
            <b className="text-[13.5px] font-semibold">
              {content.brand.brandName}
            </b>
          </div>
          <h4 className="m-0 text-[18px] leading-[1.35] font-bold">
            {influencerTitle(content)}
          </h4>
          <div className="mt-1.5 text-[14px] font-semibold tabular-nums text-sz-accent-500">
            {due ? `${mmdd(due)}까지 회신` : "마감 전까지 회신"}
          </div>
          {contact && (
            <div className="mt-1.5 text-[12.5px] text-sz-n-500">
              담당자 {contact}
            </div>
          )}
        </div>

        <Sec title="1 브랜드 소개">
          {content.brand.description.trim() && (
            <p className="m-0 text-[13px] leading-[1.8] whitespace-pre-line text-sz-n-700">
              {content.brand.description}
            </p>
          )}
          <Kv
            className="mt-3.5 first:mt-0"
            rows={[
              ["대표 실적", content.achievement],
              [
                "공식 채널",
                content.brand.siteUrl && <ChannelLink brand={content.brand} />,
              ],
            ]}
          />
        </Sec>

        <Sec title="2 상품 · 공구가">
          {items.length === 0 && (
            <p className="m-0 text-[13px] text-sz-n-500">
              아직 고른 상품이 없어요
            </p>
          )}
          {items.map(item => (
            <ProductRow
              key={item.productId}
              item={item}
              onOpen={
                displayedProductIds.has(item.productId!)
                  ? () => {
                      savedTop.current = scrollRef.current?.scrollTop ?? 0
                      setOpenItem(item)
                    }
                  : null
              }
            />
          ))}
          <Kv
            className="mt-3.5"
            rows={[
              ["가격 조건", LOWEST_PRICE_LINE],
              ["소비자 혜택", content.consumerBenefit],
            ]}
          />
        </Sec>

        <Sec title="3 진행 조건">
          <Kv
            rows={[
              [
                "판매 리워드",
                reward ? (
                  <>
                    <Point>1개당 {reward}</Point>
                    {content.negotiable && " · 협의 가능"}
                  </>
                ) : (
                  <Unfilled />
                ),
              ],
              [
                "원고료(고정 지급)",
                content.fixedFee === null ? (
                  <Unfilled />
                ) : content.fixedFee > 0 ? (
                  <>
                    <Point>{formatWon(content.fixedFee)}</Point> · 판매 리워드와
                    별도
                  </>
                ) : null,
              ],
              [
                "희망 공구 기간",
                content.periodText.trim() ? (
                  <>
                    <Point>{content.periodText}</Point>
                    {content.periodNegotiable && " · 조율 가능"}
                  </>
                ) : (
                  <Unfilled />
                ),
              ],
              [
                "샘플 제공",
                content.sampleType === null ? (
                  <Unfilled />
                ) : hasSample ? (
                  [SAMPLE_LABEL[content.sampleType], content.sampleComposition]
                    .filter(Boolean)
                    .join(" · ")
                ) : null,
              ],
              [
                "샘플 비용",
                !hasSample ? null : content.sampleFee === null ? (
                  <Unfilled />
                ) : content.sampleFee > 0 ? (
                  `${formatWon(content.sampleFee)} · 배송비 포함 · 브랜드에 직접 입금`
                ) : (
                  "무료"
                ),
              ],
              ["판매 방식", SALE_METHOD_LABEL[content.saleMethod]],
            ]}
          />
        </Sec>

        <Sec title="4 배송">
          <Kv
            rows={[
              ["배송비", content.shipping.feeLabel],
              [
                "발송 기한",
                dispatchLabel(content.shipping.dispatchBusinessDays),
              ],
              [
                "준비 물량",
                content.preparedQuantity
                  ? `${content.preparedQuantity.toLocaleString("ko-KR")}개`
                  : null,
              ],
            ]}
          />
        </Sec>

        {content.memo?.trim() && (
          <Sec title="5 비고">
            <p className="m-0 text-[13px] leading-[1.8] whitespace-pre-line text-sz-n-700">
              {content.memo}
            </p>
          </Sec>
        )}
      </div>
      <div className="flex shrink-0 gap-2 border-t border-sz-n-200 bg-white px-5 pt-3 pb-3.5">
        <span
          aria-hidden
          className="flex h-[52px] flex-1 items-center justify-center rounded-[12px] border border-sz-n-300 bg-white text-[16px] font-semibold"
        >
          거절
        </span>
        <span
          aria-hidden
          className="flex h-[52px] flex-1 items-center justify-center rounded-[12px] bg-sz-accent-500 text-[16px] font-semibold text-white"
        >
          수락
        </span>
      </div>
    </div>
  )
}
