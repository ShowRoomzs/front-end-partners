import {
  businessDaysText,
  usePolicyValues,
} from "@/common/hooks/usePolicyValues"
import ListViewWrapper from "@/common/components/ListViewWrapper/ListViewWrapper"
import Notice, { type NoticeTone } from "@/common/components/Notice/Notice"
import Pagination from "@/common/components/Pagination/Pagination"
import { useDetailParam } from "@/common/hooks/useDetailParam"
import { usePaginationInfo } from "@/common/hooks/usePaginationInfo"
import { useParams } from "@/common/hooks/useParams"
import Btn from "@/features/contracts/components/shared/Btn"
import { SELECT_CHEVRON_STYLE } from "@/features/contracts/constants/params"
import ClaimDetailModal from "@/features/claims/components/detail/ClaimDetailModal"
import {
  ClaimEmptyState,
  ClaimFilters,
  ClaimsHeader,
  ClaimStatusTabs,
  SELECT_SM_CLASS,
} from "@/features/claims/components/list/ClaimListParts"
import ClaimTable from "@/features/claims/components/list/ClaimTable"
import {
  isDraftFilled,
  type ReshipDraft,
} from "@/features/claims/utils/reshipDraft"
import ReshipExportModal from "@/features/claims/components/modals/ReshipExportModal"
import ReshipUploadModal from "@/features/claims/components/modals/ReshipUploadModal"
import {
  CLAIM_INITIAL_PARAMS,
  CLAIM_PAGE_SIZES,
  CLAIM_TAB_LABEL,
} from "@/features/claims/constants/params"
import {
  useClaimMutations,
  useGetClaimList,
  useGetClaimSummary,
} from "@/features/claims/hooks/useClaimQueries"
import type {
  ClaimListItem,
  ClaimListParams,
  ClaimTab,
  DeliveryCarrier,
  ReshipItem,
} from "@/features/claims/types"
import { digitsOnly, isReshipDisputed } from "@/features/claims/utils/format"
import dayjs from "dayjs"
import { useCallback, useMemo, useState } from "react"
import type { ReactNode } from "react"
import toast from "@/common/lib/toast"
import { X } from "lucide-react"

/** 탭이 정렬을 소유한다(서버에 정렬 파라미터가 없다) — 셀렉트는 현재 순서를 밝히기만 한다 */
const TAB_ORDER_LABEL: Record<ClaimTab, string> = {
  ALL: "최신순",
  COLLECT_WAIT: "신청 일시 오래된순",
  COLLECTING: "회수 접수 오래된순",
  INSPECTION: "도착 오래된순",
  RESHIP: "확정 오래된순",
  REJECT_HOLD: "반려 오래된순",
  DONE: "최신순",
}

/**
 * 판매 관리 › 반품·교환 관리(ui-partner-11-claims) — A0~A8x · B1~B2 · D1~D3 · E1 · E2 · M1.
 *
 * 신청은 브랜드 승인 없이 자동 수락된다 — [승인]·[신청 거절] 버튼이 없는 것은 정책이다.
 * 브랜드 일은 입고 확인 → 검수 판정 → (교환·반려 반송) 재발송 송장이고, 환불은 PG가 자동으로 한다.
 */
