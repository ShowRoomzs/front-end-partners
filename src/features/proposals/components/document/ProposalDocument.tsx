import {
  LOWEST_PRICE_LINE,
  SALE_METHOD_LABEL,
  SAMPLE_LABEL,
} from "@/features/proposals/constants"
import ChannelLink from "@/features/proposals/components/ChannelLink"
import { PROPOSAL_DOCUMENT_CSS } from "@/features/proposals/components/document/documentCss"
import {
  discountRate,
  formatNumber,
  formatWon,
  namedOptions,
  optionPrice,
  rewardRangeLabel,
} from "@/features/proposals/utils/calc"
import { mmdd, replyDueDate, ymd } from "@/features/proposals/utils/period"
import {
  dispatchLabel,
  influencerTitle,
} from "@/features/proposals/utils/summary"
import type {
  ProposalContent,
  ProposalItem,
  ProposalItemOption,
} from "@/features/proposals/types"
import dayjs from "dayjs"
import type { ReactNode } from "react"

function Section(props: { no: number; title: string; children: ReactNode }) {
  return (
    <>
      <h2>
        <i>{props.no}</i>
        {props.title}
      </h2>
      {props.children}
    </>
  )
}

function Row(props: { label: string; children: ReactNode }) {
  return (
    <tr>
      <th>{props.label}</th>
      <td>{props.children}</td>
    </tr>
  )
}

/** 상품 한 묶음 — 사진 · 대표 옵션 줄 · 나머지 옵션 줄 · 상품 소개. 옵션이 하나뿐이면 「구성 단품」으로 적는다 */
function ItemRows(props: { item: ProposalItem }) {
  const { item } = props
  const options = namedOptions(item)
  const [main, ...others] = item.options
  const intro = item.introduction.trim()
  const composition = options.length === 1 ? options[0].optionName : null
  const hasBottom = !!intro || !!composition
  const discount = discountRate(item)
  const price = optionPrice(item, main?.extraPrice ?? 0)
  const reward = (option: ProposalItemOption | undefined) => {
    const value = option?.unitReward ?? null
    return value !== null ? formatNumber(value) : "—"
  }
  return (
    <tbody>
      <tr className={hasBottom || others.length > 0 ? "a" : "a one"}>
        <td className="im" rowSpan={1 + others.length + (hasBottom ? 1 : 0)}>
          <i>
            {item.imageUrl ? (
              <img src={item.imageUrl} alt="" />
            ) : (
              <>
                상품
                <br />
                이미지
              </>
            )}
          </i>
        </td>
        <td className="l">
          <b>{item.productName}</b>
          {options.length > 1 && main?.optionName && (
            <span className="on">{main.optionName}</span>
          )}
        </td>
        <td className="s">{formatNumber(item.regularPrice)}</td>
        <td className="g">{price !== null ? formatNumber(price) : "—"}</td>
        <td>{discount !== null ? `${discount}%` : "—"}</td>
        <td className="g">{reward(main)}</td>
      </tr>
      {others.map((option, index) => {
        const optionAmount = optionPrice(item, option.extraPrice)
        return (
          <tr
            key={option.variantId ?? index}
            className={!hasBottom && index === others.length - 1 ? "o z" : "o"}
          >
            <td className="l">{option.optionName}</td>
            <td />
            <td>{optionAmount !== null ? formatNumber(optionAmount) : "—"}</td>
            <td />
            <td className="g">{reward(option)}</td>
          </tr>
        )
      })}
      {hasBottom && (
        <tr className="b">
          <td className="l" colSpan={5}>
            {composition && <span className="op">구성 {composition}</span>}
            {intro && <p className="ds">{intro}</p>}
          </td>
        </tr>
      )}
    </tbody>
  )
}

/**
 * 제안서 문서(연결·소통 A15 「문서로 보기」) — 번호 섹션 1 ~ 5 + 「항목 | 내용」 표.
 * 비워 둔 선택 칸은 줄째로 빠지고, 비고가 없으면 5번이 없다. 제목은 상품으로 만든 이름이다(AK-77).
 */
