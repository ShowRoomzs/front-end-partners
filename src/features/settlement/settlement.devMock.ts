import type { PageResponse } from "@/common/types/page"
import { MOCK_CASH_RECEIPT_DEADLINE } from "@/features/settlement/constants/serverGaps"
import type {
  SettlementCashReceipt,
  SettlementDetail,
  SettlementListItem,
  SettlementTaxDocument,
} from "@/features/settlement/types"
import { listView } from "@/features/settlement/utils/status"
import dayjs from "dayjs"
import utc from "dayjs/plugin/utc"

dayjs.extend(utc)

/*
  개발 모드 전용 목업(배포 번들에 들어가지 않는다 — settlementService가 `import.meta.env.DEV` 분기에서만 불러온다).
  서버가 아직 파트너 정산 상세에 내리지 않는 값만 채운다. 서버 값이 오면 그 값을 그대로 둔다.

  - 지급 실패 사유 · 시각(요청서 Y-14) — 어드민 응답의 `failReason` · `failedAt`이 파트너 응답에 아직 없다
  - 원천징수영수증 행(요청서 R-1) — 비사업자 인플루언서 정산의 `taxDocuments[]`에 `WITHHOLDING_RECEIPT`
  - 현금영수증 제출 기한 · 기한 지남(요청서 S-4 · `constants/serverGaps.ts`) — 상세 `cashReceipt.submitDueDate` ·
    `submitOverdue`, 목록 `cashReceipt`. 인플루언서 지급 시각(UTC)을 KST 날짜로 바꿔 5일을 더한다.
    실제 판정(재지급 시 다시 셈 · 한 번도 안 올린 건만 미제출)은 서버가 한다.
*/

const MOCK_FAIL_REASON = "예금주와 계좌가 맞지 않음"

/** 인플루언서 지급 행 보조 줄 「리워드 548,000 − 원천징수 18,084(3.3%)」에서 원천징수액을 읽는다 */
function withholdingFromNote(note: string | null | undefined) {
  const matched = /원천징수\s*([\d,]+)/.exec(note ?? "")
  return matched ? Number(matched[1].replace(/,/g, "")) : null
}

export function withDevMock(detail: SettlementDetail): SettlementDetail {
  const payouts =
    detail.payouts?.map(payout =>
      payout.payee === "BRAND" &&
      payout.status === "FAILED" &&
      payout.failReason == null
        ? {
            ...payout,
            failReason: MOCK_FAIL_REASON,
            failedAt: payout.failedAt ?? payout.dueDate,
          }
        : payout
    ) ?? null

  let taxDocuments = detail.taxDocuments
  const withholding = detail.influencerTax.evidenceType === "WITHHOLDING"
  if (
    taxDocuments &&
    withholding &&
    !taxDocuments.some(doc => doc.type === "WITHHOLDING_RECEIPT")
  ) {
    const creator = payouts?.find(payout => payout.payee === "CREATOR")
    const amount = withholdingFromNote(creator?.note) ?? 0
    const paid = creator?.status === "PAID"
    const receipt: SettlementTaxDocument = {
      documentId: -1,
      type: "WITHHOLDING_RECEIPT",
      typeLabel: "원천징수영수증",
      supplyAmount: 0,
      vatAmount: 0,
      totalAmount: amount,
      status: paid ? "ISSUED" : "PENDING_ISSUE",
      statusLabel: paid ? "발급 완료" : "지급 완료 뒤 발급",
      dueDate: null,
      issuedDate: paid ? (creator?.paidAt ?? null) : null,
      approvalNumber: null,
      // 내려받기 API(R-2)는 문서 번호가 있어야 해서 목업 행은 받을 수 없다
      downloadable: false,
    }
    taxDocuments = [...taxDocuments, receipt]
  }

  const creatorPaidAt =
    payouts?.find(payout => payout.payee === "CREATOR")?.paidAt ?? null
  const cashReceipt = MOCK_CASH_RECEIPT_DEADLINE
    ? withCashReceiptDeadline(detail.cashReceipt, creatorPaidAt)
    : detail.cashReceipt

  return { ...detail, payouts, taxDocuments, cashReceipt }
}

/** 서버 시각(UTC 순간 · `Z` 없으면 UTC로 읽는다) → KST 날짜 */
function kstDate(instant: string) {
  const hasZone = /(?:Z|[+-]\d{2}:?\d{2})$/.test(instant)
  const parsed = hasZone ? dayjs(instant).utc() : dayjs.utc(instant)
  return parsed.add(9, "hour").format("YYYY-MM-DD")
}

/**
 * 제출 기한 = 입금일 + 5일(입금 다음 날이 1일째 · 주말 · 공휴일 포함 · 10.14 → 10.19) ·
 * 기한 지남 = 발급 대기 ∧ 한 번도 안 올림 ∧ 오늘(KST) > 기한
 */
function withCashReceiptDeadline(
  receipt: SettlementCashReceipt | null,
  creatorPaidAt: string | null
): SettlementCashReceipt | null {
  if (!receipt || receipt.submitDueDate != null || !creatorPaidAt)
    return receipt
  const submitDueDate = dayjs(kstDate(creatorPaidAt))
    .add(5, "day")
    .format("YYYY-MM-DD")
  const today = kstDate(dayjs().toISOString())
  const submitOverdue =
    receipt.status === "PENDING_INPUT" &&
    !receipt.submittedAt &&
    today > submitDueDate
  return { ...receipt, submitDueDate, submitOverdue }
}

/**
 * 목록 「지급(예정)일」 칸(L4) — 목록 응답에는 증빙 유형이 없어, 브랜드 몫이 나간 행만 상세를 읽어(GET)
 * 현금영수증 요약을 붙인다. 개발 모드에서만 하는 추가 조회다.
 */
export async function withListDevMock(
  page: PageResponse<SettlementListItem>,
  getDetail: (settlementId: number) => Promise<SettlementDetail>
): Promise<PageResponse<SettlementListItem>> {
  if (!MOCK_CASH_RECEIPT_DEADLINE) return page
  const content = await Promise.all(
    page.content.map(async row => {
      if (row.cashReceipt !== undefined || listView(row) !== "PAID") return row
      try {
        const receipt = (await getDetail(row.settlementId)).cashReceipt
        return {
          ...row,
          cashReceipt: receipt && {
            status: receipt.status,
            submitDueDate: receipt.submitDueDate ?? null,
            submitOverdue: receipt.submitOverdue ?? false,
            autoConfirmAt: receipt.autoConfirmAt,
          },
        }
      } catch {
        return row
      }
    })
  )
  return { ...page, content }
}
