import ListViewWrapper from "@/common/components/ListViewWrapper/ListViewWrapper"
import Table from "@/common/components/Table/Table"
import type { Columns } from "@/common/components/Table/types"
import { usePaginationInfo } from "@/common/hooks/usePaginationInfo"
import { useParams } from "@/common/hooks/useParams"
import { queryClient } from "@/common/lib/queryClient"
import ProductDeleteModal from "@/features/productManagement/components/ProductDeleteModal/ProductDeleteModal"
import RegisterBlockedState from "@/features/productManagement/components/RegisterBlockedState/RegisterBlockedState"
import ProductStatusFilter from "@/features/productManagement/components/ProductStatusFilter/ProductStatusFilter"
import { PRODUCT_LIST_COLUMNS } from "@/features/productManagement/constants/columns"
import {
  DELETE_BLOCKED_TOOLTIP,
  PRODUCT_SORT_OPTIONS,
} from "@/features/productManagement/constants/params"
import { PRODUCT_QUERY_KEYS } from "@/features/productManagement/constants/queryKeys"
import { useGetProductList } from "@/features/productManagement/hooks/useGetProductList"
import {
  productService,
  type ProductDisplayStatus,
  type ProductGroupBuyStatus,
  type ProductItem,
  type ProductListParams,
  type ProductListSortType,
} from "@/features/productManagement/services/productService"
import { isDeleteBlocked } from "@/features/productManagement/utils/productPermission"
import { SUSPENSION_COPY, useAccountSuspension } from "@/features/suspension"
import { cn } from "@/lib/utils"
import { useCallback, useMemo, useState } from "react"
import toast from "@/common/lib/toast"
import { useNavigate } from "react-router-dom"
import { GuideButton } from "@/features/guide"

const PAGE_SIZE_OPTIONS = [20, 50, 100]

// 디자인시스템 `select` 갈매기표(시안 `.sel-sm` 채운 삼각형 대신, 11-20 사용자 결정)
const SELECT_CHEVRON_STYLE = {
  backgroundImage:
    "url(\"data:image/svg+xml;charset=UTF-8,%3Csvg xmlns='http://www.w3.org/2000/svg' width='10' height='6' viewBox='0 0 10 6' fill='none'%3E%3Cpath d='M1 1L5 5L9 1' stroke='%235B5F68' stroke-width='1.5' stroke-linecap='round' stroke-linejoin='round'/%3E%3C/svg%3E\")",
  backgroundRepeat: "no-repeat",
  backgroundPosition: "right 10px center",
}

const EMPTY_DISPLAY_COUNTS = {
  all: 0,
  display: 0,
  hidden: 0,
  pendingReview: 0,
  hideRequest: 0,
}

const EMPTY_GROUP_BUY_COUNTS = {
  all: 0,
  preparing: 0,
  ready: 0,
  inProgress: 0,
  notConnected: 0,
}

const INITIAL_PARAMS: ProductListParams = {
  displayStatus: null,
  groupBuyStatus: null,
  keyword: "",
  sortType: "CREATED_AT",
  page: 1,
  size: 20,
}

const ACTION_BUTTON_CLASS =
  "inline-flex h-7 items-center justify-center rounded-[6px] border border-sz-n-300 bg-white px-3.5 text-[11px] font-medium text-sz-n-700 hover:enabled:border-sz-n-400 hover:enabled:bg-sz-n-100"

interface ProductListPageProps {
  /**
   * 시안 15 S2b — 정지 중 `/product/register`로 직접 들어오면 등록 폼 대신 이 목록 골격을 그리고
   * 표 본문만 차단 빈 상태로 바꾼다(필터 · 카운트는 그대로 · 「총 0건」).
   */
  registerBlocked?: boolean
}

