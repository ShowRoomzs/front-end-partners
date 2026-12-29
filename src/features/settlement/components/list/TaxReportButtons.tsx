import { ModalShell } from "@/common/components/ModalShell/ModalShell"
import { formatWon } from "@/features/settlement/utils/format"
import Btn from "@/features/contracts/components/shared/Btn"
import {
  INPUT_CLASS,
  SELECT_CLASS,
} from "@/features/contracts/components/shared/styles"
import { SELECT_CHEVRON_STYLE } from "@/features/contracts/constants/params"
import {
  VAT_REPORT_MOCK,
  WITHHOLDING_REPORT_MOCK,
} from "@/features/settlement/taxReport.devMock"
import { cn } from "@/lib/utils"
import { useState } from "react"

/**
 * 신고 자료를 내려 주는 API(AI-32 · AI-38)가 아직 없다 — 배포본은 누를 수 없고, 개발 모드에서만 목업으로 창을 연다.
 */
const TAX_REPORT_READY = import.meta.env.DEV

const TH =
  "border-b border-sz-n-200 py-1.5 text-right text-[12px] font-normal text-sz-n-600 first:text-left"
const TD =
  "border-b border-sz-n-100 py-[9px] text-right tabular-nums text-sz-n-900 first:text-left"
const TOTAL_TD =
  "border-t border-sz-n-300 py-[9px] text-right font-semibold tabular-nums text-sz-n-900 first:text-left"
const TABLE = "w-full border-collapse text-[13px]"
const EMPTY = "pb-10 pt-14 text-center text-[13px] text-sz-n-600"
const FIELD_LABEL = "mb-1.5 text-[12px] font-medium text-sz-n-600"
const SECTION = "mb-1.5 mt-5 text-[13px] font-semibold text-sz-n-900"

type OpenModal = "WITHHOLDING" | "PASSWORD" | "VAT" | null

/** 정산 관리 목록 오른쪽 위 [원천세 신고 자료](W1 ~ W3) · [부가세 신고 자료](V1 · V2) */
export default function TaxReportButtons() {
  const [open, setOpen] = useState<OpenModal>(null)
  const close = () => setOpen(null)
  const title = TAX_REPORT_READY ? undefined : "준비 중이에요"

  return (
    <>
      <Btn
        variant="secondary"
        disabled={!TAX_REPORT_READY}
        title={title}
        onClick={() => setOpen("WITHHOLDING")}
      >
        원천세 신고 자료
      </Btn>
      <Btn
        variant="secondary"
        disabled={!TAX_REPORT_READY}
        title={title}
        onClick={() => setOpen("VAT")}
      >
        부가세 신고 자료
      </Btn>
      {TAX_REPORT_READY && open === "WITHHOLDING" && (
        <WithholdingModal onClose={close} onNext={() => setOpen("PASSWORD")} />
      )}
      {TAX_REPORT_READY && open === "PASSWORD" && (
        <PasswordModal onClose={close} />
      )}
      {TAX_REPORT_READY && open === "VAT" && <VatModal onClose={close} />}
    </>
  )
}

/** W1 · W3 — 원천징수한 달만 고를 수 있다. 낼 세금 = 소득세 + 지방소득세 */
function WithholdingModal(props: { onClose: () => void; onNext: () => void }) {
  const months = WITHHOLDING_REPORT_MOCK
  const [month, setMonth] = useState(months[0]?.month ?? "")
  const report = months.find(item => item.month === month)
  const tax = report?.rows.reduce(
    (sum, row) => sum + row.incomeTax + row.localTax,
    0
  )

  return (
    <ModalShell
      isOpen
      title="원천세 신고 자료"
      width={640}
      onClose={props.onClose}
      footer={
        <>
          <Btn variant="secondary" onClick={props.onClose}>
            닫기
          </Btn>
          <Btn variant="primary" disabled={!report} onClick={props.onNext}>
            엑셀 다운로드
          </Btn>
        </>
      }
    >
      {!report ? (
        <div className={EMPTY}>아직 원천징수한 리워드가 없어요</div>
      ) : (
        <>
          <div className={FIELD_LABEL}>지급한 달</div>
          <select
            aria-label="지급한 달"
            value={month}
            onChange={event => setMonth(event.target.value)}
            style={SELECT_CHEVRON_STYLE}
            className={cn(SELECT_CLASS, "mb-4 w-[220px]")}
          >
            {months.map(item => (
              <option key={item.month} value={item.month}>
                {item.label}
              </option>
            ))}
          </select>
          <table className={TABLE}>
            <thead>
              <tr>
                <th className={TH}>인플루언서</th>
                <th className={cn(TH, "text-left")}>공구</th>
                <th className={TH}>지급일</th>
                <th className={TH}>리워드</th>
                <th className={TH}>소득세</th>
                <th className={TH}>지방소득세</th>
              </tr>
            </thead>
            <tbody>
              {report.rows.map(row => (
                <tr key={row.settlementNumber}>
                  <td className={TD}>{row.influencer}</td>
                  <td className={cn(TD, "text-left")}>{row.groupBuy}</td>
                  <td className={TD}>{row.paidDay}</td>
                  <td className={TD}>{formatWon(row.reward)}</td>
                  <td className={TD}>{formatWon(row.incomeTax)}</td>
                  <td className={TD}>{formatWon(row.localTax)}</td>
                </tr>
              ))}
            </tbody>
          </table>
          <dl className="mt-5 grid grid-cols-[120px_1fr] gap-y-2 rounded-[8px] bg-sz-n-50 px-4 py-3.5 text-[13px] [&_dd]:m-0 [&_dd]:font-semibold [&_dd]:text-sz-n-900 [&_dt]:text-sz-n-600">
            <dt>인원</dt>
            <dd>{report.peopleCount}명</dd>
            <dt>낼 세금</dt>
            <dd>{formatWon(tax ?? 0)}</dd>
            <dt>신고 · 납부 기한</dt>
            <dd>{report.dueLabel}</dd>
          </dl>
        </>
      )}
    </ModalShell>
  )
}

