import { ModalShell } from "@/common/components/ModalShell/ModalShell"
import { getApiErrorMessage } from "@/features/contracts/utils/apiError"
import PasswordConfirmModal from "@/features/settlement/components/modals/PasswordConfirmModal"
import {
  useGetVatReport,
  useGetWithholdingMonths,
  useGetWithholdingReport,
} from "@/features/settlement/hooks/useSettlementQueries"
import {
  PasswordConfirmRequiredError,
  settlementService,
} from "@/features/settlement/services/settlementService"
import { formatMonthDay, formatWon } from "@/features/settlement/utils/format"
import {
  lastClosedQuarter,
  salesByMethod,
  vatPeriodLabel,
} from "@/features/settlement/utils/taxReport"
import Btn from "@/features/contracts/components/shared/Btn"
import { SELECT_CLASS } from "@/features/contracts/components/shared/styles"
import { SELECT_CHEVRON_STYLE } from "@/features/contracts/constants/params"
import { cn } from "@/lib/utils"
import dayjs from "dayjs"
import "dayjs/locale/ko"
import { useEffect, useState, type ReactNode } from "react"
import { useSearchParams } from "react-router-dom"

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

type OpenModal =
  | { type: "WITHHOLDING"; month?: string }
  | { type: "PASSWORD"; month: string }
  | { type: "VAT" }
  | null

/** 정산 관리 목록 오른쪽 위 [원천세 신고 자료](W1 ~ W3) · [부가세 신고 자료](V1 · V2) */
export default function TaxReportButtons() {
  const [open, setOpen] = useState<OpenModal>(null)
  const close = () => setOpen(null)

  // 원천세 신고 기한 알림(22 N6)은 `?withholding=2026-12`로 온다 — 한 번 열고 주소에서 지운다
  const [searchParams, setSearchParams] = useSearchParams()
  const noticeMonth = searchParams.get("withholding")
  useEffect(() => {
    if (!noticeMonth) return
    setOpen({ type: "WITHHOLDING", month: noticeMonth })
    setSearchParams(
      previous => {
        const next = new URLSearchParams(previous)
        next.delete("withholding")
        return next
      },
      { replace: true }
    )
  }, [noticeMonth, setSearchParams])

  // 엑셀에 주민등록번호가 들어 있어 로그인 비밀번호를 다시 확인한다(W2)
  const handleConfirmPassword = async (month: string, password: string) => {
    let token: string
    try {
      token = await settlementService.confirmPassword(password)
    } catch (error) {
      return (
        getApiErrorMessage(error)?.replace(/\.$/, "") ??
        "비밀번호를 확인하지 못했어요. 잠시 뒤에 다시 시도해 주세요"
      )
    }
    try {
      await settlementService.downloadWithholdingReport(month, token)
    } catch (error) {
      // 그 밖의 실패는 서비스가 토스트로 알렸다
      return error instanceof PasswordConfirmRequiredError
        ? "비밀번호를 다시 확인해 주세요"
        : null
    }
    close()
    return null
  }

  return (
    <>
      <Btn variant="secondary" onClick={() => setOpen({ type: "WITHHOLDING" })}>
        원천세 신고 자료
      </Btn>
      <Btn variant="secondary" onClick={() => setOpen({ type: "VAT" })}>
        부가세 신고 자료
      </Btn>
      {open?.type === "WITHHOLDING" && (
        <WithholdingModal
          key={open.month}
          initialMonth={open.month}
          onClose={close}
          onNext={month => setOpen({ type: "PASSWORD", month })}
        />
      )}
      {open?.type === "PASSWORD" && (
        <PasswordConfirmModal
          description="엑셀에 인플루언서의 주민등록번호가 들어 있어요"
          submitLabel="엑셀 다운로드"
          onClose={close}
          onSubmit={password => handleConfirmPassword(open.month, password)}
        />
      )}
      {open?.type === "VAT" && <VatModal onClose={close} />}
    </>
  )
}

/** 표 자리의 한 줄 — 불러오는 중 · 실패 · 내역 없음 */
function Notice(props: { children: ReactNode }) {
  return <div className={EMPTY}>{props.children}</div>
}

const LOADING_TEXT = "불러오는 중이에요"
const ERROR_TEXT = "불러오지 못했어요. 잠시 뒤에 다시 열어 주세요"

