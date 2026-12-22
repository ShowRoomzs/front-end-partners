/*
  현금영수증 제출 기한 · 미제출(요청서 S-4 · 12-22 대표 결정 · 시안 13 rev.17 D6c · D6d · L4) —
  서버 확인(back-end origin/main 835c5a2e · origin/feat/add e5b3b2c5, 12-22): `SellerSettlementDto.CashReceipt`와
  `ListItem`에 제출 기한 · 기한 지남 값이 없다.

  S-4 「응답 값」은 서버가 기한(날짜)과 기한 지남 여부를 내려준다고 정했다 — 재지급 시 다시 세는 규칙(①)과
  「한 번도 올리지 않은 건」 판정(③)이 서버 기록에 달려 있어 화면이 지급일로 셈하지 않는다.
  서버가 내리기 전까지는:
  - 배포본: 값이 없으니 지금 화면 그대로(D6c · D6d · L4 「미제출」을 그리지 않는다)
  - DEV: `settlement.devMock.ts`가 인플루언서 지급일 + 5일로 값을 채워 새 화면을 볼 수 있게 한다
  TODO(S-4): 서버가 `cashReceipt.submitDueDate` · `cashReceipt.submitOverdue`(상세 · 목록)를 내리면 true로 바꾼다
  — DEV 목업이 꺼지고 서버 값만 쓴다.
*/

/** 서버가 현금영수증 제출 기한 · 기한 지남 값을 내려주는가 */
export const CASH_RECEIPT_DEADLINE_SERVER_FIELDS = false

/** DEV에서 제출 기한 · 미제출 값을 목업으로 채우는가 */
export const MOCK_CASH_RECEIPT_DEADLINE =
  import.meta.env.DEV && !CASH_RECEIPT_DEADLINE_SERVER_FIELDS