export default function ProposalDocument(props: {
  content: ProposalContent
  /** 보낸 날(보낸 때 사본) */
  sentAt: string
  recipientName: string
  /** 함께 보낸 메시지 — 없으면 상자를 뺀다 */
  message?: string | null
}) {
  const { content, sentAt, recipientName, message } = props
  const due = replyDueDate(content, sentAt)
  const rewardRange = rewardRangeLabel(content)
  const hasSample = content.sampleType !== null && content.sampleType !== "NONE"
  const manager = [
    content.managerName,
    content.managerEmail,
    content.showManagerPhone ? content.managerPhone : null,
  ]
    .filter(Boolean)
    .join(" · ")

  return (
    <div className="pzd">
      <style>{PROPOSAL_DOCUMENT_CSS}</style>
      <div className="hd">
        <div className="br">
          <i>
            {content.brand.imageUrl ? (
              <img src={content.brand.imageUrl} alt="" />
            ) : (
              "로고"
            )}
          </i>
          <b>{content.brand.brandName}</b>
        </div>
        <span>공구 제안서</span>
      </div>
      <h1>{influencerTitle(content)}</h1>
      <table className="meta">
        <tbody>
          <tr>
            <th>받는 사람</th>
            <td>
              <b>{recipientName}</b> 님
            </td>
            <th>제안일</th>
            <td>{ymd(dayjs(sentAt))}</td>
          </tr>
          <tr>
            <th>담당자</th>
            <td>{manager}</td>
            <th>회신 기한</th>
            <td>
              <b className="ac">{due ? `${mmdd(due)}까지` : "마감 전까지"}</b>
            </td>
          </tr>
        </tbody>
      </table>
      {message && <p className="hi">{message}</p>}

      <Section no={1} title="브랜드 소개">
        <table className="kv">
          <tbody>
            {content.brand.description.trim() && (
              <Row label="소개">
                <span style={{ whiteSpace: "pre-line" }}>
                  {content.brand.description}
                </span>
              </Row>
            )}
            {content.achievement && (
              <Row label="대표 실적">{content.achievement}</Row>
            )}
            {content.brand.siteUrl && (
              <Row label="공식 채널">
                <ChannelLink brand={content.brand} />
              </Row>
            )}
          </tbody>
        </table>
      </Section>

      <Section no={2} title="상품 · 공구가">
        <table className="pt pm">
          <colgroup>
            <col className="im" />
            <col />
            <col style={{ width: "11%" }} />
            <col style={{ width: "12%" }} />
            <col style={{ width: "10%" }} />
            <col style={{ width: "17%" }} />
          </colgroup>
          <thead>
            <tr>
              <th className="l" colSpan={2}>
                상품
              </th>
              <th>정가</th>
              <th>공구가</th>
              <th>할인</th>
              <th>1개당 리워드</th>
            </tr>
          </thead>
          {content.items.map((item, index) => (
            <ItemRows key={item.productId ?? `row-${index}`} item={item} />
          ))}
        </table>
        <table className="kv">
          <tbody>
            <Row label="가격 조건">{LOWEST_PRICE_LINE}</Row>
            {content.consumerBenefit && (
              <Row label="소비자 혜택">{content.consumerBenefit}</Row>
            )}
          </tbody>
        </table>
      </Section>

      <Section no={3} title="진행 조건">
        <table className="kv">
          <tbody>
            {rewardRange && (
              <Row label="판매 리워드">
                <b className="ac">1개당 {rewardRange}</b>
                <span className="sub">
                  상품별 금액은 위 표
                  {content.negotiable ? " · 협의할 수 있어요" : ""}
                </span>
              </Row>
            )}
            {content.fixedFee ? (
              <Row label="원고료(고정 지급)">
                <b className="ac">{formatWon(content.fixedFee)}</b>
                <span className="sub">판매 리워드와 별도로 드려요</span>
              </Row>
            ) : null}
            {content.periodText && (
              <Row label="희망 공구 기간">
                <b>{content.periodText}</b>
                {content.periodNegotiable && (
                  <span className="sub">조율할 수 있어요</span>
                )}
              </Row>
            )}
            {content.sampleType && hasSample && (
              <Row label="샘플 제공">
                <b>{SAMPLE_LABEL[content.sampleType]}</b>
                {content.sampleComposition && (
                  <span className="sub">{content.sampleComposition}</span>
                )}
              </Row>
            )}
            {hasSample && content.sampleFee !== null && (
              <Row label="샘플 비용">
                {content.sampleFee > 0 ? (
                  <>
                    <b>{formatWon(content.sampleFee)}</b>
                    <span className="sub">
                      배송비 포함 · 브랜드에 직접 입금
                    </span>
                  </>
                ) : (
                  <b>무료</b>
                )}
              </Row>
            )}
            <Row label="판매 방식">
              <b>{SALE_METHOD_LABEL[content.saleMethod]}</b>
            </Row>
          </tbody>
        </table>
      </Section>

      <Section no={4} title="배송">
        <table className="kv">
          <tbody>
            <Row label="배송비">
              {content.shipping.feeLabel.replace(/^무료 · (.+)$/, "무료 ($1)")}
            </Row>
            {content.shipping.dispatchBusinessDays !== null && (
              <Row label="발송 기한">
                {dispatchLabel(content.shipping.dispatchBusinessDays)}
              </Row>
            )}
            {content.preparedQuantity ? (
              <Row label="준비 물량">
                {formatNumber(content.preparedQuantity)}개 (상품 합계)
              </Row>
            ) : null}
          </tbody>
        </table>
      </Section>

      {content.memo?.trim() && (
        <Section no={5} title="비고">
          <div className="bigo">{content.memo}</div>
        </Section>
      )}
      <ul className="nt">
        <li>제안서 내용은 외부에 공유하지 말아 주세요.</li>
        <li>
          조건은 협의 과정에서 바뀔 수 있으며, 최종 조건은 계약서로 확정돼요.
        </li>
      </ul>
    </div>
  )
}
