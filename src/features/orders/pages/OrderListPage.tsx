import {
  businessDaysText,
  usePolicyValues,
} from "@/common/hooks/usePolicyValues"
import { confirm } from "@/common/components/ConfirmModal/confirm"
import ListViewWrapper from "@/common/components/ListViewWrapper/ListViewWrapper"
import Notice, { type NoticeTone } from "@/common/components/Notice/Notice"
import Pagination from "@/common/components/Pagination/Pagination"
import { useDetailParam } from "@/common/hooks/useDetailParam"
import { usePaginationInfo } from "@/common/hooks/usePaginationInfo"
import { useParams } from "@/common/hooks/useParams"
import { SELECT_QUERY_CLASS } from "@/common/constants/selectStyle"
import Btn from "@/features/contracts/components/shared/Btn"
import { B } from "@/features/groupBuy/components/shared/GbParts"
import OrderDetailModal from "@/features/orders/components/detail/OrderDetailModal"
import {
  OrderEmptyState,
  OrderQueryForm,
  OrderStatusTabs,
} from "@/features/orders/components/list/OrderListParts"
import OrderTable, {
  type OrderTableContext,
} from "@/features/orders/components/list/OrderTable"
import SalesHeader from "@/features/orders/components/list/SalesHeader"
import {
  DirectCancelModal,
  PrepareStartModal,
  type DirectCancelTarget,
} from "@/features/orders/components/modals/OrderActionModals"
import PurchaseOrderModal, {
  type PurchaseOrderTarget,
} from "@/features/orders/components/modals/PurchaseOrderModal"
import ShipmentDoneModal, {
  type UploadDone,
} from "@/features/orders/components/modals/ShipmentDoneModal"
import ShipmentUploadModal from "@/features/orders/components/modals/ShipmentUploadModal"
import {
  ActBtn,
  SelectSm,
} from "@/features/orders/components/shared/OrderParts"
import {
  CARRIERS,
  defaultSortOf,
  hasShipDueSort,
  ORDER_INITIAL_PARAMS,
  ORDER_PAGE_SIZES,
  SORT_LABELS,
} from "@/features/orders/constants/params"
import {
  useDirectCancel,
  useDownloadPurchaseOrder,
  usePrepareStart,
  useRegisterShipments,
  useUpdateListShipment,
} from "@/features/orders/hooks/useOrderMutations"
import {
  useGetOrderList,
  useGetOrderSummary,
  useGetSentShipments,
} from "@/features/orders/hooks/useOrderQueries"
import {
  errorMessageOf,
  saveFile,
} from "@/features/orders/services/orderService"
import type {
  BatchActionResponse,
  DeliveryCarrier,
  InvoiceDraft,
  InvoiceLine,
  OrderListItem,
  OrderListParams,
  OrderShipment,
  OrderSortType,
  OrderTab,
  ShipmentParseResponse,
  ShipmentRow,
} from "@/features/orders/types"
import {
  formatRangeCompact,
  invoiceErrorText,
  isInvoiceLocked,
  sameInvoiceText,
  toQueryParams,
} from "@/features/orders/utils/view"
import {
  EMPTY_INVOICE,
  hasInvoiceValue,
  isDraftEmpty,
  isInvoiceFilled,
  linesAfterRegister,
  patchInvoice,
  segmentsOf,
  slotsOf,
  toggleSameInvoice,
  toLines,
  toShipmentRows,
  unsentCancelSummary,
} from "@/features/orders/utils/invoiceDraft"
import { cn } from "@/lib/utils"
import {
  useCallback,
  useEffect,
  useMemo,
  useState,
  type ComponentProps,
  type ReactNode,
} from "react"
import toast from "@/common/lib/toast"

interface ResultBanner {
  /** plain — 배경 없이 검정 글(송장 등록 결과 10b A2g) */
  tone: NoticeTone | "plain"
  content: ReactNode
  /** 결과를 확인하러 갈 탭 — 「배송중 탭에서 확인」 */
  goTo?: { tab: OrderTab; label: string }
}

/** 목록 행 → 브랜드 취소 대상 요약(한 건일 때만 주문을 짚는다) — 일부만 보낸 주문은 남은 상품만 취소된다 */
function toCancelTarget(
  rows: Array<OrderListItem>,
  sentShipments: Map<number, Array<OrderShipment>>
): DirectCancelTarget {
  const [only] = rows
  const ids = rows.map(row => row.deliveryGroupId)
  if (rows.length !== 1) return { ids }
  const shipments = sentShipments.get(only.deliveryGroupId) ?? []
  const base = {
    orderNumber: only.orderNumber,
    recipientName: only.recipientName,
  }
  return {
    ids,
    single:
      shipments.length > 0
        ? { ...base, ...unsentCancelSummary({ ...only, shipments }) }
        : {
            ...base,
            productSummary: only.productSummary ?? "—",
            totalQuantity: only.totalQuantity,
            refundAmount: only.paidAmount,
          },
  }
}

/**
 * 엑셀 한 주문의 줄들 → 송장들. 서버는 상품주문번호로 적은 줄을 상품마다 하나씩 준다.
 * 같은 송장은 합치고, 「남은 상품 전부」 줄은 맨 뒤로 보낸다(앞에서 보내면 상품별 줄이 이미 보낸 상품이 된다).
 */