export default function ProductListPage(props: ProductListPageProps) {
  const { registerBlocked = false } = props
  const navigate = useNavigate()
  // 정지 중 [+ 상품 등록]은 숨기지 않고 비활성 + 툴팁(시안 15 S2) — 기존 상품 수정 · 삭제는 평소대로
  const { isSuspended } = useAccountSuspension()
  const { params, localParams, update, updateParam, updateLocalParam, reset } =
    useParams<ProductListParams>(INITIAL_PARAMS)

  const { data: productList, isLoading } = useGetProductList(params)
  /** C1 삭제 창 대상 */
  const [deleteTarget, setDeleteTarget] = useState<ProductItem | null>(null)
  const [isDeleting, setIsDeleting] = useState(false)

  const displayCounts = productList?.displayStatusCounts ?? EMPTY_DISPLAY_COUNTS
  const groupBuyCounts =
    productList?.groupBuyStatusCounts ?? EMPTY_GROUP_BUY_COUNTS

  const pageInfo = usePaginationInfo({
    data: registerBlocked ? undefined : productList?.pageInfo,
    onPageChange: page => {
      updateParam("page", page)
    },
  })

  const handleClickRow = useCallback(
    (record: ProductItem) => {
      navigate(`/product/edit/${record.productId}`)
    },
    [navigate]
  )

  /** C1 [삭제] — 목록에 남고 「상품을 삭제했어요」(04 rev.35 1-03) */
  const handleDelete = useCallback(async () => {
    if (!deleteTarget) {
      return
    }
    try {
      setIsDeleting(true)
      await productService.deleteProduct(deleteTarget.productId)
    } catch {
      // 막힌 상품(409) · 그 밖의 실패는 서비스가 토스트로 알렸다 — 창을 닫고 목록을 다시 받는다
      setDeleteTarget(null)
      queryClient.invalidateQueries({
        queryKey: [PRODUCT_QUERY_KEYS.PRODUCT_LIST],
      })
      return
    } finally {
      setIsDeleting(false)
    }
    setDeleteTarget(null)
    toast.success("상품을 삭제했어요")
    queryClient.invalidateQueries({
      queryKey: [PRODUCT_QUERY_KEYS.PRODUCT_LIST],
    })
  }, [deleteTarget])

  /** 시안 A2 — 머리글은 그대로 두고 본문 자리만 빈 상태로 바꾼다 */
  const emptyState = useMemo(
    () => (
      <div className="px-6 py-[72px] text-center">
        <div className="mb-2.5 text-[28px] leading-none text-sz-n-300">⌕</div>
        <div className="mb-1 text-[13px] font-semibold text-sz-n-700">
          검색 결과가 없어요
        </div>
        <div className="text-[12px] text-sz-n-500">
          다른 검색어로 찾아보세요
        </div>
      </div>
    ),
    []
  )

  /** 관리 열은 행 클릭(수정 이동)과 충돌하므로 preventRowClick으로 분리한다 */
  const columns = useMemo<Columns<ProductItem>>(
    () => [
      ...PRODUCT_LIST_COLUMNS,
      {
        key: "productId",
        label: "관리",
        align: "center",
        width: 150,
        preventRowClick: true,
        render: (_value, record) => {
          // 삭제 차단은 공구 상태만으로 판단한다 — 진열 상태와 무관(§11-10)
          const deleteBlocked = isDeleteBlocked(record.groupBuyStatus)
          return (
            <div className="flex justify-center gap-1.5">
              <button
                type="button"
                onClick={() => handleClickRow(record)}
                className={ACTION_BUTTON_CLASS}
              >
                수정
              </button>
              <button
                type="button"
                disabled={deleteBlocked}
                title={deleteBlocked ? DELETE_BLOCKED_TOOLTIP : undefined}
                onClick={() => setDeleteTarget(record)}
                className={cn(
                  ACTION_BUTTON_CLASS,
                  deleteBlocked
                    ? "cursor-not-allowed border-sz-n-200 bg-sz-n-100 text-sz-n-400"
                    : "text-sz-danger-text hover:enabled:border-sz-danger-text hover:enabled:bg-sz-danger-bg"
                )}
              >
                삭제
              </button>
            </div>
          )
        },
      },
    ],
    [handleClickRow]
  )

  return (
    <ListViewWrapper>
      {/*
        시안 `.page-h` — 제목·설명 왼쪽, 주 액션 오른쪽(아래 정렬).

        제목을 화면이 직접 그린다. GNB 라벨은 `상품 관리`인데 화면 이름은 `상품 목록`이고
        설명 줄이 붙어서, 셸이 메뉴 라벨로 그리는 H1로는 둘 다 표현할 수 없다
        (MainLayout의 SELF_TITLED_PREFIXES).
      */}
      <div className="mb-4 flex shrink-0 items-end justify-between gap-4">
        <div>
          <h1 className="text-[20px] font-semibold text-sz-n-900">상품 목록</h1>
          <p className="mt-0.5 text-[12px] text-sz-n-600">
            등록된 상품을 확인하고 관리해요.
          </p>
        </div>
        {/* 시안 04 `.ug-rt` — [사용 가이드] 다음에 주 액션 */}
        <div className="flex flex-none items-center gap-2">
          <GuideButton />
          <button
            type="button"
            disabled={isSuspended}
            title={isSuspended ? SUSPENSION_COPY.blockedTooltip : undefined}
            onClick={() => navigate("/product/register")}
            className="inline-flex h-8 items-center rounded-[6px] bg-sz-accent-500 px-3.5 text-[12px] font-medium text-white hover:enabled:bg-sz-accent-600 disabled:cursor-not-allowed disabled:bg-sz-n-200 disabled:text-sz-n-400"
          >
            + 상품 등록
          </button>
        </div>
      </div>

      <ProductStatusFilter
        displayStatus={params.displayStatus}
        onDisplayStatusChange={(status: ProductDisplayStatus | null) =>
          updateParam("displayStatus", status)
        }
        displayCounts={displayCounts}
        groupBuyStatus={params.groupBuyStatus}
        onGroupBuyStatusChange={(status: ProductGroupBuyStatus | null) =>
          updateParam("groupBuyStatus", status)
        }
        groupBuyCounts={groupBuyCounts}
        keyword={localParams.keyword}
        onKeywordChange={keyword => updateLocalParam("keyword", keyword)}
        onSearch={update}
        onReset={reset}
      />

      <div className="flex flex-col overflow-clip rounded-[8px] border border-sz-n-200 bg-white">
        <div className="flex shrink-0 items-center justify-between border-b border-sz-n-200 px-4 py-2.5">
          <span className="text-[12px] text-sz-n-600">
            총 <b className="text-sz-n-900">{pageInfo.totalResults}</b>건
          </span>
          <div className="flex items-center gap-2">
            <select
              value={params.sortType}
              onChange={event =>
                updateParam(
                  "sortType",
                  event.target.value as ProductListSortType
                )
              }
              style={SELECT_CHEVRON_STYLE}
              className="h-8 appearance-none rounded-[6px] border border-sz-n-300 bg-white pl-2.5 pr-8 text-[13px] text-sz-n-900 outline-none"
            >
              {PRODUCT_SORT_OPTIONS.map(option => (
                <option key={option.value} value={option.value}>
                  {option.label}
                </option>
              ))}
            </select>
            <select
              value={params.size}
              onChange={event =>
                updateParam("size", Number(event.target.value))
              }
              style={SELECT_CHEVRON_STYLE}
              className="h-8 appearance-none rounded-[6px] border border-sz-n-300 bg-white pl-2.5 pr-8 text-[13px] text-sz-n-900 outline-none"
            >
              {PAGE_SIZE_OPTIONS.map(size => (
                <option key={size} value={size}>
                  {size}건
                </option>
              ))}
            </select>
          </div>
        </div>

        <Table<ProductItem, "productId">
          rowKey="productId"
          columns={columns}
          data={registerBlocked ? [] : (productList?.content ?? [])}
          pageInfo={pageInfo}
          isLoading={!registerBlocked && isLoading}
          onRowClick={handleClickRow}
          emptyState={registerBlocked ? <RegisterBlockedState /> : emptyState}
          fitWidth
          // 좌측 합계가 툴바로 올라가 있어 푸터에는 페이저뿐이다 — 가운데로 둔다
          footerAlign="center"
          bodyClassName="overflow-hidden whitespace-nowrap"
          headerClassName="whitespace-nowrap"
        />
      </div>

      {deleteTarget && (
        <ProductDeleteModal
          productName={deleteTarget.name}
          isDeleting={isDeleting}
          onClose={() => setDeleteTarget(null)}
          onDelete={handleDelete}
        />
      )}
    </ListViewWrapper>
  )
}
