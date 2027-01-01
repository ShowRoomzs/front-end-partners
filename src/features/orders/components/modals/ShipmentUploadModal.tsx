import Btn from "@/features/contracts/components/shared/Btn"
import {
  B,
  GbModal,
  MSum,
  MSumRow,
  MWarn,
} from "@/features/groupBuy/components/shared/GbParts"
import { ActBtn } from "@/features/orders/components/shared/OrderParts"
import {
  carrierLabelOf,
  SHIPMENT_UPLOAD_MAX_ROWS,
} from "@/features/orders/constants/params"
import { useParseShipments } from "@/features/orders/hooks/useOrderMutations"
import { useGetShipmentTemplateCount } from "@/features/orders/hooks/useOrderQueries"
import { orderService, saveFile } from "@/features/orders/services/orderService"
import type { ShipmentParseResponse } from "@/features/orders/types"
import { formatNumber } from "@/features/orders/utils/view"
import { cn } from "@/lib/utils"
import { useRef, useState, type ReactNode } from "react"

type ParsedRow = ShipmentParseResponse["rows"][number]

/**
 * E2 → E3 송장 일괄 업로드.
 *
 * 검증 결과의 [N건 목록에 채우기]는 **상태를 바꾸지 않고 셀만 채운다**(rev.5) — 브랜드가 눈으로 확인한 뒤
 * 목록의 [N건 송장 등록]으로 확정한다. 수기 입력과 같은 확정 지점을 공유하고, 잘못 올린 파일을 되돌릴
 * 구간이 생긴다. 오류가 있어도 정상 행은 채운다(부분 성공).
 */
export default function ShipmentUploadModal(props: {
  onClose: () => void
  onFill: (result: ShipmentParseResponse) => void
}) {
  const { onClose, onFill } = props
  const inputRef = useRef<HTMLInputElement>(null)
  const [isDragging, setIsDragging] = useState(false)
  const [file, setFile] = useState<File | null>(null)
  const [result, setResult] = useState<ShipmentParseResponse | null>(null)
  const parse = useParseShipments()
  const { data: count } = useGetShipmentTemplateCount()
  const isEmpty = count?.itemCount === 0

  // 고르면 바로 검사한다 — [업로드]를 따로 누르지 않는다(10b E2)
  const pickFile = (picked: File | undefined) => {
    if (!picked) {
      return
    }
    setFile(picked)
    parse.mutate(picked, { onSuccess: setResult })
  }

  if (result && file) {
    return (
      <UploadResult
        fileName={file.name}
        result={result}
        onClose={onClose}
        onFill={() => onFill(result)}
      />
    )
  }

  return (
    <GbModal
      title="송장을 일괄 등록할까요?"
      width={520}
      onClose={onClose}
      footer={
        <Btn variant="ghost" onClick={onClose}>
          닫기
        </Btn>
      }
    >
      <div
        className={cn(
          "flex flex-col gap-2.5 rounded-[8px]",
          isDragging && "outline-2 outline-offset-4 outline-sz-accent-500"
        )}
        onDragOver={event => {
          event.preventDefault()
          setIsDragging(true)
        }}
        onDragLeave={() => setIsDragging(false)}
        onDrop={event => {
          event.preventDefault()
          setIsDragging(false)
          pickFile(event.dataTransfer.files[0])
        }}
      >
        <UploadStep
          number={1}
          title="엑셀 다운로드"
          action={
            <Btn
              variant="secondary"
              disabled={isEmpty}
              onClick={() =>
                orderService
                  .downloadShipmentTemplate()
                  .then(saveFile)
                  .catch(() => undefined)
              }
            >
              엑셀 다운로드
            </Btn>
          }
        >
          {isEmpty
            ? "지금 보낼 상품이 없어요"
            : count
              ? `보낼 상품 ${formatNumber(count.itemCount)}개가 적혀 있어요${
                  count.includedCount < count.itemCount
                    ? ` · 이 파일에는 먼저 보낼 ${formatNumber(count.includedCount)}개`
                    : ""
                }`
              : "보낼 상품이 적혀 있어요"}
        </UploadStep>
        <UploadStep number={2} title="택배사 · 송장번호 채우기">
          같이 보내는 상품은 같은 송장번호를 넣어요
        </UploadStep>
        <UploadStep
          number={3}
          title="채운 엑셀 올리기"
          action={
            <Btn
              variant="primary"
              isLoading={parse.isPending}
              onClick={() => inputRef.current?.click()}
            >
              파일 선택
            </Btn>
          }
        >
          xlsx · 최대 {formatNumber(SHIPMENT_UPLOAD_MAX_ROWS)}행
        </UploadStep>
      </div>
      <input
        ref={inputRef}
        type="file"
        accept=".xlsx,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
        className="hidden"
        onChange={event => {
          pickFile(event.target.files?.[0])
          event.target.value = ""
        }}
      />
    </GbModal>
  )
}

