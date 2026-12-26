import {
  LOWEST_PRICE_LINE,
  PRICE_PUBLIC_DOC,
  PROPOSAL_LIMITS,
  PROPOSAL_LINK_BASE,
  SALES_METHOD,
  SAMPLE_LABEL,
} from "@/features/proposals/constants"
import { PROPOSAL_DOCUMENT_CSS } from "@/features/proposals/components/document/documentCss"
import {
  discountRate,
  expectedRewards,
  formatNumber,
  formatWon,
  hasOptionPrice,
  itemReward,
  optionSummary,
  rangeLabel,
  rewardRateRangeLabel,
} from "@/features/proposals/utils/calc"
import { dispatchLabel } from "@/features/proposals/utils/summary"
import {
  mmdd,
  periodLength,
  replyDueDate,
  ymd,
} from "@/features/proposals/utils/period"
import { buildSchedule } from "@/features/proposals/utils/schedule"
import type { ProposalContent } from "@/features/proposals/types"
import dayjs from "dayjs"
import type { ReactNode } from "react"

interface ProposalDocumentProps {
  content: ProposalContent
  /** 보낸 날(보낸 때 사본) — 없으면 오늘 보낸다고 보고 회신 기한을 셈 */
  sentAt?: string
  /** 받는 분 — 비우면 머리 줄에서 빠진다(미리보기에는 넣지 않음 · 12.16 대표) */
  recipientName?: string | null
  /** 보내기 창에서 쓴 메시지 — 머리 아래 강조 상자 */
  message?: string | null
  /** 전용 · 공용 링크 코드 — 회신 방법 QR · 주소 */
  linkCode?: string
  /** 인쇄 창 — 화면용 그림자 · 고정 폭 없이 */
  forPrint?: boolean
}