/** W2 — 엑셀에 주민등록번호가 들어 있어 로그인 비밀번호를 다시 확인한다 */
function PasswordModal(props: { onClose: () => void }) {
  const [password, setPassword] = useState("")
  return (
    <ModalShell
      isOpen
      title="비밀번호 확인"
      width={420}
      onClose={props.onClose}
      footer={
        <>
          <Btn variant="secondary" onClick={props.onClose}>
            닫기
          </Btn>
          <Btn
            variant="primary"
            disabled={password === ""}
            onClick={props.onClose}
          >
            엑셀 다운로드
          </Btn>
        </>
      }
    >
      <p className="m-0 mb-3.5 text-[13px] text-sz-n-700">
        엑셀에 인플루언서의 주민등록번호가 들어 있어요
      </p>
      <div className={FIELD_LABEL}>
        로그인 비밀번호<span className="text-sz-danger-text">*</span>
      </div>
      <input
        type="password"
        autoComplete="off"
        aria-label="로그인 비밀번호"
        value={password}
        onChange={event => setPassword(event.target.value)}
        className={cn(INPUT_CLASS, "w-full")}
      />
    </ModalShell>
  )
}

/** V1 · V2 — 매출은 구매확정된 날, 환불은 환불한 날의 기간에 넣는다. 받은 세금계산서는 없으면 숨긴다 */
function VatModal(props: { onClose: () => void }) {
  const periods = VAT_REPORT_MOCK
  const [key, setKey] = useState(periods[0].key)
  const report = periods.find(item => item.key === key) ?? periods[0]
  const total = report.sales.reduce(
    (sum, row) => ({
      confirmed: sum.confirmed + row.confirmed,
      refunded: sum.refunded + row.refunded,
    }),
    { confirmed: 0, refunded: 0 }
  )
  const isEmpty = report.sales.length === 0

  return (
    <ModalShell
      isOpen
      title="부가세 신고 자료"
      width={600}
      onClose={props.onClose}
      footer={
        <>
          <Btn variant="secondary" onClick={props.onClose}>
            닫기
          </Btn>
          <Btn variant="primary" disabled={isEmpty} onClick={props.onClose}>
            엑셀 다운로드
          </Btn>
        </>
      }
    >
      <div className={FIELD_LABEL}>기간</div>
      <select
        aria-label="기간"
        value={key}
        onChange={event => setKey(event.target.value)}
        style={SELECT_CHEVRON_STYLE}
        className={cn(SELECT_CLASS, "w-[220px]")}
      >
        {periods.map(item => (
          <option key={item.key} value={item.key}>
            {item.label}
          </option>
        ))}
      </select>
      {isEmpty ? (
        <div className={EMPTY}>이 기간에는 판매한 내역이 없어요</div>
      ) : (
        <>
          <div className={SECTION}>매출</div>
          <table className={TABLE}>
            <thead>
              <tr>
                <th className={TH}>결제수단</th>
                <th className={TH}>구매확정한 금액</th>
                <th className={TH}>확정 뒤 환불</th>
                <th className={TH}>매출</th>
              </tr>
            </thead>
            <tbody>
              {report.sales.map(row => (
                <tr key={row.method}>
                  <td className={TD}>{row.method}</td>
                  <td className={TD}>{formatWon(row.confirmed)}</td>
                  <td className={TD}>{signedWon(-row.refunded)}</td>
                  <td className={TD}>
                    {formatWon(row.confirmed - row.refunded)}
                  </td>
                </tr>
              ))}
              <tr>
                <td className={TOTAL_TD}>합계</td>
                <td className={TOTAL_TD}>{formatWon(total.confirmed)}</td>
                <td className={TOTAL_TD}>{signedWon(-total.refunded)}</td>
                <td className={TOTAL_TD}>
                  {formatWon(total.confirmed - total.refunded)}
                </td>
              </tr>
            </tbody>
          </table>
          {report.invoices.length > 0 && (
            <>
              <div className={SECTION}>받은 세금계산서</div>
              <table className={TABLE}>
                <thead>
                  <tr>
                    <th className={TH}>서류</th>
                    <th className={TH}>건수</th>
                    <th className={TH}>합계 금액</th>
                  </tr>
                </thead>
                <tbody>
                  {report.invoices.map(row => (
                    <tr key={row.name}>
                      <td className={TD}>{row.name}</td>
                      <td className={TD}>{row.count}건</td>
                      <td className={TD}>{signedWon(row.amount)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </>
          )}
        </>
      )}
    </ModalShell>
  )
}

const signedWon = (amount: number) =>
  amount < 0 ? `−${formatWon(-amount)}` : formatWon(Math.abs(amount))