export default function ClaimListPage() {
  const {
    params,
    localParams,
    update,
    updateParam,
    updateParams,
    updateLocalParam,
    reset,
  } = useParams<ClaimListParams>(CLAIM_INITIAL_PARAMS)

  const overYear =
    dayjs(params.to).diff(dayjs(params.from), "day") > 365 ||
    dayjs(params.from).isAfter(dayjs(params.to))
  const { data: list, isLoading } = useGetClaimList(params)
  const { data: summary } = useGetClaimSummary()
  const mutations = useClaimMutations()

  const [selected, setSelected] = useState<Set<number>>(new Set())
  const [drafts, setDrafts] = useState<Record<number, ReshipDraft>>({})
  const [busyIds, setBusyIds] = useState<Set<number>>(new Set())
  const [detailId, setDetailId] = useState<number | null>(null)
  // 알림에서 온 건(`?detail=<클레임 id>`)은 상세를 바로 연다
  useDetailParam(setDetailId)
  const [exportOpen, setExportOpen] = useState(false)
  const [uploadOpen, setUploadOpen] = useState(false)
  const [reshipBanner, setReshipBanner] = useState<{
    tone: NoticeTone
    content: ReactNode
  } | null>(null)

  const rows = useMemo(() => list?.content ?? [], [list])

  const pageInfo = usePaginationInfo({
    data: list?.pageInfo,
    onPageChange: page => updateParam("page", page),
  })

  const changeParams = useCallback(
    (next: Partial<ClaimListParams>) => {
      setSelected(new Set())
      updateParams(next)
    },
    [updateParams]
  )

  const handleTab = (tab: ClaimTab) => {
    setDrafts({})
    setReshipBanner(null)
    changeParams({ tab, page: 1 })
  }

  const toggleSelect = (ids: Array<number>, checked: boolean) =>
    setSelected(prev => {
      const next = new Set(prev)
      ids.forEach(id => (checked ? next.add(id) : next.delete(id)))
      return next
    })

  const markBusy = (ids: Array<number>, busy: boolean) =>
    setBusyIds(prev => {
      const next = new Set(prev)
      ids.forEach(id => (busy ? next.add(id) : next.delete(id)))
      return next
    })

  const handleConfirmReceipt = async (row: ClaimListItem) => {
    markBusy([row.claimId], true)
    try {
      const result = await mutations.receive.mutateAsync([row.claimId])
      if (result.skipped.length > 0) {
        toast.error(result.skipped[0].message)
      } else {
        toast.success(
          `${row.claimNumber} 입고 확인했어요. 검수 기한 안에 검수를 마쳐 주세요.`
        )
      }
    } catch {
      // 토스트는 apiInstance가 띄운다
    } finally {
      markBusy([row.claimId], false)
    }
  }

  const handleDraftChange = (claimId: number, draft: ReshipDraft) => {
    /*
      같은 박스 재발송 묶음(A5b · 요청서 P-3) — 같은 박스로 회수된 신청이 함께 재발송 대기면 한 행에 넣은
      택배사 · 송장을 비어 있는(또는 이 행과 같은 값이던) 다른 행에 자동으로 채운다. 칸은 합치지 않고 수정할 수 있다.
      같은 송장 허용은 서버 P-1 반영 뒤에 등록된다 — 그 전에는 두 번째 행이 「중복 송장」으로 제외될 수 있다.
    */
    const row = rows.find(item => item.claimId === claimId)
    const previous = drafts[claimId]
    const siblings =
      row?.collection && row.collection.size > 1
        ? rows.filter(
            other =>
              other.claimId !== claimId &&
              other.collection?.collectionId === row.collection?.collectionId &&
              other.actions.canRegisterReshipment &&
              (!drafts[other.claimId] ||
                (!drafts[other.claimId].carrier &&
                  !drafts[other.claimId].trackingNumber) ||
                (drafts[other.claimId].carrier === (previous?.carrier ?? "") &&
                  drafts[other.claimId].trackingNumber ===
                    (previous?.trackingNumber ?? "")))
          )
        : []
    const filledIds = [claimId, ...siblings.map(item => item.claimId)]
    setDrafts(prev => {
      const next = { ...prev }
      filledIds.forEach(id => {
        next[id] = {
          carrier: draft.carrier,
          trackingNumber: draft.trackingNumber,
          error: undefined,
        }
      })
      return next
    })
    // 입력이 다 차면 등록 대상으로 고른다 — 버튼의 건수가 곧 확정될 건수다
    if (isDraftFilled(draft)) toggleSelect(filledIds, true)
  }

  const registerRows = async (targets: Array<ClaimListItem>) => {
    const items: Array<ReshipItem> = targets.map(row => ({
      claimId: row.claimId,
      carrier: drafts[row.claimId].carrier as DeliveryCarrier,
      trackingNumber: digitsOnly(drafts[row.claimId].trackingNumber),
    }))
    const ids = items.map(item => item.claimId)
    markBusy(ids, true)
    try {
      const result = await mutations.registerReshipments.mutateAsync(items)
      const skippedById = new Map(
        result.skipped.map(skip => [skip.claimId, skip.message])
      )
      setDrafts(prev => {
        const next = { ...prev }
        ids.forEach(id => {
          const message = skippedById.get(id)
          if (message) next[id] = { ...next[id], error: message }
          else delete next[id]
        })
        return next
      })
      setSelected(prev => {
        const next = new Set(prev)
        ids.forEach(id => {
          if (!skippedById.has(id)) next.delete(id)
        })
        return next
      })
      /*
        결과는 토스트가 아니라 목록 위 결과 배너 — 시안 11 「주문 관리 상품준비중과 같은 송장 등록 패턴」 ·
        1220 토스트 시안 17 「띄우지 않는 곳」(판매 관리 [N건 송장 등록] = 목록 위 결과 배너).
        제외된 행은 선택이 남고 송장 칸에 사유가 붙는다
      */
      if (result.succeeded > 0) {
        setReshipBanner({
          tone: "success",
          content: (
            <>
              <b>{result.succeeded}건이 재발송 중으로 바뀌었어요.</b> 도착이
              확인되면 완료로 넘어가요.
              {result.skipped.length > 0 && (
                <>
                  {" "}
                  <b>제외 {result.skipped.length}건</b>은 송장 칸의 사유를
                  확인해 주세요.
                </>
              )}
            </>
          ),
        })
      } else if (result.skipped.length > 0) {
        setReshipBanner({
          tone: "danger",
          content: (
            <>
              <b>재발송 송장을 등록하지 못했어요.</b> 오류{" "}
              {result.skipped.length}건 · 송장 칸의 사유를 확인해 주세요.
            </>
          ),
        })
      }
    } catch {
      // 토스트는 apiInstance가 띄운다
    } finally {
      markBusy(ids, false)
    }
  }

  const registerTargets = rows.filter(
    row =>
      selected.has(row.claimId) &&
      row.actions.canRegisterReshipment &&
      isDraftFilled(drafts[row.claimId])
  )
  const errorCount = rows.filter(row => drafts[row.claimId]?.error).length

  const detailIndex = rows.findIndex(row => row.claimId === detailId)

  const hasCondition =
    params.keyword !== "" ||
    params.reason !== "" ||
    params.types.length !== 2 ||
    params.period !== CLAIM_INITIAL_PARAMS.period
  const isEmpty = !isLoading && rows.length === 0
  const neverHadClaims = (summary?.tabCounts.ALL ?? 0) === 0 && !hasCondition

  const emptyState = (
    <ClaimEmptyState
      hasCondition={!neverHadClaims}
      tab={params.tab}
      keyword={params.keyword}
      onReset={reset}
    />
  )

  const groupCount = new Set(
    rows
      .filter(row => (row.collection?.size ?? 0) > 1)
      .map(row => row.collection?.collectionId)
  ).size

  return (
    <ListViewWrapper>
      <ClaimsHeader
        tab={params.tab}
        summary={summary}
        onSelectTab={handleTab}
      />

      <ClaimStatusTabs
        tab={params.tab}
        counts={summary?.tabCounts}
        onChange={handleTab}
      />

      <ClaimFilters
        params={params}
        keyword={localParams.keyword}
        typeCounts={summary?.typeCounts}
        onChange={changeParams}
        onKeywordChange={keyword => updateLocalParam("keyword", keyword)}
        onSearch={update}
        onReset={reset}
      />

      {overYear && (
        <Notice tone="danger" className="mb-3">
          조회 기간은 최대 1년이고 시작일이 종료일보다 늦을 수 없어요. 기간을
          다시 선택해 주세요.
        </Notice>
      )}

      {!neverHadClaims && (
        <TabNotices
          tab={params.tab}
          hasDisputed={rows.some(isReshipDisputed)}
        />
      )}

      {params.tab === "RESHIP" && !neverHadClaims && (
        <>
          <div className="mb-3 flex flex-wrap items-center gap-2">
            <Btn
              variant="primary"
              disabled={registerTargets.length === 0}
              isLoading={mutations.registerReshipments.isPending}
              onClick={() => registerRows(registerTargets)}
            >
              {registerTargets.length}건 송장 등록
            </Btn>
            <Btn
              variant="secondary"
              disabled={selected.size === 0}
              onClick={() => setSelected(new Set())}
            >
              선택 해제
            </Btn>
            <span className="ml-1 text-[12px] text-sz-n-500">
              {errorCount > 0 ? (
                <span className="text-sz-danger-text">
                  오류 {errorCount}건 제외
                </span>
              ) : (
                `입력된 ${registerTargets.length}건만 등록돼요`
              )}
            </span>
            <span className="ml-auto flex gap-2">
              <Btn variant="secondary" onClick={() => setExportOpen(true)}>
                재발송 목록 다운로드
              </Btn>
              <Btn variant="secondary" onClick={() => setUploadOpen(true)}>
                송장 일괄 업로드
              </Btn>
            </span>
          </div>
          <Notice tone="neutral" className="mb-3">
            <b className="font-semibold">
              재발송비는 브랜드 수취액에 더해져요.
            </b>{" "}
            리워드 기준 판매 금액에는 들어가지 않아요.{" "}
            <b className="font-semibold">결제가 필요한 반려 건</b>은 결제 뒤에
            나타나요.
          </Notice>
          {reshipBanner && (
            <Notice
              tone={reshipBanner.tone}
              className="mb-3 flex items-center gap-3 text-[11px]"
            >
              <div className="flex-1 [&_b]:font-semibold">
                {reshipBanner.content}
              </div>
              <button
                type="button"
                aria-label="안내 닫기"
                onClick={() => setReshipBanner(null)}
                className="shrink-0 cursor-pointer opacity-60 hover:opacity-100"
              >
                <X className="size-3.5" aria-hidden />
              </button>
            </Notice>
          )}
        </>
      )}

      <div className="overflow-hidden rounded-[8px] border border-sz-n-200 bg-white">
        {!(isEmpty && neverHadClaims) && (
          <div className="flex shrink-0 items-center justify-between border-b border-sz-n-200 px-4 py-2.5">
            <span className="text-[12px] text-sz-n-600">
              {params.tab === "ALL" || params.tab === "DONE" ? (
                <>
                  {params.tab === "ALL" ? "총" : "완료"}{" "}
                  <b className="text-sz-n-900">{pageInfo.totalResults}</b>건 ·{" "}
                  <span className="text-sz-n-500">
                    조회기간 {dayjs(params.from).format("YYYY.MM.DD")}~
                    {dayjs(params.to).format("MM.DD")}
                  </span>
                </>
              ) : (
                <>
                  {CLAIM_TAB_LABEL[params.tab]}{" "}
                  <b className="text-sz-n-900">{pageInfo.totalResults}</b>건
                  {groupCount > 0 && (
                    <span className="text-sz-n-500">
                      {" "}
                      · 회수 그룹 {groupCount}건 포함
                    </span>
                  )}
                  {params.tab === "COLLECT_WAIT" && (
                    <span className="text-sz-n-500"> · 오래된 건부터</span>
                  )}
                </>
              )}
            </span>
            <div className="flex items-center gap-2">
              <select
                aria-label="정렬"
                value={params.tab}
                disabled
                style={SELECT_CHEVRON_STYLE}
                className={SELECT_SM_CLASS}
                title="탭마다 정렬이 정해져 있어요"
              >
                <option value={params.tab}>
                  {TAB_ORDER_LABEL[params.tab]}
                </option>
              </select>
              <select
                aria-label="표시 건수"
                value={params.size}
                onChange={event =>
                  changeParams({ size: Number(event.target.value), page: 1 })
                }
                style={SELECT_CHEVRON_STYLE}
                className={SELECT_SM_CLASS}
              >
                {CLAIM_PAGE_SIZES.map(size => (
                  <option key={size} value={size}>
                    {size}건씩
                  </option>
                ))}
              </select>
            </div>
          </div>
        )}

        {isEmpty && neverHadClaims ? (
          emptyState
        ) : (
          <ClaimTable
            tab={params.tab}
            rows={rows}
            selected={selected}
            onToggleSelect={toggleSelect}
            onRowClick={row => setDetailId(row.claimId)}
            onConfirmReceipt={handleConfirmReceipt}
            onInspect={row => setDetailId(row.claimId)}
            drafts={drafts}
            onDraftChange={handleDraftChange}
            onRegisterOne={row => registerRows([row])}
            busyIds={busyIds}
            emptyState={emptyState}
          />
        )}

        {pageInfo.totalPages > 0 && rows.length > 0 && (
          <div className="flex justify-center border-t border-sz-n-200 p-3">
            <Pagination {...pageInfo} />
          </div>
        )}
      </div>

      {detailId !== null && (
        <ClaimDetailModal
          claimId={detailId}
          onClose={() => setDetailId(null)}
          onOpenClaim={setDetailId}
          onPrev={
            detailIndex > 0
              ? () => setDetailId(rows[detailIndex - 1].claimId)
              : undefined
          }
          onNext={
            detailIndex >= 0 && detailIndex < rows.length - 1
              ? () => setDetailId(rows[detailIndex + 1].claimId)
              : undefined
          }
        />
      )}

      <ReshipExportModal
        isOpen={exportOpen}
        claimIds={Array.from(selected)}
        totalCount={summary?.tabCounts.RESHIP ?? 0}
        onClose={() => setExportOpen(false)}
      />

      <ReshipUploadModal
        isOpen={uploadOpen}
        onClose={() => setUploadOpen(false)}
        onFill={parsed => {
          const onPage = new Set(rows.map(row => row.claimId))
          const filled = parsed.filter(
            row => row.claimId !== null && onPage.has(row.claimId)
          )
          setDrafts(prev => {
            const next = { ...prev }
            filled.forEach(row => {
              next[row.claimId as number] = {
                carrier: row.carrier ?? "",
                trackingNumber: row.trackingNumber,
              }
            })
            return next
          })
          toggleSelect(
            filled.map(row => row.claimId as number),
            true
          )
          const outside = parsed.length - filled.length
          toast.neutral(
            `${filled.length}건을 목록에 채웠어요${
              outside > 0 ? ` · 이 페이지에 없는 ${outside}건 제외` : ""
            }. 확인한 뒤 [송장 등록]으로 확정해 주세요.`
          )
        }}
      />
    </ListViewWrapper>
  )
}