/** 시안 `.stp` — 번호 · 할 일 · 버튼 */
function UploadStep(props: {
  number: number
  title: string
  children: ReactNode
  action?: ReactNode
}) {
  const { number, title, children, action } = props
  return (
    <div className="flex items-center gap-3.5 rounded-[8px] border border-sz-n-200 px-[18px] py-4">
      <span className="flex size-6 shrink-0 items-center justify-center rounded-full bg-sz-n-100 text-[12px] font-semibold text-sz-n-700">
        {number}
      </span>
      <span className="min-w-0 flex-1">
        <b className="block text-[13px] font-semibold leading-[17px] text-sz-n-900">
          {title}
        </b>
        <span className="mt-[3px] block text-[12px] leading-[17px] text-sz-n-500">
          {children}
        </span>
      </span>
      {action}
    </div>
  )
}

/** E3 검증 결과 — 건수를 박은 버튼 라벨이 부분 반영임을, 「채우기」가 상태 불변임을 스스로 말한다 */
function UploadResult(props: {
  fileName: string
  result: ShipmentParseResponse
  onClose: () => void
  onFill: () => void
}) {
  const { fileName, result, onClose, onFill } = props
  const errors = result.rows.filter(row => !row.valid)
  const valid = result.rows.filter(row => row.valid)
  const invoicesByOrder = new Map<number, Set<string>>()
  valid.forEach(row => {
    if (row.deliveryGroupId === null) return
    const invoices = invoicesByOrder.get(row.deliveryGroupId) ?? new Set()
    invoices.add(`${row.carrier}:${row.trackingNumber}`)
    invoicesByOrder.set(row.deliveryGroupId, invoices)
  })
  const splitCount = [...invoicesByOrder.values()].filter(
    invoices => invoices.size > 1
  ).length
  return (
    <GbModal
      title="업로드 결과를 확인해 주세요"
      width={560}
      onClose={onClose}
      footer={
        <>
          <Btn variant="ghost" onClick={onClose}>
            닫기
          </Btn>
          <Btn
            variant="primary"
            disabled={result.validRows === 0}
            onClick={onFill}
          >
            {invoicesByOrder.size}건 목록에 채우기
          </Btn>
        </>
      }
    >
      <MSum>
        <MSumRow label="파일">{fileName}</MSumRow>
        <MSumRow label="총 행">
          {formatNumber(result.totalRows + result.skippedBlankRows)}행
        </MSumRow>
      </MSum>

      <div className="overflow-hidden rounded-[6px] border border-sz-n-200">
        <ResultRow tone="ok" count={result.validRows}>
          <B className="text-sz-n-900">송장 {result.validRows}개</B> · 목록에
          채워져요
        </ResultRow>
        {splitCount > 0 && (
          <div className="border-b border-sz-n-100 py-[11px] pl-[34px] pr-[13px] text-[11px] text-sz-n-600 last:border-b-0">
            상품별로 나눠 보내는 주문 {splitCount}건
          </div>
        )}
        {result.skippedBlankRows > 0 && (
          <ResultRow tone="skip" count={result.skippedBlankRows}>
            <B className="text-sz-n-900">빈 줄 {result.skippedBlankRows}개</B> ·
            건너뛰었어요
          </ResultRow>
        )}
        {errors.length > 0 && (
          <ResultRow tone="error" count={errors.length}>
            <B className="text-sz-n-900">제외 {errors.length}행</B> · 아래
            사유를 확인해 주세요
          </ResultRow>
        )}
      </div>

      {errors.length > 0 && (
        <div className="mt-2 rounded-[6px] border border-[#F0DADA] bg-[#FEF7F7] p-3">
          <div className="max-h-[180px] overflow-y-auto">
            {groupErrors(errors).map(({ row, rowNumbers }) => (
              <div
                key={row.rowNumber}
                className="flex gap-2 py-1 text-[11px] leading-[1.6] text-sz-n-700"
              >
                <span className="w-[78px] shrink-0 tabular-nums text-sz-n-500">
                  {rowNumbers.join(" · ")}행
                </span>
                <span>
                  {row.orderNumber && (
                    <>
                      <B>{row.productOrderNumber ?? row.orderNumber}</B> ·{" "}
                    </>
                  )}
                  {row.message}
                </span>
              </div>
            ))}
          </div>
          <div className="mt-2">
            <ActBtn onClick={() => downloadErrorRows(errors, fileName)}>
              오류 건만 엑셀 다운로드
            </ActBtn>
          </div>
        </div>
      )}

      <MWarn>
        목록에서 값을 확인한 뒤 <B className="text-sz-n-900">[송장 등록]</B>을
        눌러야 배송중으로 바뀌어요.
      </MWarn>
    </GbModal>
  )
}