/** W1 · W3 — 원천징수한 달만 고를 수 있다. 낼 세금 = 소득세 + 지방소득세 */
function WithholdingModal(props: {
  initialMonth?: string
  onClose: () => void
  onNext: (month: string) => void
}) {
  const months = useGetWithholdingMonths()
  const [selected, setSelected] = useState(props.initialMonth)
  const month =
    months.data?.find(item => item.month === selected)?.month ??
    months.data?.[0]?.month
  const { data, isPlaceholderData, isError } = useGetWithholdingReport(month)
  const report = isError ? undefined : data
  const isReady = !!report && !isPlaceholderData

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
          <Btn
            variant="primary"
            disabled={!isReady}
            onClick={() => month && props.onNext(month)}
          >
            엑셀 다운로드
          </Btn>
        </>
      }
    >
      {!months.data ? (
        <Notice>{months.isError ? ERROR_TEXT : LOADING_TEXT}</Notice>
      ) : months.data.length === 0 ? (
        <Notice>아직 원천징수한 리워드가 없어요</Notice>
      ) : (
        <>
          <div className={FIELD_LABEL}>지급한 달</div>
          <select
            aria-label="지급한 달"
            value={month}
            onChange={event => setSelected(event.target.value)}
            style={SELECT_CHEVRON_STYLE}
            className={cn(SELECT_CLASS, "mb-4 w-[220px]")}
          >
            {months.data.map(item => (
              <option key={item.month} value={item.month}>
                {dayjs(item.month).format("YYYY년 M월")}
              </option>
            ))}
          </select>
          {!report ? (
            <Notice>{isError ? ERROR_TEXT : LOADING_TEXT}</Notice>
          ) : (
            <>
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
                      <td className={TD}>{row.creatorName}</td>
                      <td className={cn(TD, "text-left")}>
                        {row.groupBuyTitle}
                      </td>
                      <td className={TD}>{formatMonthDay(row.paidDate)}</td>
                      <td className={TD}>{formatWon(row.rewardAmount)}</td>
                      <td className={TD}>{formatWon(row.incomeTaxAmount)}</td>
                      <td className={TD}>{formatWon(row.localTaxAmount)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
              <dl className="mt-5 grid grid-cols-[120px_1fr] gap-y-2 rounded-[8px] bg-sz-n-50 px-4 py-3.5 text-[13px] [&_dd]:m-0 [&_dd]:font-semibold [&_dd]:text-sz-n-900 [&_dt]:text-sz-n-600">
                <dt>인원</dt>
                <dd>{report.totals.peopleCount}명</dd>
                <dt>낼 세금</dt>
                <dd>{formatWon(report.totals.withholdingAmount)}</dd>
                <dt>신고 · 납부 기한</dt>
                <dd>
                  {dayjs(report.dueDate).locale("ko").format("YYYY.MM.DD (dd)")}
                </dd>
              </dl>
            </>
          )}
        </>
      )}
    </ModalShell>
  )
}

/** V1 · V2 — 매출은 구매확정된 날, 환불은 환불한 날의 기간에 넣는다. 받은 세금계산서는 없으면 숨긴다 */
function VatModal(props: { onClose: () => void }) {
  const [period, setPeriod] = useState(() => lastClosedQuarter())
  const [isDownloading, setIsDownloading] = useState(false)
  const { data, isPlaceholderData, isError } = useGetVatReport(period)
  const report = isError ? undefined : data
  const periods = data?.availablePeriods ?? [period]
  const sales = salesByMethod(report?.sales ?? [])

  const handleDownload = async () => {
    setIsDownloading(true)
    try {
      await settlementService.downloadVatReport(period)
      props.onClose()
    } catch {
      // 서비스가 토스트로 알렸다
      setIsDownloading(false)
    }
  }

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
          <Btn
            variant="primary"
            disabled={!report?.hasSales || isPlaceholderData || isDownloading}
            onClick={handleDownload}
          >
            엑셀 다운로드
          </Btn>
        </>
      }
    >
      <div className={FIELD_LABEL}>기간</div>
      <select
        aria-label="기간"
        value={period}
        onChange={event => setPeriod(event.target.value)}
        style={SELECT_CHEVRON_STYLE}
        className={cn(SELECT_CLASS, "w-[220px]")}
      >
        {periods.map(item => (
          <option key={item} value={item}>
            {vatPeriodLabel(item)}
          </option>
        ))}
      </select>
      {!report ? (
        <Notice>{isError ? ERROR_TEXT : LOADING_TEXT}</Notice>
      ) : !report.hasSales ? (
        <Notice>이 기간에는 판매한 내역이 없어요</Notice>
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
              {sales.rows.map(row => (
                <tr key={row.label}>
                  <td className={TD}>{row.label}</td>
                  <td className={TD}>{formatWon(row.confirmed)}</td>
                  <td className={TD}>{signedWon(-row.refunded)}</td>
                  <td className={TD}>
                    {signedWon(row.confirmed - row.refunded)}
                  </td>
                </tr>
              ))}
              <tr>
                <td className={TOTAL_TD}>합계</td>
                <td className={TOTAL_TD}>{formatWon(sales.total.confirmed)}</td>
                <td className={TOTAL_TD}>{signedWon(-sales.total.refunded)}</td>
                <td className={TOTAL_TD}>
                  {signedWon(report.salesTotal.totalAmount)}
                </td>
              </tr>
            </tbody>
          </table>
          {report.receivedInvoices.length > 0 && (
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
                  {report.receivedInvoices.map(row => (
                    <tr key={row.type}>
                      <td className={TD}>{row.label}</td>
                      <td className={TD}>{row.count}건</td>
                      <td className={TD}>
                        {signedWon(row.supplyAmount + row.vatAmount)}
                      </td>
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