function Section(props: { no: number; title: string; children: ReactNode }) {
  return (
    <>
      <h2>
        <i>{String(props.no).padStart(2, "0")}</i>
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

/**
 * 제안서 문서(P3d 미리보기 · P3b PDF · 연결·소통 A15 「문서로 보기」) — 번호 섹션 + 「항목 | 내용」 표.
 *
 * - 비워 둔 선택 칸은 줄째로 빠진다 · 특장점을 쓴 상품만 「상품 소개」에 나온다
 * - **메모(8)는 넣지 않는다**(1220 프론트엔드용 2장 「메모(PDF에 안 들어감)」 · 요청서 AB절) — 회신 방법이 8번
 * - 「공구 기간 최저가」는 끌 수 없는 고정 줄(12.20 대표 · 계약서 제10조)
 * - 예상 리워드 = 상품마다 100개 팔았을 때의 예시 · 보장 금액 아님(AA-6)
 *
 * 화면에서는 A4 폭(595px) 한 장으로 이어 보여 주고, 실제 쪽 나눔은 인쇄(PDF로 저장)에서 정해진다.
 */
export default function ProposalDocument(props: ProposalDocumentProps) {
  const {
    content,
    sentAt,
    recipientName,
    message,
    linkCode = "XXXXX",
    forPrint = false,
  } = props
  const guide = content.contentGuide
  const days = periodLength(content)
  const due = replyDueDate(content, sentAt)
  const brandDescription = content.brand.description.slice(
    0,
    PROPOSAL_LIMITS.brandDescriptionInDocument
  )
  const introItems = content.items.filter(item =>
    item.highlights.some(line => line.trim())
  )
  const rateRange = rewardRateRangeLabel(content)
  const expected = expectedRewards(content)
  const expectedRange = rangeLabel(
    expected.map(entry => entry.amount),
    formatNumber
  )
  const schedule = buildSchedule(content, sentAt)
  const contents = [
    guide.feedCount ? `피드 ${guide.feedCount}` : null,
    guide.reelsCount ? `릴스 ${guide.reelsCount}` : null,
    guide.storyCount ? `스토리 ${guide.storyCount}` : null,
  ].filter(Boolean)
  const contact = [
    content.managerEmail,
    content.showManagerPhone ? content.managerPhone : null,
  ]
    .filter(Boolean)
    .join(" · ")

  const periodText =
    content.periodType === "DATES" && content.startDate && content.endDate
      ? `${ymd(content.startDate)} ~ ${
          dayjs(content.startDate).year() === dayjs(content.endDate).year()
            ? mmdd(content.endDate)
            : ymd(content.endDate)
        } (${days}일)`
      : content.periodType === "DAYS" && days
        ? `${days}일 · 날짜는 협의해요`
        : "—"

  return (
    <div className="pzd">
      {!forPrint && <style>{PROPOSAL_DOCUMENT_CSS}</style>}
      <div className="sheet">
        <main className="doc">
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
          <h1>{content.title || "제목 없음"}</h1>
          <table className="meta">
            <tbody>
              <tr>
                <th>받는 분</th>
                <td>
                  {recipientName ? (
                    <>
                      <b>{recipientName}</b> 님
                    </>
                  ) : (
                    "—"
                  )}
                </td>
                <th>제안일</th>
                <td>{ymd(sentAt ?? dayjs())}</td>
              </tr>
              <tr>
                <th>담당</th>
                <td>
                  {content.managerName} · {content.managerEmail}
                </td>
                <th>회신 기한</th>
                <td>
                  <b className="ac">{mmdd(due)}까지</b>
                </td>
              </tr>
            </tbody>
          </table>
          {message?.trim() && <p className="hi">{message.trim()}</p>}

          <Section no={1} title="브랜드 소개">
            <table className="kv">
              <tbody>
                {brandDescription && <Row label="소개">{brandDescription}</Row>}
                {content.achievement && (
                  <Row label="대표 실적">{content.achievement}</Row>
                )}
                {content.brand.siteUrl && (
                  <Row label="공식 채널">{content.brand.siteUrl}</Row>
                )}
              </tbody>
            </table>
          </Section>

          {introItems.length > 0 && (
            <Section no={2} title="상품 소개">
              <div>
                {introItems.map(item => (
                  <div className="pc" key={item.productId}>
                    <i>
                      {item.imageUrl ? (
                        <img src={item.imageUrl} alt="" />
                      ) : (
                        "상품 이미지"
                      )}
                    </i>
                    <div>
                      <b>{item.productName}</b>
                      <ul>
                        {item.highlights
                          .filter(line => line.trim())
                          .map((line, index) => (
                            <li key={index}>{line}</li>
                          ))}
                      </ul>
                    </div>
                  </div>
                ))}
              </div>
            </Section>
          )}

          <Section no={3} title="상품 · 공구가">
            <table className="pt">
              <colgroup>
                <col style={{ width: "41%" }} />
                <col style={{ width: "11%" }} />
                <col style={{ width: "12%" }} />
                <col style={{ width: "9%" }} />
                <col style={{ width: "11%" }} />
                <col style={{ width: "16%" }} />
              </colgroup>
              <thead>
                <tr>
                  <th className="l">상품</th>
                  <th>정가</th>
                  <th>공구가</th>
                  <th>할인</th>
                  <th>리워드율</th>
                  <th>1개당 리워드</th>
                </tr>
              </thead>
              <tbody>
                {content.items.map(item => {
                  const summary = optionSummary(item)
                  const discount = discountRate(item)
                  const reward = itemReward(item)
                  return (
                    <tr key={item.productId}>
                      <td className="l">
                        <b>{item.productName}</b>
                        {summary && <span className="op">구성 {summary}</span>}
                      </td>
                      <td className="s">{formatNumber(item.regularPrice)}</td>
                      <td className="g">
                        {item.groupBuyPrice !== null
                          ? formatNumber(item.groupBuyPrice)
                          : "—"}
                        {hasOptionPrice(item) && <sup>*</sup>}
                      </td>
                      <td>{discount !== null ? `${discount}%` : "—"}</td>
                      <td>
                        {item.rewardRate !== null ? `${item.rewardRate}%` : "—"}
                      </td>
                      <td className="g">
                        {reward !== null ? formatNumber(reward) : "—"}
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
            {content.items.some(hasOptionPrice) && (
              <p className="pnote">
                * 옵션마다 가격이 달라요. 표의 공구가는 기본 옵션 기준이에요.
              </p>
            )}
            {expectedRange && (
              <>
                <div className="exl">
                  <span>예상 리워드 · 상품마다 100개 팔면</span>
                  <b>{expectedRange}원</b>
                </div>
                <p className="pnote">
                  공구가 × 리워드율로 계산한 예시예요. 보장 금액이 아니에요.
                </p>
              </>
            )}
            <table className="kv">
              <tbody>
                <Row label="가격 조건">{LOWEST_PRICE_LINE}</Row>
                {content.consumerBenefit && (
                  <Row label="소비자 혜택">{content.consumerBenefit}</Row>
                )}
              </tbody>
            </table>
          </Section>

          <Section no={4} title="진행 조건">
            <table className="kv">
              <tbody>
                {rateRange && (
                  <Row label="리워드율">
                    <b className="ac">공구가의 {rateRange}</b>
                    <span className="sub">
                      상품별 리워드율은 위 표
                      {content.negotiable ? " · 협의할 수 있어요" : ""}
                    </span>
                  </Row>
                )}
                {content.fixedFee ? (
                  <Row label="고정 지급비">
                    <b className="ac">{formatWon(content.fixedFee)}</b>
                    <span className="sub">판매 리워드와 별도로 드려요</span>
                  </Row>
                ) : null}
                <Row label="공구 기간">
                  <b>{periodText}</b>
                  {content.periodNegotiable && (
                    <span className="sub">조율할 수 있어요</span>
                  )}
                </Row>
                {content.sampleType && (
                  <Row label="샘플">
                    <b>{SAMPLE_LABEL[content.sampleType]}</b>
                    {content.sampleType !== "NONE" &&
                      content.sampleComposition && (
                        <span className="sub">{content.sampleComposition}</span>
                      )}
                  </Row>
                )}
                <Row label="판매 방식">
                  <b>{SALES_METHOD.title}</b>
                  <span className="sub">{SALES_METHOD.detail}</span>
                </Row>
              </tbody>
            </table>
          </Section>

          <Section no={5} title="진행 일정(예정)">
            <table className="sc">
              <colgroup>
                <col style={{ width: "32%" }} />
                <col style={{ width: "30%" }} />
                <col style={{ width: "38%" }} />
              </colgroup>
              <thead>
                <tr>
                  <th>구분</th>
                  <th>일정</th>
                  <th>비고</th>
                </tr>
              </thead>
              <tbody>
                {schedule.map(row => (
                  <tr key={row.key}>
                    <td>{row.label}</td>
                    <td>
                      <b>
                        {row.key === "REPLY"
                          ? `${mmdd(due)}까지`
                          : (row.when ?? "—")}
                      </b>
                    </td>
                    <td>{row.note}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </Section>

          <Section no={6} title="콘텐츠 가이드">
            <table className="kv">
              <tbody>
                <Row label="콘텐츠 · 수량">
                  <b>{contents.join(" · ") || "—"}</b>
                </Row>
                {guide.retentionDays && (
                  <Row label="게시 유지">
                    공구 마감 뒤 {guide.retentionDays}일
                  </Row>
                )}
                {guide.emphasis && (
                  <Row label="강조할 점">{guide.emphasis}</Row>
                )}
                {guide.mustInclude && (
                  <Row label="꼭 넣어 주세요">{guide.mustInclude}</Row>
                )}
                <Row label="구매 링크">
                  스토리 링크 스티커 · 프로필 링크에 쇼룸 링크
                </Row>
                {guide.preReview && (
                  <Row label="초안 수정">
                    {guide.revisionCount
                      ? `초안 확인 뒤 수정 요청 ${guide.revisionCount}회`
                      : "초안 확인 뒤 수정 요청"}
                  </Row>
                )}
                {guide.avoidExpressions && (
                  <Row label="피해야 할 표현">{guide.avoidExpressions}</Row>
                )}
                <Row label="가격 공개">
                  {PRICE_PUBLIC_DOC[guide.pricePublic]}
                </Row>
                {guide.secondaryUse && (
                  <Row label="2차 활용">
                    {guide.secondaryUseMonths
                      ? `${guide.secondaryUseMonths}개월 · `
                      : ""}
                    브랜드 채널, 광고, 상세페이지
                  </Row>
                )}
                <Row label="광고 표기">게시물 첫 줄에 「유료광고 포함」</Row>
              </tbody>
            </table>
          </Section>

          <Section no={7} title="배송">
            <table className="kv">
              <tbody>
                <Row label="배송비">{content.shipping.feeLabel}</Row>
                {content.shipping.dispatchBusinessDays !== null && (
                  <Row label="발송 기한">
                    {dispatchLabel(content.shipping.dispatchBusinessDays)} (주말
                    · 공휴일 빼고)
                  </Row>
                )}
                {content.preparedQuantity ? (
                  <Row label="준비 수량">
                    {formatNumber(content.preparedQuantity)}개 (상품 합계)
                  </Row>
                ) : null}
              </tbody>
            </table>
          </Section>

          <Section no={8} title="회신 방법">
            <div className="ans">
              <div className="qr">
                QR
                <br />
                (보낼 때 생성)
              </div>
              <div className="tx">
                <b>QR 코드나 아래 링크에서 회신해 주세요</b>
                <div className="u">
                  {PROPOSAL_LINK_BASE}
                  {linkCode}
                </div>
                <p className="ct">
                  문의 {content.managerName} ({contact})
                </p>
              </div>
            </div>
            <ul className="nt">
              <li>제안서 내용은 외부에 공유하지 말아 주세요.</li>
              <li>
                조건은 협의 과정에서 바뀔 수 있으며, 최종 조건은 계약서로
                확정돼요.
              </li>
            </ul>
          </Section>
        </main>
        <div className="ft">
          <span>
            {content.brand.brandName} · {content.title}
          </span>
          <span>SHOWROOMZ</span>
        </div>
      </div>
    </div>
  )
}
