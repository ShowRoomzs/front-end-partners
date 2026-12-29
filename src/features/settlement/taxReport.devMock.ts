/*
  원천세 · 부가세 신고 자료 목업(시안 13 W1 · V1) — 개발 모드에서만 화면에 쓰인다.
  서버 API(AI-32 · AI-38)가 생기면 이 파일을 지우고 응답으로 바꾼다. 배포본 번들에는 빈 값만 들어간다.
*/

interface WithholdingMonth {
  month: string
  label: string
  peopleCount: number
  dueLabel: string
  rows: Array<{
    settlementNumber: string
    influencer: string
    groupBuy: string
    paidDay: string
    reward: number
    incomeTax: number
    localTax: number
  }>
}

interface VatPeriod {
  key: string
  label: string
  sales: Array<{ method: string; confirmed: number; refunded: number }>
  invoices: Array<{ name: string; count: number; amount: number }>
}

export const WITHHOLDING_REPORT_MOCK: Array<WithholdingMonth> = import.meta.env
  .DEV
  ? [
      {
        month: "2026-06",
        label: "2026년 6월",
        peopleCount: 1,
        dueLabel: "2026.07.10 (금)",
        rows: [
          {
            settlementNumber: "STL-2606-001",
            influencer: "데일리뷰티랩",
            groupBuy: "수분 앰플 공구",
            paidDay: "06.29",
            reward: 543000,
            incomeTax: 10860,
            localTax: 1086,
          },
        ],
      },
    ]
  : []

export const VAT_REPORT_MOCK: Array<VatPeriod> = import.meta.env.DEV
  ? [
      {
        key: "2026-Q3",
        label: "2026년 7 ~ 9월",
        sales: [
          { method: "신용 · 체크카드", confirmed: 8800000, refunded: 30000 },
          { method: "간편결제", confirmed: 4560000, refunded: 0 },
        ],
        invoices: [
          { name: "SHOWROOMZ 세금계산서", count: 2, amount: 232200 },
          { name: "수정세금계산서", count: 1, amount: -900 },
          { name: "인플루언서 세금계산서", count: 1, amount: 412000 },
        ],
      },
      { key: "2026-Q1", label: "2026년 1 ~ 3월", sales: [], invoices: [] },
    ]
  : []