function toInvoiceLines(parsed: ShipmentParseResponse["rows"]) {
  const lines = new Map<string, InvoiceLine>()
  parsed.forEach(row => {
    const key = `${row.itemNos ? "item" : "rest"}:${row.carrier ?? ""}:${row.trackingNumber}`
    const line = lines.get(key)
    if (line?.itemNos && row.itemNos) {
      line.itemNos = [...line.itemNos, ...row.itemNos]
    } else if (!line) {
      lines.set(key, {
        itemNos: row.itemNos ? [...row.itemNos] : null,
        carrier: row.carrier ?? "",
        trackingNumber: row.trackingNumber,
        serverError: null,
      })
    }
  })
  return [...lines.values()].sort(
    (a, b) => Number(a.itemNos === null) - Number(b.itemNos === null)
  )
}

/** 제외 사유 줄 — 같은 사유는 묶어서 건수로 */
function skippedSummary(skipped: BatchActionResponse["skipped"]) {
  const counts = new Map<string, number>()
  skipped.forEach(item =>
    counts.set(item.message, (counts.get(item.message) ?? 0) + 1)
  )
  return [...counts.entries()]
    .map(([message, count]) => `${message}(${count}건)`)
    .join(" · ")
}

/**
 * 판매 관리 · 주문 관리(시안 10a~10e) — 조회용 대시보드가 아니라 **매일 여는 작업 큐**다.
 * 조회 조건 → 상태 탭 → 일괄 액션 바 → 표 순서로 범위를 좁히고 · 분류를 고르고 · 골라 실행한다.
 *
 * 탭마다 쓸 수 있는 액션만 남긴다(rev.7) — 신규는 [준비 시작]·[판매 취소] + 발주서, 상품준비중은
 * [N건 송장 등록]·[판매 취소] + 발주서·송장 업로드, 나머지 탭은 일괄 바가 없다.
 */