/** 같은 주문 · 같은 사유는 한 줄로 — 「5 · 6행」(10b E3s) */
function groupErrors(rows: Array<ParsedRow>) {
  const groups = new Map<
    string,
    { row: ParsedRow; rowNumbers: Array<number> }
  >()
  rows.forEach(row => {
    const key = `${row.productOrderNumber ?? row.orderNumber ?? row.rowNumber}:${row.message}`
    const group = groups.get(key)
    if (group) {
      group.rowNumbers.push(row.rowNumber)
    } else {
      groups.set(key, { row, rowNumbers: [row.rowNumber] })
    }
  })
  return [...groups.values()]
}

const RESULT_TONE = {
  ok: { mark: "✓", className: "bg-sz-success-bg text-sz-success-text" },
  skip: { mark: "–", className: "bg-sz-n-100 text-sz-n-500" },
  error: { mark: "✕", className: "bg-sz-danger-bg text-sz-danger-text" },
} as const

/** 시안 `.vrow` — 결과 한 줄(표시 · 글 · 개수) */
export function ResultRow(props: {
  tone: keyof typeof RESULT_TONE
  count: ReactNode
  children: ReactNode
}) {
  const { tone, count, children } = props
  return (
    <div
      className={cn(
        "flex items-center gap-[9px] border-b border-sz-n-100 px-[13px] py-[11px] text-[12px] last:border-b-0",
        tone === "error" && "bg-[#FEF7F7]"
      )}
    >
      <span
        aria-hidden
        className={cn(
          "flex size-[18px] shrink-0 items-center justify-center rounded-full text-[10px] font-bold",
          RESULT_TONE[tone].className
        )}
      >
        {RESULT_TONE[tone].mark}
      </span>
      <span className="flex-1">{children}</span>
      <span className="text-[11px] tabular-nums text-sz-n-500">{count}</span>
    </div>
  )
}

/**
 * 오류 건만 다운로드 — 엑셀이 바로 여는 CSV(UTF-8 BOM)로 만든다. 고쳐서 같은 양식으로 다시 올릴 수
 * 있게 업로드 양식의 열(주문번호 · 택배사 · 송장번호)을 앞에 두고 사유를 붙인다.
 */
function downloadErrorRows(rows: Array<ParsedRow>, fileName: string) {
  const escape = (value: string) =>
    /[",\n]/.test(value) ? `"${value.replace(/"/g, '""')}"` : value
  const lines = [
    ["행", "주문번호", "택배사", "송장번호", "사유"],
    ...rows.map(row => [
      String(row.rowNumber),
      row.productOrderNumber ?? row.orderNumber ?? "",
      // 코드(CJ)가 아니라 양식에 적는 이름(CJ대한통운)으로 — 고쳐서 그대로 다시 올린다
      carrierLabelOf(row.carrier),
      row.trackingNumber ?? "",
      row.message ?? "",
    ]),
  ].map(cells => cells.map(escape).join(","))
  // 앞의 BOM이 있어야 엑셀이 UTF-8로 읽는다(없으면 한글이 깨진다)
  const blob = new Blob([String.fromCharCode(0xfeff), lines.join("\r\n")], {
    type: "text/csv;charset=utf-8",
  })
  const baseName = fileName.replace(/\.[^.]+$/, "")
  saveFile({ blob, filename: `${baseName}_오류.csv` })
}