/** 탭별 상단 안내 — 시안 각 탭의 `.notice.neutral` 문구 그대로 */
function TabNotices(props: { tab: ClaimTab; hasDisputed: boolean }) {
  // 검수 기한 = 반품을 돌려받은 날 + N영업일(서버 `policy-values`) — 2026-11-10 자동 입고 폐지, 기한 안에 판정이 없으면 반품은 자동 승인
  const { data: policy } = usePolicyValues()
  const text: Partial<Record<ClaimTab, ReactNode>> = {
    COLLECTING: (
      <>
        <b className="font-semibold">회수 추적은 자동으로 갱신돼요.</b> 물건이
        도착하면 <b className="font-semibold">입고·검수</b> 탭에서 처리해
        주세요.
      </>
    ),
    INSPECTION: (
      <>
        <b className="font-semibold">
          도착일부터 {businessDaysText(policy?.claimInspectDueBusinessDays)}{" "}
          안에 검수를 완료
        </b>
        해 주세요. 기한이 지나면 반품은{" "}
        <b className="font-semibold">자동 승인되고 환불</b>돼요. 교환은 알림을
        세 번 보내도 판정이 없으면{" "}
        <b className="font-semibold">운영팀이 환불</b>해요.
      </>
    ),
    RESHIP: (
      <>
        송장을 등록하면 <b className="font-semibold">재발송 중</b>으로 바뀌고,
        도착하면 완료돼요. <b className="font-semibold">반려 반송</b>은 교환
        옵션이 아니라 <b className="font-semibold">회수한 원래 상품</b>을 그대로
        보내야 해요.
        {props.hasDisputed && (
          <>
            {" "}
            <b className="font-semibold">이의 접수</b> 건은 운영팀이 확인을
            마치면 보낼 수 있어요.
          </>
        )}
      </>
    ),
    REJECT_HOLD: (
      <>
        <b className="font-semibold">
          소비자가 재발송비를 결제하면 재발송 탭으로 옮겨져요.
        </b>{" "}
        결제가 없으면 SHOWROOMZ가 소비자에게{" "}
        <b className="font-semibold">2회 이상 고지</b>하고,{" "}
        <b className="font-semibold">최종 고지일로부터 3개월간</b> 상품을
        보관해요. 보관 기한까지 반환 요청을 기다려요.
      </>
    ),
    DONE: (
      <>
        <b className="font-semibold">종료된 건이에요.</b> 환불 금액은{" "}
        <b className="font-semibold">PG가 자동으로 처리한 결과</b>이고 정산에
        반영돼요. 이 화면에서 수정할 수 없어요.
      </>
    ),
  }
  const content = text[props.tab]
  if (!content) return null
  return (
    <Notice tone="neutral" className="mb-3">
      {content}
    </Notice>
  )
}