export default function OrderListPage() {
  // A2f 취소 요청 응답 기한(서버 policy-values)
  const { data: policy } = usePolicyValues()
  const {
    params,
    localParams,
    updateParam,
    updateParams,
    updateLocalParam,
    update,
  } = useParams<OrderListParams>(ORDER_INITIAL_PARAMS)

  const queryParams = useMemo(() => toQueryParams(params), [params])
  const { data: list, isLoading, isFetching } = useGetOrderList(queryParams)
  const { data: summary } = useGetOrderSummary(true)

  const tab = params.tab
  const isDeliveryIssueOn = !!queryParams.deliveryIssue
  const rows = useMemo(() => list?.content ?? [], [list])
  const sentShipments = useGetSentShipments(
    tab === "PREPARING" || tab === "SHIPPING" ? rows : []
  )
  const returningCount = rows.filter(row => row.status === "RETURNING").length
  const pageInfo = usePaginationInfo({
    data: list?.pageInfo,
    onPageChange: page => updateParam("page", page),
  })

  const [selectedIds, setSelectedIds] = useState<Set<number>>(new Set())
  const [drafts, setDrafts] = useState<Map<number, InvoiceDraft>>(new Map())
  const [shipEdits, setShipEdits] = useState<
    Map<number, { value: string; error: string | null }>
  >(new Map())
  const [bulkCarrier, setBulkCarrier] = useState<DeliveryCarrier | "">("")
  const [banner, setBanner] = useState<ResultBanner | null>(null)
  const [registeringIds, setRegisteringIds] = useState<Set<number>>(new Set())
  const [updatingIds, setUpdatingIds] = useState<Set<number>>(new Set())
  const [detail, setDetail] = useState<{
    id: number
    navigationIds: Array<number>
  } | null>(null)
  // 알림에서 온 건(`?detail=<하위주문 id>`)은 상세를 바로 연다
  useDetailParam(id => setDetail({ id, navigationIds: [id] }))
  const [prepareIds, setPrepareIds] = useState<Array<number> | null>(null)
  const [cancelTarget, setCancelTarget] = useState<DirectCancelTarget | null>(
    null
  )
  const [purchaseTarget, setPurchaseTarget] =
    useState<PurchaseOrderTarget | null>(null)
  const [isUploadOpen, setIsUploadOpen] = useState(false)
  // 엑셀로 채운 건 — 등록하면 배너 대신 완료 창(10b E4)으로 알린다
  const [upload, setUpload] = useState<{
    ids: Set<number>
    invoiceCount: number
    blankRows: number
    excludedRows: number
  } | null>(null)
  const [uploadDone, setUploadDone] = useState<UploadDone | null>(null)

  const prepareStart = usePrepareStart()
  const directCancel = useDirectCancel()
  const downloadPurchaseOrder = useDownloadPurchaseOrder()
  const registerShipments = useRegisterShipments()
  const updateShipment = useUpdateListShipment()

  // 조회 조건이 바뀌면 선택을 비운다 — 보이지 않는 행이 일괄 처리에 섞이지 않게
  const conditionKey = JSON.stringify({ ...queryParams, page: undefined })
  useEffect(() => {
    setSelectedIds(new Set())
  }, [conditionKey])

  // ── 탭 · 조건 ────────────────────────────────────

  const changeTab = useCallback(
    async (nextTab: OrderTab, deliveryIssue = false) => {
      if (nextTab === tab && deliveryIssue === isDeliveryIssueOn) {
        return
      }
      if (drafts.size > 0) {
        const ok = await confirm({
          title: "입력한 송장이 아직 등록되지 않았어요",
          content: `셀에 입력한 ${drafts.size}건은 아직 저장되지 않았어요. 탭을 옮기면 입력이 사라져요.`,
          confirmText: "이동",
        })
        if (!ok) {
          return
        }
      }
      setDrafts(new Map())
      setShipEdits(new Map())
      setBanner(null)
      // 탭이 기본 기간·정렬을 소유한다(rev.6) — 기간·정렬은 그 탭의 기본으로 되돌린다
      updateParams({
        tab: nextTab,
        period: "",
        from: "",
        to: "",
        sort: "",
        deliveryIssue: deliveryIssue ? "true" : "",
        page: 1,
      })
    },
    [tab, isDeliveryIssueOn, drafts.size, updateParams]
  )

  const resetConditions = useCallback(() => {
    updateParams({ ...ORDER_INITIAL_PARAMS, tab })
  }, [tab, updateParams])

  const currentSort: OrderSortType = params.sort || defaultSortOf(tab)
  const sortOptions: Array<OrderSortType> = hasShipDueSort(tab)
    ? ["OLDEST_FIRST", "LATEST_FIRST", "SHIP_DUE_ASC"]
    : ["OLDEST_FIRST", "LATEST_FIRST"]

  // ── 상품준비중 셀 입력 ────────────────────────────

  /** 화면 내 중복(검사 ②) — 같은 택배사·송장번호를 두 행에 넣은 복붙 사고. 목록에서 나중 줄만 오류다(10b A2c) */
  const duplicateOf = useMemo(() => {
    const visibleIds = rows.map(row => row.deliveryGroupId)
    const visible = new Set(visibleIds)
    const ordered = [
      ...visibleIds.filter(id => drafts.has(id)),
      ...[...drafts.keys()].filter(id => !visible.has(id)),
    ]
    const owners = new Map<string, { id: number; orderNumber: string }>()
    const result = new Map<string, string>()
    ordered.forEach(id => {
      const draft = drafts.get(id)
      draft?.lines.filter(isInvoiceFilled).forEach(line => {
        const key = `${line.carrier}:${line.trackingNumber}`
        const owner = owners.get(key)
        if (!owner) {
          owners.set(key, { id, orderNumber: draft.orderNumber })
        } else if (owner.id !== id) {
          // 한 주문 안에서 같은 송장은 겹침이 아니다
          result.set(`${id}:${key}`, sameInvoiceText(owner.orderNumber))
        }
      })
    })
    return result
  }, [drafts, rows])

  const invoiceErrorFor = useCallback(
    (id: number, line: InvoiceLine) => {
      if (line.serverError) return invoiceErrorText(line.serverError)
      if (!drafts.get(id)?.touched) return null
      return (
        duplicateOf.get(`${id}:${line.carrier}:${line.trackingNumber}`) ?? null
      )
    },
    [drafts, duplicateOf]
  )

  const invoiceStateOf = (row: OrderListItem) => {
    const id = row.deliveryGroupId
    const sent = sentShipments.get(id)
    const slots = slotsOf(row, sent ?? [])
    return {
      slots,
      segments: segmentsOf(slots, drafts.get(id)?.lines).map(segment => ({
        ...segment,
        error: invoiceErrorFor(id, segment),
      })),
      ready: sent !== undefined,
    }
  }

  const saveLines = (row: OrderListItem, lines: Array<InvoiceLine>) => {
    // 취소 요청이 걸린 행은 서버가 이 탭에서 빼 주지만, 새로 고치지 않은 목록이 남아 있을 수 있어 막는다
    if (isInvoiceLocked(tab, row)) {
      return
    }
    const id = row.deliveryGroupId
    setDrafts(previous => {
      const next = new Map(previous)
      const draft: InvoiceDraft = {
        orderNumber: row.orderNumber,
        touched: previous.get(id)?.touched ?? false,
        lines,
      }
      if (isDraftEmpty(draft)) {
        next.delete(id)
      } else {
        next.set(id, draft)
      }
      return next
    })
    // 택배사·송장번호가 다 채워진 행은 자동으로 선택된다 — 버튼 건수가 곧 확정될 건수다(A2b)
    if (lines.some(isInvoiceFilled)) {
      setSelectedIds(previous => new Set(previous).add(id))
    }
  }

  const registrable = useMemo(() => {
    const rowsToSend: Array<ShipmentRow> = []
    let orderCount = 0
    let errorCount = 0
    drafts.forEach((draft, id) => {
      if (!selectedIds.has(id)) {
        return
      }
      const filled = draft.lines.filter(isInvoiceFilled)
      const valid = filled.filter(line => !invoiceErrorFor(id, line))
      rowsToSend.push(...toShipmentRows(id, valid))
      orderCount += valid.length > 0 ? 1 : 0
      errorCount += valid.length < filled.length ? 1 : 0
    })
    return { rows: rowsToSend, orderCount, errorCount }
  }, [drafts, selectedIds, invoiceErrorFor])

  /*
    [N건 송장 등록] 결과는 토스트가 아니라 목록 위 결과 배너(ui-partner-10b A2g ·
    1220 토스트 시안 17 「띄우지 않는 곳」 — 09~13 판매 관리 [N건 송장 등록](목록 위 결과 배너))
  */
  const submitShipments = useCallback(
    (shipmentRows: Array<ShipmentRow>) => {
      const ids = [...new Set(shipmentRows.map(row => row.deliveryGroupId))]
      setRegisteringIds(new Set(ids))
      registerShipments.mutate(shipmentRows, {
        onSuccess: result => {
          const sentIds = new Set(
            shipmentRows
              .filter(
                row => !result.failures.some(failure => failure.row === row)
              )
              .map(row => row.deliveryGroupId)
          )
          const partial = result.partialIds?.length ?? 0
          // 나눈 주문을 다 확인하지 못했으면 주문 수 대신 송장 수로 알린다
          const done = result.partialIds ? sentIds.size - partial : 0
          const isCleared = (draft: InvoiceDraft) =>
            !draft.lines.some(hasInvoiceValue)
          const afterRegister = (id: number, draft: InvoiceDraft) => ({
            ...draft,
            lines: linesAfterRegister(
              draft.lines,
              shipmentRows.filter(row => row.deliveryGroupId === id),
              result.failures.filter(
                failure => failure.row.deliveryGroupId === id
              )
            ),
          })
          setDrafts(previous => {
            const next = new Map(previous)
            ids.forEach(id => {
              const draft = previous.get(id)
              if (!draft) return
              const left = afterRegister(id, draft)
              if (isCleared(left)) {
                next.delete(id)
              } else {
                next.set(id, left)
              }
            })
            return next
          })
          setSelectedIds(previous => {
            const next = new Set(previous)
            ids.forEach(id => {
              const draft = drafts.get(id)
              if (!draft || isCleared(afterRegister(id, draft))) next.delete(id)
            })
            return next
          })
          if (
            sentIds.size > 0 &&
            upload &&
            ids.some(id => upload.ids.has(id))
          ) {
            setUpload(null)
            setBanner(null)
            setUploadDone({
              done,
              partial,
              succeeded: result.succeeded,
              failed: result.failures.length,
              excludedRows: upload.excludedRows,
              // 엑셀에 채운 송장 그대로 등록했을 때만 — 목록에서 더 적었으면 빈 줄 수가 달라진다
              blankRows:
                shipmentRows.length === upload.invoiceCount
                  ? upload.blankRows
                  : 0,
            })
          } else if (sentIds.size > 0) {
            // 제외된 행은 목록에 남고 송장번호 칸에 사유가 붙는다
            setBanner({
              tone: "plain",
              content: (
                <>
                  {done > 0 && <B>{done}건이 배송중으로 바뀌었어요.</B>}
                  {!result.partialIds && (
                    <>
                      <B>송장 {result.succeeded}개를 등록했어요.</B> 상품을
                      일부만 보낸 주문은 상품준비중에 남아요.
                    </>
                  )}
                  {partial > 0 && (
                    <>
                      {done > 0 && " "}
                      <B>{partial}건은 상품 일부만 보냈어요.</B> 남은 상품은
                      상품준비중에 그대로 있어요.
                    </>
                  )}{" "}
                  소비자에게 송장번호가 전달됐고, 이후 배송 추적과 배송완료
                  전환은 <B>자동</B>으로 진행돼요. 등록 후 24시간이 지나도
                  추적이 잡히지 않으면 요약 바의 <B>「배송 이상」</B>에
                  표시돼요.
                  {result.failures.length > 0 && (
                    <>
                      {" "}
                      <B>제외 {result.failures.length}건</B>은 송장번호 칸의
                      사유를 확인해 주세요.
                    </>
                  )}
                </>
              ),
              goTo:
                done > 0 || !result.partialIds
                  ? { tab: "SHIPPING", label: "배송중 탭에서 확인" }
                  : undefined,
            })
          } else if (result.skipped.length > 0) {
            setBanner({
              tone: "danger",
              content: (
                <>
                  <B>송장을 등록하지 못했어요.</B> 송장번호 칸의 사유를 확인해
                  주세요.
                </>
              ),
            })
          }
        },
        onSettled: () => setRegisteringIds(new Set()),
      })
    },
    [registerShipments, drafts, upload]
  )

  const applyCarrierToAll = () => {
    if (!bulkCarrier) {
      return
    }
    // 한 번에 보내는 건들은 택배사가 거의 같다 — 행마다 고르는 반복 노동을 없앤다
    const applied = new Map(drafts)
    rows
      .filter(
        row => !isInvoiceLocked(tab, row) && !applied.has(row.deliveryGroupId)
      )
      .forEach(row =>
        applied.set(row.deliveryGroupId, {
          orderNumber: row.orderNumber,
          touched: false,
          lines: [EMPTY_INVOICE],
        })
      )
    applied.forEach((draft, id) =>
      applied.set(id, {
        ...draft,
        lines: draft.lines.map(line => ({
          ...line,
          carrier: bulkCarrier,
          serverError: null,
        })),
      })
    )
    setDrafts(applied)
    setSelectedIds(previous => {
      const next = new Set(previous)
      applied.forEach((draft, id) => {
        if (draft.lines.some(isInvoiceFilled)) next.add(id)
      })
      return next
    })
  }

  const fillFromUpload = useCallback(
    (result: ShipmentParseResponse) => {
      const parsed = result.rows.filter(row => row.valid)
      const visible = new Set(rows.map(row => row.deliveryGroupId))
      // 취소 요청이 걸린 행은 서버가 이 탭에서 빼 주지만, 새로 고치지 않은 목록이 남아 있을 수 있어 막는다
      const locked = new Set(
        rows
          .filter(row => isInvoiceLocked(tab, row))
          .map(row => row.deliveryGroupId)
      )
      const fillable = parsed.filter(
        row => row.deliveryGroupId === null || !locked.has(row.deliveryGroupId)
      )
      const lockedCount = parsed.length - fillable.length
      const byOrder = new Map<number, ShipmentParseResponse["rows"]>()
      fillable.forEach(row => {
        if (row.deliveryGroupId === null) return
        byOrder.set(row.deliveryGroupId, [
          ...(byOrder.get(row.deliveryGroupId) ?? []),
          row,
        ])
      })
      const filled = new Map<number, InvoiceDraft>()
      byOrder.forEach((parsedRows, id) => {
        const lines = toInvoiceLines(parsedRows)
        const [only] = lines
        const row = rows.find(item => item.deliveryGroupId === id)
        const slots = row && slotsOf(row, sentShipments.get(id) ?? [])
        const unsentCount = slots?.filter(slot => !slot.sent).length
        // 남은 상품이 모두 한 송장이면 나눈 것이 아니다 — 평소처럼 주문에 하나
        const isWhole =
          lines.length === 1 &&
          (only.itemNos === null || only.itemNos.length === unsentCount)
        filled.set(id, {
          orderNumber: parsedRows[0].orderNumber,
          touched: true,
          lines: isWhole
            ? [
                {
                  ...only,
                  itemNos: null,
                  carrier:
                    only.carrier || (drafts.get(id)?.lines[0].carrier ?? ""),
                },
              ]
            : slots
              ? toLines(segmentsOf(slots, lines))
              : lines,
        })
      })
      const offPage = [...filled.keys()].filter(id => !visible.has(id)).length
      const missingCarrier = [...filled.values()].filter(draft =>
        draft.lines.some(line => line.trackingNumber && !line.carrier)
      ).length
      setDrafts(previous => new Map([...previous, ...filled]))
      setSelectedIds(previous => {
        const next = new Set(previous)
        filled.forEach((_draft, id) => next.add(id))
        return next
      })
      setUpload({
        ids: new Set(filled.keys()),
        invoiceCount: [...filled.values()].flatMap(draft =>
          draft.lines.filter(hasInvoiceValue)
        ).length,
        blankRows: result.skippedBlankRows,
        excludedRows: result.rows.length - result.validRows + lockedCount,
      })
      setIsUploadOpen(false)
      // 다 채워졌으면 안내가 없다(10b A2b) — 보이지 않거나 빠진 건이 있을 때만 알린다
      if (offPage + missingCarrier + lockedCount === 0) {
        setBanner(null)
        return
      }
      setBanner({
        tone: "info",
        content: (
          <>
            <B>엑셀에서 {filled.size}건을 목록에 채웠어요.</B> 아직 상태는
            바뀌지 않았어요 · 값을 확인한 뒤 <B>[송장 등록]</B>을 누르면
            배송중으로 확정돼요.
            {offPage > 0 &&
              ` 그중 ${offPage}건은 지금 목록(조회 기간·페이지) 밖에 있어 보이지 않지만 함께 등록돼요.`}
            {missingCarrier > 0 &&
              ` 택배사 칸이 빈 ${missingCarrier}건은 택배사를 고른 뒤 등록해 주세요.`}
            {lockedCount > 0 &&
              ` 취소 요청이 걸린 ${lockedCount}건은 처리 후 등록할 수 있어 제외했어요.`}
          </>
        ),
      })
    },
    [tab, rows, drafts, sentShipments]
  )

  // ── 배송중 「택배 수거 확인 필요」 셀 수정 ──────────────

  /** 상품마다 다른 송장으로 보낸 주문만 — 한 장이면 목록 값 그대로 쓴다 */
  const splitShipmentsOf = useCallback(
    (row: OrderListItem) => {
      const shipments = sentShipments.get(row.deliveryGroupId) ?? []
      return shipments.length > 1 ? shipments : []
    },
    [sentShipments]
  )
  /** 목록에서 고칠 송장 — 여러 장이면 택배 수거 확인이 필요한 송장 */
  const editTargetOf = useCallback(
    (row: OrderListItem) =>
      splitShipmentsOf(row).find(
        line => line.status === "PICKUP_UNCONFIRMED"
      ) ?? row,
    [splitShipmentsOf]
  )

  const updateRowShipment = useCallback(
    (row: OrderListItem) => {
      const edit = shipEdits.get(row.deliveryGroupId)
      const target = editTargetOf(row)
      if (
        !edit?.value ||
        !target.carrier ||
        edit.value === target.trackingNumber
      ) {
        return
      }
      setUpdatingIds(previous => new Set(previous).add(row.deliveryGroupId))
      updateShipment.mutate(
        {
          deliveryGroupId: row.deliveryGroupId,
          carrier: target.carrier,
          currentTrackingNumber: target.trackingNumber,
          trackingNumber: edit.value,
        },
        {
          onSuccess: () => {
            setShipEdits(previous => {
              const next = new Map(previous)
              next.delete(row.deliveryGroupId)
              return next
            })
            toast.success(`${row.orderNumber} 송장을 수정했어요.`)
          },
          onError: error =>
            setShipEdits(previous =>
              new Map(previous).set(row.deliveryGroupId, {
                value: edit.value,
                error: errorMessageOf(error, "송장을 수정하지 못했어요."),
              })
            ),
          onSettled: () =>
            setUpdatingIds(previous => {
              const next = new Set(previous)
              next.delete(row.deliveryGroupId)
              return next
            }),
        }
      )
    },
    [shipEdits, updateShipment, editTargetOf]
  )

  // ── 표 컨텍스트 ──────────────────────────────────

  const tableContext: OrderTableContext = {
    tab,
    selectedIds,
    onToggleSelect: (id, checked) =>
      setSelectedIds(previous => {
        const next = new Set(previous)
        if (checked) {
          next.add(id)
        } else {
          next.delete(id)
        }
        return next
      }),
    onToggleSelectAll: checked =>
      setSelectedIds(previous => {
        const next = new Set(previous)
        rows.forEach(row =>
          checked
            ? next.add(row.deliveryGroupId)
            : next.delete(row.deliveryGroupId)
        )
        return next
      }),
    onOpenDetail: row =>
      setDetail({
        id: row.deliveryGroupId,
        navigationIds: rows.map(item => item.deliveryGroupId),
      }),
    onPrepareStart: row => setPrepareIds([row.deliveryGroupId]),
    shipDueSortActive: currentSort === "SHIP_DUE_ASC",
    onToggleShipDueSort: () =>
      updateParams({
        sort: currentSort === "SHIP_DUE_ASC" ? "" : "SHIP_DUE_ASC",
        page: 1,
      }),
    invoiceOf: invoiceStateOf,
    onInvoiceChange: (row, itemNo, patch) =>
      saveLines(row, patchInvoice(invoiceStateOf(row).segments, itemNo, patch)),
    onToggleSameInvoice: (row, itemNo, same) =>
      saveLines(
        row,
        toggleSameInvoice(invoiceStateOf(row).segments, itemNo, same)
      ),
    onInvoiceBlur: row =>
      setDrafts(previous => {
        const draft = previous.get(row.deliveryGroupId)
        if (!draft || draft.touched) {
          return previous
        }
        return new Map(previous).set(row.deliveryGroupId, {
          ...draft,
          touched: true,
        })
      }),
    onRegisterRow: (row, itemNo) => {
      const line = drafts
        .get(row.deliveryGroupId)
        ?.lines.find(
          item => item.itemNos === null || item.itemNos.includes(itemNo)
        )
      if (line && !invoiceErrorFor(row.deliveryGroupId, line)) {
        submitShipments(toShipmentRows(row.deliveryGroupId, [line]))
      }
    },
    registeringIds,
    splitShipmentsOf,
    shipEditOf: row => {
      const current = editTargetOf(row).trackingNumber ?? ""
      const edit = shipEdits.get(row.deliveryGroupId)
      return {
        value: edit?.value ?? current,
        current,
        error: edit?.error ?? null,
      }
    },
    onShipEditChange: (row, value) =>
      setShipEdits(previous =>
        new Map(previous).set(row.deliveryGroupId, { value, error: null })
      ),
    onUpdateShipment: updateRowShipment,
    updatingIds,
  }

  // ── 일괄 액션 ────────────────────────────────────

  const selectedRows = rows.filter(row => selectedIds.has(row.deliveryGroupId))

  const openPurchaseOrder = () => {
    const groupCounts = new Map<string, number>()
    selectedRows.forEach(row => {
      const name = row.groupBuyName ?? "공구 없음"
      groupCounts.set(name, (groupCounts.get(name) ?? 0) + 1)
    })
    setPurchaseTarget({
      ids: selectedRows.map(row => row.deliveryGroupId),
      count: selectedRows.length || pageInfo.totalResults,
      groupBuys: [...groupCounts.entries()].map(([name, count]) => ({
        name,
        count,
      })),
      startsPreparation:
        selectedRows.length > 0
          ? selectedRows.some(row => row.status === "NEW")
          : tab === "NEW",
    })
  }

  const handlePurchaseOrder = (
    columns: Parameters<
      ComponentProps<typeof PurchaseOrderModal>["onConfirm"]
    >[0],
    saveAsDefault: boolean
  ) => {
    if (!purchaseTarget) {
      return
    }
    const filters =
      purchaseTarget.ids.length > 0
        ? { deliveryGroupIds: purchaseTarget.ids }
        : {
            tab,
            dateBasis: queryParams.dateBasis,
            from: queryParams.from,
            to: queryParams.to,
            searchType: queryParams.searchType,
            keyword: queryParams.keyword,
          }
    downloadPurchaseOrder.mutate(
      { ...filters, columns, saveAsDefault },
      {
        onSuccess: file => {
          saveFile(file)
          const startsPreparation = purchaseTarget.startsPreparation
          setPurchaseTarget(null)
          setDetail(null)
          setSelectedIds(new Set())
          setBanner({
            tone: "success",
            content: startsPreparation ? (
              <>
                <B>발주서를 다운로드했어요.</B> 대상 신규 주문은{" "}
                <B>상품준비중</B>
                으로 넘어갔어요 · 소비자 단순 취소와 배송지 변경이 닫혔어요.
                택배사에서 송장을 받으면 상품준비중 탭에서 등록해 주세요.
              </>
            ) : (
              <>
                <B>발주서를 다운로드했어요.</B> 택배사에서 송장을 받으면 목록에
                입력하거나 [송장 일괄 업로드]로 올려 주세요.
              </>
            ),
            goTo: startsPreparation
              ? { tab: "PREPARING", label: "상품준비중 탭에서 확인" }
              : undefined,
          })
        },
      }
    )
  }

  const handlePrepareStart = () => {
    if (!prepareIds) {
      return
    }
    prepareStart.mutate(prepareIds, {
      onSuccess: result => {
        setPrepareIds(null)
        setSelectedIds(new Set())
        if (result.succeeded > 0) {
          setBanner({
            tone: "success",
            content: (
              <>
                <B>{result.succeeded}건 준비를 시작했어요.</B> 소비자 단순
                취소가 닫혔고, 상품준비중 탭에서 송장을 등록하면 배송중으로
                넘어가요.
                {result.skipped.length > 0 &&
                  ` 제외 ${result.skipped.length}건 — ${skippedSummary(result.skipped)}`}
              </>
            ),
            goTo: { tab: "PREPARING", label: "상품준비중 탭에서 확인" },
          })
        } else {
          toast.error("준비를 시작하지 못했어요", {
            description: skippedSummary(result.skipped),
          })
        }
      },
    })
  }

  const handleDirectCancel = (
    reasonCode: Parameters<
      ComponentProps<typeof DirectCancelModal>["onConfirm"]
    >[0],
    consumerMessage: string
  ) => {
    if (!cancelTarget) {
      return
    }
    directCancel.mutate(
      { deliveryGroupIds: cancelTarget.ids, reasonCode, consumerMessage },
      {
        onSuccess: result => {
          setCancelTarget(null)
          setSelectedIds(new Set())
          setDrafts(previous => {
            const next = new Map(previous)
            cancelTarget.ids.forEach(id => next.delete(id))
            return next
          })
          if (result.succeeded > 0) {
            setBanner({
              tone: "neutral",
              content: (
                <>
                  <B>{result.succeeded}건을 취소했어요.</B> 사유가 소비자에게
                  전달되고 <B>환불은 PG가 자동으로 처리</B>해요.
                  {result.skipped.length > 0 &&
                    ` 제외 ${result.skipped.length}건 — ${skippedSummary(result.skipped)}`}
                </>
              ),
              goTo: { tab: "CANCELLED", label: "취소 탭에서 확인" },
            })
          } else {
            toast.error("주문을 취소하지 못했어요", {
              description: skippedSummary(result.skipped),
            })
          }
        },
      }
    )
  }

  // ── 렌더 ─────────────────────────────────────────

  const noOrdersAtAll = summary?.tabCounts.ALL === 0
  const hasActionBar = tab === "NEW" || tab === "PREPARING"
  const isEmpty = !isLoading && rows.length === 0
  const selectedCount = selectedRows.length

  const emptyState = (
    <OrderEmptyState
      noOrdersAtAll={noOrdersAtAll}
      tab={tab}
      keyword={params.keyword}
      onReset={resetConditions}
    />
  )

  const actionBar = hasActionBar && (
    <div className="flex flex-wrap items-center gap-2 border-b border-sz-n-200 bg-sz-n-50 px-4 py-2.5">
      {tab === "NEW" ? (
        <>
          <Btn
            variant={selectedCount > 0 ? "primary" : "secondary"}
            disabled={selectedCount === 0}
            onClick={() =>
              setPrepareIds(selectedRows.map(row => row.deliveryGroupId))
            }
          >
            준비 시작
          </Btn>
          <Btn
            variant="secondary"
            disabled={selectedCount === 0}
            onClick={() =>
              setCancelTarget(toCancelTarget(selectedRows, sentShipments))
            }
          >
            판매 취소
          </Btn>
          <span
            className={cn(
              "ml-1 text-[12px]",
              selectedCount > 0 ? "text-sz-n-600" : "text-sz-n-400"
            )}
          >
            {selectedCount > 0 ? (
              <>
                <b className="font-semibold text-sz-accent-600">
                  {selectedCount}건
                </b>{" "}
                선택됨
              </>
            ) : (
              "주문을 선택하면 일괄 처리할 수 있어요"
            )}
          </span>
        </>
      ) : (
        <>
          <Btn
            variant={registrable.rows.length > 0 ? "primary" : "secondary"}
            disabled={registrable.rows.length === 0}
            isLoading={registerShipments.isPending}
            onClick={() => submitShipments(registrable.rows)}
          >
            {registrable.rows.length > 0
              ? `${registrable.orderCount}건 송장 등록`
              : "송장 등록"}
          </Btn>
          {/* 상품준비중은 고르기 전에도 켜져 있다(10b A2) — 고른 주문이 없으면 창을 열지 않는다 */}
          <Btn
            variant="secondary"
            onClick={() => {
              if (selectedCount > 0) {
                setCancelTarget(toCancelTarget(selectedRows, sentShipments))
              }
            }}
          >
            판매 취소
          </Btn>
          {registrable.errorCount > 0 && (
            <span className="ml-1 text-[12px] text-sz-danger-text">
              오류 {registrable.errorCount}건 제외
            </span>
          )}
          <span className="ml-2.5 text-[11px] font-semibold text-sz-n-600">
            택배사 일괄 적용
          </span>
          <SelectSm
            aria-label="택배사 일괄 적용"
            className={SELECT_QUERY_CLASS}
            value={bulkCarrier}
            onChange={event =>
              setBulkCarrier(event.target.value as DeliveryCarrier | "")
            }
          >
            <option value="">선택해 주세요</option>
            {CARRIERS.map(carrier => (
              <option key={carrier.value} value={carrier.value}>
                {carrier.label}
              </option>
            ))}
          </SelectSm>
          {/* 택배사를 고르기 전에도 켜져 있다(10b A2) — 고르지 않으면 아무 일도 하지 않는다 */}
          <ActBtn onClick={applyCarrierToAll}>모든 줄에 적용</ActBtn>
        </>
      )}
      <span className="ml-auto flex gap-2">
        <Btn variant="secondary" onClick={openPurchaseOrder}>
          발주서 다운로드
        </Btn>
        {tab === "PREPARING" && (
          <Btn variant="secondary" onClick={() => setIsUploadOpen(true)}>
            송장 일괄 업로드
          </Btn>
        )}
      </span>
    </div>
  )

  return (
    <ListViewWrapper>
      <div className="flex flex-col">
        <SalesHeader
          summary={summary}
          isDeliveryIssueOn={isDeliveryIssueOn}
          onSelectTab={changeTab}
        />

        <OrderStatusTabs
          tab={tab}
          onTabChange={changeTab}
          counts={summary?.tabCounts}
        />

        {isDeliveryIssueOn && (
          <div className="mb-2.5 flex">
            <span className="inline-flex h-[26px] items-center gap-1.5 rounded-[13px] border border-sz-accent-500 bg-sz-accent-50 pl-2.5 pr-1.5 text-[11px] font-medium text-sz-accent-600">
              배송 이상만 보기
              <button
                type="button"
                aria-label="필터 해제"
                onClick={() => void changeTab("SHIPPING")}
                className="inline-flex size-4 cursor-pointer items-center justify-center rounded-full text-[10px] hover:bg-sz-accent-500 hover:text-white"
              >
                ✕
              </button>
            </span>
          </div>
        )}

        <OrderQueryForm
          params={params}
          localParams={localParams}
          onLocalChange={updateLocalParam}
          onApply={updateParams}
          onSearch={update}
        />

        {banner && (
          <Notice
            tone={banner.tone === "plain" ? "success" : banner.tone}
            className={cn(
              "mb-3 flex items-center gap-3 text-[11px]",
              banner.tone === "plain" && "bg-transparent text-sz-n-900"
            )}
          >
            <div className="flex-1 [&_b]:font-semibold">{banner.content}</div>
            {banner.goTo && (
              <Btn
                variant="secondary"
                className="shrink-0"
                onClick={() => {
                  const target = banner.goTo!.tab
                  setBanner(null)
                  void changeTab(target)
                }}
              >
                {banner.goTo.label}
              </Btn>
            )}
          </Notice>
        )}

        {/* 시안 A2f — 응답 기한은 서버 `policy-values`. 「PG가 즉시 환불」은 뺐다(환불은 환불 큐로 집행된다) */}
        {tab === "CANCEL_REQUESTED" && (
          <Notice tone="warn" className="mb-3">
            <B>
              취소 요청은{" "}
              {businessDaysText(policy?.cancelRequestRespondBusinessDays)} 내에
              승인하거나 거절해 주세요.
            </B>{" "}
            기한이 지나면 운영팀이 사실을 확인하고 주문을 취소할 수 있어요.
            요청이 걸린 주문은 송장을 등록할 수 없어요.
          </Notice>
        )}

        <div className="overflow-hidden rounded-[8px] border border-sz-n-200 bg-white">
          {noOrdersAtAll ? (
            <>
              {actionBar}
              {emptyState}
            </>
          ) : (
            <>
              {!isEmpty && (
                <div className="flex items-center justify-between border-b border-sz-n-200 px-4 py-2.5">
                  <span className="text-[12px] text-sz-n-600">
                    {isDeliveryIssueOn ? "배송 이상" : "총"}{" "}
                    <b className="text-sz-n-900">{pageInfo.totalResults}</b>건
                    {isDeliveryIssueOn &&
                      returningCount > 0 &&
                      pageInfo.totalResults === rows.length && (
                        <span className="text-sz-n-500">
                          {" "}
                          · 반송 중 {returningCount}건 포함
                        </span>
                      )}
                    {pageInfo.totalResults > rows.length && (
                      <span className="text-sz-n-500">
                        {" "}
                        · {rows.length}건 표시
                      </span>
                    )}{" "}
                    ·{" "}
                    <span className="text-sz-n-500">
                      조회기간{" "}
                      {formatRangeCompact(queryParams.from, queryParams.to)}
                    </span>
                  </span>
                  <div className="flex items-center gap-2">
                    <SelectSm
                      aria-label="정렬"
                      value={currentSort}
                      onChange={event =>
                        updateParams({
                          sort: event.target.value as OrderSortType,
                          page: 1,
                        })
                      }
                    >
                      {sortOptions.map(option => (
                        <option key={option} value={option}>
                          {SORT_LABELS[option]}
                        </option>
                      ))}
                    </SelectSm>
                    <SelectSm
                      aria-label="표시 건수"
                      value={String(params.size)}
                      onChange={event =>
                        updateParams({
                          size: Number(event.target.value),
                          page: 1,
                        })
                      }
                    >
                      {ORDER_PAGE_SIZES.map(size => (
                        <option key={size} value={size}>
                          {size}건씩
                        </option>
                      ))}
                    </SelectSm>
                  </div>
                </div>
              )}

              {!isEmpty && actionBar}

              {isEmpty && !isFetching ? (
                emptyState
              ) : (
                <OrderTable
                  ctx={tableContext}
                  rows={rows}
                  isLoading={isLoading || (isFetching && rows.length === 0)}
                />
              )}

              {!isEmpty && pageInfo.totalPages > 0 && (
                <div className="flex justify-center border-t border-sz-n-200 p-3">
                  <Pagination {...pageInfo} />
                </div>
              )}
            </>
          )}
        </div>
      </div>

      {detail && (
        <OrderDetailModal
          deliveryGroupId={detail.id}
          navigationIds={detail.navigationIds}
          onNavigate={id =>
            setDetail(previous => (previous ? { ...previous, id } : previous))
          }
          onClose={() => setDetail(null)}
          onPurchaseOrder={order =>
            setPurchaseTarget({
              ids: [order.deliveryGroupId],
              count: 1,
              groupBuys: order.groupBuyName
                ? [{ name: order.groupBuyName, count: 1 }]
                : [],
              startsPreparation: order.status === "NEW",
            })
          }
          isCovered={purchaseTarget !== null}
        />
      )}

      {prepareIds && (
        <PrepareStartModal
          count={prepareIds.length}
          isLoading={prepareStart.isPending}
          onClose={() => setPrepareIds(null)}
          onConfirm={handlePrepareStart}
        />
      )}

      {cancelTarget && (
        <DirectCancelModal
          target={cancelTarget}
          isLoading={directCancel.isPending}
          onClose={() => setCancelTarget(null)}
          onConfirm={handleDirectCancel}
        />
      )}

      {purchaseTarget && (
        <PurchaseOrderModal
          target={purchaseTarget}
          isLoading={downloadPurchaseOrder.isPending}
          onClose={() => setPurchaseTarget(null)}
          onConfirm={handlePurchaseOrder}
        />
      )}

      {isUploadOpen && (
        <ShipmentUploadModal
          onClose={() => setIsUploadOpen(false)}
          onFill={fillFromUpload}
        />
      )}

      {uploadDone && (
        <ShipmentDoneModal
          result={uploadDone}
          onClose={() => setUploadDone(null)}
        />
      )}
    </ListViewWrapper>
  )
}
