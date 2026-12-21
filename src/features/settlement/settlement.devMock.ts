import type {
  SettlementDetail,
  SettlementTaxDocument,
} from "@/features/settlement/types"

/*
  개발 모드 전용 목업(배포 번들에 들어가지 않는다 — settlementService가 `import.meta.env.DEV` 분기에서만 불러온다).
  서버가 아직 파트너 정산 상세에 내리지 않는 값만 채운다. 서버 값이 오면 그 값을 그대로 둔다.

  - 지급 실패 사유 · 시각(요청서 Y-14) — 어드민 응답의 `failReason` · `failedAt`이 파트너 응답에 아직 없다
  - 원천징수영수증 행(요청서 R-1) — 비사업자 인플루언서 정산의 `taxDocuments[]`에 `WITHHOLDING_RECEIPT`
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

  return { ...detail, payouts, taxDocuments }
}
