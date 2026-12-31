import BrandAvatar from "@/common/components/ProfileAvatar/BrandAvatar"
import {
  LOWEST_PRICE_LINE,
  PRICE_PUBLIC_DOC,
  SAMPLE_LABEL,
  SALES_METHOD,
} from "@/features/proposals/constants"
import {
  formatWon,
  hasOptionPrice,
  itemReward,
  optionSummary,
  rewardRateRangeLabel,
} from "@/features/proposals/utils/calc"
import { mmdd, replyDueDate } from "@/features/proposals/utils/period"
import { buildSchedule } from "@/features/proposals/utils/schedule"
import {
  dispatchLabel,
  proposalPeriodLabel,
} from "@/features/proposals/utils/summary"
import type { ProposalContent } from "@/features/proposals/types"
import type { ReactNode } from "react"

function Sec(props: { title: string; children: ReactNode }) {
  return (
    <section className="border-t-[6px] border-sz-n-100 px-4 py-3.5">
      <h5 className="m-0 mb-2 text-[13px] font-semibold">{props.title}</h5>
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

function Kv(props: { rows: Array<[string, ReactNode]> }) {
  return (
    <div className="grid grid-cols-[102px_1fr] gap-x-2.5 gap-y-1.5 text-[12px]">
      {props.rows
        .filter(([, value]) => value)
        .map(([label, value]) => (
          <div key={label} className="contents">
            <span className="text-sz-n-500">{label}</span>
            <b className="font-medium">{value}</b>
          </div>
        ))}
    </div>
  )
}

/**
 * P3a 제안 링크 — 로그인 없이 열리는 공개 화면(휴대폰 비율 390×844 · 스크롤).
 * 내용 · 순서는 문서와 같다(메모 제외) · 버튼 = [관심 없어요] / [신청하고 답하기].
 */
export default function LinkPreview(props: { content: ProposalContent }) {
  const { content } = props
  const guide = content.contentGuide
  const due = replyDueDate(content)
  const rate = rewardRateRangeLabel(content)
  return (
    <div className="flex h-full flex-col text-[13px] text-sz-n-900">
      <div className="flex-1 overflow-y-auto">
        <div className="px-4 pt-5 pb-4">
          <div className="mb-3 flex items-center gap-2">
            <BrandAvatar src={content.brand.imageUrl} size={32} />
            <b className="text-[13px] font-semibold">
              {content.brand.brandName}
            </b>
          </div>
          <h4 className="m-0 text-[17px] leading-[1.35] font-bold">
            {content.title || "제목 없음"}
          </h4>
          <div className="mt-1 text-[13.5px] font-semibold tabular-nums text-sz-accent-500">
            {mmdd(due)}까지 회신
          </div>
        </div>
        <Sec title="브랜드 소개">
          <p className="m-0 text-[12.5px] leading-[1.65] text-sz-n-700">
            {content.brand.description.slice(0, 300)}
          </p>
          <div className="mt-2">
            <Kv
              rows={[
                ["대표 실적", content.achievement],
                ["공식 채널", content.brand.siteUrl],
              ]}
            />
          </div>
        </Sec>
        {content.items.some(item => item.highlights.some(l => l.trim())) && (
          <Sec title="상품 소개">
            {content.items
              .filter(item => item.highlights.some(l => l.trim()))
              .map(item => (
                <div
                  key={item.productId}
                  className="flex gap-2.5 border-b border-sz-n-100 py-2 last:border-b-0"
                >
                  <i className="block size-14 shrink-0 rounded-[8px] bg-sz-n-200" />
                  <div>
                    <b className="block text-[12.5px] font-medium">
                      {item.productName}
                    </b>
                    <span className="text-[12px] text-sz-n-600">
                      {item.highlights.filter(l => l.trim()).join(" · ")}
                    </span>
                  </div>
                </div>
              ))}
          </Sec>
        )}
        <Sec title="상품 · 공구가">
          {content.items.map(item => {
            const reward = itemReward(item)
            const summary = optionSummary(item)
            return (
              <div
                key={item.productId}
                className="flex gap-2.5 border-b border-sz-n-100 py-2 last:border-b-0"
              >
                <i className="block size-14 shrink-0 rounded-[8px] bg-sz-n-200" />
                <div className="min-w-0">
                  <b className="block text-[12.5px] font-medium">
                    {item.productName}
                  </b>
                  {summary && (
                    <em className="block text-[11.5px] text-sz-n-500 not-italic">
                      구성 {summary}
                    </em>
                  )}
                  <span className="block text-[12px] tabular-nums text-sz-n-600">
                    정가 {formatWon(item.regularPrice)} · 공구가{" "}
                    {item.groupBuyPrice !== null
                      ? formatWon(item.groupBuyPrice)
                      : "—"}
                    {hasOptionPrice(item) ? "*" : ""}
                  </span>
                  <span className="block text-[12.5px] font-semibold tabular-nums text-sz-accent-500">
                    리워드 {item.rewardRate ?? "—"}% · 1개당{" "}
                    {reward !== null ? formatWon(reward) : "—"}
                  </span>
                </div>
              </div>
            )
          })}
          {content.items.some(hasOptionPrice) && (
            <div className="mt-2 text-[11px] text-sz-n-500">
              * 옵션마다 가격이 달라요. 공구가는 기본 옵션 기준이에요.
            </div>
          )}
          <div className="mt-2">
            <Kv
              rows={[
                ["가격 조건", LOWEST_PRICE_LINE],
                ["소비자 혜택", content.consumerBenefit],
              ]}
            />
          </div>
        </Sec>
        <Sec title="진행 조건">
          <Kv
            rows={[
              [
                "리워드율",
                rate ? (
                  <>
                    <Point>공구가의 {rate}</Point>
                    {content.negotiable && " · 협의 가능"}
                  </>
                ) : null,
              ],
              [
                "원고료(고정 지급)",
                content.fixedFee ? (
                  <>
                    <Point>{formatWon(content.fixedFee)}</Point> · 판매 리워드와
                    별도
                  </>
                ) : null,
              ],
              [
                "공구 기간",
                <>
                  <Point>{proposalPeriodLabel(content)}</Point>
                  {content.periodNegotiable && " · 조율 가능"}
                </>,
              ],
              [
                "샘플",
                content.sampleType
                  ? [
                      SAMPLE_LABEL[content.sampleType],
                      content.sampleComposition,
                    ]
                      .filter(Boolean)
                      .join(" · ")
                  : null,
              ],
              ["판매 방식", `${SALES_METHOD.title} · ${SALES_METHOD.detail}`],
            ]}
          />
        </Sec>
        <Sec title="진행 일정(예정)">
          <Kv
            rows={buildSchedule(content).map(row => [
              row.label,
              row.key === "REPLY" ? `${mmdd(due)}까지` : row.when,
            ])}
          />
        </Sec>
        <Sec title="콘텐츠 가이드">
          <Kv
            rows={[
              [
                "수량",
                [
                  guide.feedCount ? `피드 ${guide.feedCount}` : null,
                  guide.reelsCount ? `릴스 ${guide.reelsCount}` : null,
                  guide.storyCount ? `스토리 ${guide.storyCount}` : null,
                ]
                  .filter(Boolean)
                  .join(" · "),
              ],
              [
                "게시 유지",
                guide.retentionDays
                  ? `공구 종료 후 ${guide.retentionDays}일`
                  : null,
              ],
              ["강조할 점", guide.emphasis],
              ["꼭 넣을 것", guide.mustInclude],
              ["구매 링크", "스토리 링크 스티커 · 프로필 링크에 쇼룸 링크"],
              [
                "초안 수정",
                guide.preReview
                  ? `초안 확인 뒤 수정 요청${guide.revisionCount ? ` ${guide.revisionCount}회` : ""}`
                  : null,
              ],
              ["피할 표현", guide.avoidExpressions],
              ["가격 공개", PRICE_PUBLIC_DOC[guide.pricePublic]],
              [
                "2차 활용",
                guide.secondaryUse
                  ? `${guide.secondaryUseMonths ?? ""}개월 · 브랜드 채널, 광고, 상세페이지`
                  : null,
              ],
            ]}
          />
        </Sec>
        <Sec title="배송">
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
                  ? `${content.preparedQuantity.toLocaleString()}개`
                  : null,
              ],
            ]}
          />
        </Sec>
      </div>
      <div className="sticky bottom-0 border-t border-sz-n-200 bg-white">
        <div className="flex gap-2 px-4 pt-2.5 pb-2.5">
          <button
            type="button"
            disabled
            className="h-11 flex-1 rounded-[6px] border border-sz-n-300 bg-white text-[13px] text-sz-n-900"
          >
            관심 없어요
          </button>
          <button
            type="button"
            disabled
            className="h-11 flex-1 rounded-[6px] bg-sz-accent-500 text-[13px] font-medium text-white"
          >
            신청하고 답하기
          </button>
        </div>
        <div className="px-4 pb-3.5 text-center text-[12px] text-sz-n-600">
          이미 쇼룸 스튜디오를 쓰고 있나요?{" "}
          <span className="font-semibold text-sz-accent-600 underline underline-offset-2">
            로그인하고 답하기
          </span>
        </div>
      </div>
    </div>
  )
}
