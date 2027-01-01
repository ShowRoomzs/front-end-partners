import {
  SELECT_SM_CHEVRON_STYLE,
  SELECT_SM_CLASS,
} from "@/common/constants/selectStyle"
import SearchEmpty from "@/common/components/SearchEmpty/SearchEmpty"
import ListViewWrapper from "@/common/components/ListViewWrapper/ListViewWrapper"
import Table from "@/common/components/Table/Table"
import { usePaginationInfo } from "@/common/hooks/usePaginationInfo"
import { useParams } from "@/common/hooks/useParams"
import Btn from "@/features/contracts/components/shared/Btn"
import InquiryQueryRow from "@/features/productInquiry/components/InquiryQueryRow/InquiryQueryRow"
import InquiryStatusTabs from "@/features/productInquiry/components/InquiryStatusTabs/InquiryStatusTabs"
import { PRODUCT_INQUIRY_COLUMNS } from "@/features/productInquiry/constants/columns"
import {
  INQUIRY_EMPTY_COUNTS,
  INQUIRY_INITIAL_PARAMS,
  INQUIRY_PAGE_SIZES,
  INQUIRY_SORT_OPTIONS,
  INQUIRY_TYPE_OPTIONS,
  INQUIRY_VISIBILITY_OPTIONS,
} from "@/features/productInquiry/constants/params"
import { useGetProductInquiryList } from "@/features/productInquiry/hooks/useGetProductInquiryList"
import type {
  InquirySort,
  InquiryStatusFilter,
  InquiryVisibility,
  ProductInquiryListItem,
  ProductInquiryListParams,
  ProductInquiryTypeCode,
} from "@/features/productInquiry/types"
import { useCallback, useEffect, useMemo } from "react"
import { useLocation, useNavigate } from "react-router-dom"
import { GuideButton } from "@/features/guide"

export const INQUIRY_LIST_PATH = "/inquiry/product"
/** 답변 템플릿 목록 — 사이드바는 늘리지 않고 문의 목록의 [답변 템플릿]으로 들어간다(T1) */
export const TEMPLATE_LIST_PATH = "/inquiry/template"

/**
 * A1~A3 — 상품 문의 목록(파트너센터).
 *
 * 어드민의 모니터링 화면과 짝을 이루지만 주체가 다르다. 여기서 브랜드는 **답변하는
 * 쪽**이고, 삭제는 요청까지만 할 수 있다. 그래서 목록에 관리 열이 없다.
 * 상태값·색·컬럼은 어드민(§18)을 정본으로 따른다 — 같은 상태가 서피스마다 다른 색이면
 * 3서피스를 오가는 운영 소통에서 혼선이 생긴다.
 *
 * 1220(07-inquiries rev.6 · U-2): 필터 패널 → 조회 한 줄(문의 유형 · 공개여부 · 검색) · 칩은 상태 하나 ·
 * 「공개여부」 · 「답변일」 열 삭제 · 답변 대기 경과 · 제목 줄 오른쪽 [답변 템플릿].
 * 서버는 유형 · 공개여부를 다중선택으로 받지만 조회 줄은 하나씩 고른다(빈 배열 = 전체).
 */
export default function ProductInquiryListPage() {
  const navigate = useNavigate()
  const location = useLocation()
  const {
    params,
    localParams,
    update,
    updateParam,
    updateParams,
    updateLocalParam,
    reset,
  } = useParams<ProductInquiryListParams>(INQUIRY_INITIAL_PARAMS)

  // 이 화면이 열려 있을 때 알림(`?status=WAITING`)을 눌러도 그 칩으로 바뀐다 — useParams는 주소를 처음에만 읽는다
  const urlStatus = new URLSearchParams(location.search).get("status")
  useEffect(() => {
    if (urlStatus && urlStatus !== params.status) {
      updateParams({ status: urlStatus as InquiryStatusFilter, page: 1 })
    }
    // 주소의 상태가 바뀔 때만 맞춘다
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [urlStatus])

  const { data: inquiryList, isLoading } = useGetProductInquiryList(params)

  const counts = inquiryList?.statusCounts ?? INQUIRY_EMPTY_COUNTS

  const pageInfo = usePaginationInfo({
    data: inquiryList?.pageInfo,
    onPageChange: page => {
      updateParam("page", page)
    },
  })

  const handleRowClick = useCallback(
    (record: ProductInquiryListItem) => {
      /*
        목록 쿼리스트링을 그대로 들고 간다. 상세는 이 조건으로 이전/다음을 계산하고
        목록 버튼은 같은 탭·필터·페이지로 되돌아온다.
      */
      navigate({
        pathname: `${INQUIRY_LIST_PATH}/${record.inquiryId}`,
        search: location.search,
      })
    },
    [navigate, location.search]
  )

  // 조건을 바꾸면 페이지도 1로 — 3페이지에서 건수 적은 조건으로 옮기면 빈 목록이 뜬다
  const handleStatusChange = useCallback(
    (status: InquiryStatusFilter) => {
      updateParams({ status, page: 1 })
    },
    [updateParams]
  )

  const handleTypeChange = useCallback(
    (code: string) => {
      updateParams({
        types: code ? [code as ProductInquiryTypeCode] : [],
        page: 1,
      })
    },
    [updateParams]
  )

  const handleVisibilityChange = useCallback(
    (code: string) => {
      updateParams({
        visibilities: code ? [code as InquiryVisibility] : [],
        page: 1,
      })
    },
    [updateParams]
  )

  const handleSortChange = useCallback(
    (sort: InquirySort) => {
      updateParams({ sort, page: 1 })
    },
    [updateParams]
  )

  const handleSizeChange = useCallback(
    (size: number) => {
      updateParams({ size, page: 1 })
    },
    [updateParams]
  )

  const hasCondition =
    !!params.keyword ||
    params.types.length > 0 ||
    params.visibilities.length > 0

  // 시안 A3 — 문의가 하나도 없으면 건수 줄 · 표 머리 없이 안내만
  const hasNoInquiry =
    !isLoading && !!inquiryList && !hasCondition && counts.all === 0

  /*
    빈 상태는 두 가지다 — 조건이 빗나간 것과 아직 아무 문의도 없는 것.
    문의는 소비자가 만드는 것이라 문의가 없을 때는 버튼을 두지 않는다(§23-2 · AK-30).
  */
  const emptyState = useMemo(
    () =>
      hasCondition ? (
        <SearchEmpty onReset={reset} />
      ) : (
        <div className="px-6 py-[72px] text-center">
          <div className="mb-1 text-[13px] font-semibold text-sz-n-700">
            아직 문의가 없어요
          </div>
          <div className="text-[12px] text-sz-n-500">
            소비자가 상품 상세에서 문의를 남기면 여기에 보여요
          </div>
        </div>
      ),
    [hasCondition, reset]
  )

  return (
    <ListViewWrapper>
      {/*
        셸이 아니라 화면이 제목을 그린다 — GNB 라벨(문의 관리)과 화면 이름(상품 문의)이
        다르고 설명 줄이 붙기 때문이다(MainLayout의 SELF_TITLED_PREFIXES).
      */}
      <div className="mb-4 flex shrink-0 items-start justify-between gap-4">
        <div className="min-w-0">
          <h1 className="text-[20px] font-semibold text-sz-n-900">상품 문의</h1>
          <p className="mt-0.5 text-[12px] text-sz-n-600">
            소비자가 상품 상세에서 남긴 문의에 답변해요.
          </p>
        </div>
        {/* 시안 07 `.ug-rt` — [사용 가이드] [답변 템플릿] */}
        <div className="flex flex-none items-center gap-2">
          <GuideButton />
          <Btn variant="secondary" onClick={() => navigate(TEMPLATE_LIST_PATH)}>
            답변 템플릿
          </Btn>
        </div>
      </div>

      <InquiryStatusTabs
        status={params.status}
        onStatusChange={handleStatusChange}
        counts={counts}
      />

      <InquiryQueryRow
        selects={[
          {
            label: "문의 유형",
            allLabel: "문의 유형 전체",
            value: params.types[0] ?? "",
            options: INQUIRY_TYPE_OPTIONS,
            onChange: handleTypeChange,
          },
          {
            label: "공개여부",
            allLabel: "공개여부 전체",
            value: params.visibilities[0] ?? "",
            options: INQUIRY_VISIBILITY_OPTIONS,
            onChange: handleVisibilityChange,
          },
        ]}
        keyword={localParams.keyword}
        placeholder="상품명 · 질문 검색"
        onKeywordChange={keyword => updateLocalParam("keyword", keyword)}
        onSearch={update}
        onReset={reset}
      />

      {hasNoInquiry ? (
        <div className="rounded-[8px] border border-sz-n-200 bg-white">
          {emptyState}
        </div>
      ) : (
        <div className="flex flex-col overflow-clip rounded-[8px] border border-sz-n-200 bg-white">
          <div className="flex shrink-0 items-center justify-between border-b border-sz-n-200 px-4 py-2.5">
            <span className="text-[12px] text-sz-n-600">
              총 <b className="text-sz-n-900">{pageInfo.totalResults}</b>건
              {/*
              답변 대기는 마켓 전체 기준이라 탭·필터를 걸어도 값이 흔들리지 않는다 —
              "지금 내가 답해야 할 총량"이라 지금 보고 있는 범위와는 무관해야 한다.
              0건이면 문구 자체를 붙이지 않는다.
            */}
              {!!inquiryList?.waitingCount && (
                <>
                  {" · 답변 대기 "}
                  <b className="text-sz-n-900">{inquiryList.waitingCount}</b>건
                </>
              )}
            </span>

            <div className="flex items-center gap-2">
              <select
                aria-label="정렬"
                value={params.sort}
                onChange={event =>
                  handleSortChange(event.target.value as InquirySort)
                }
                style={SELECT_SM_CHEVRON_STYLE}
                className={SELECT_SM_CLASS}
              >
                {INQUIRY_SORT_OPTIONS.map(option => (
                  <option key={option.value} value={option.value}>
                    {option.label}
                  </option>
                ))}
              </select>

              <select
                aria-label="표시 건수"
                value={params.size}
                onChange={event => handleSizeChange(Number(event.target.value))}
                style={SELECT_SM_CHEVRON_STYLE}
                className={SELECT_SM_CLASS}
              >
                {INQUIRY_PAGE_SIZES.map(size => (
                  <option key={size} value={size}>
                    {size}건씩
                  </option>
                ))}
              </select>
            </div>
          </div>

          <Table<ProductInquiryListItem, "inquiryId">
            rowKey="inquiryId"
            columns={PRODUCT_INQUIRY_COLUMNS}
            data={inquiryList?.content ?? []}
            pageInfo={pageInfo}
            isLoading={isLoading}
            onRowClick={handleRowClick}
            emptyState={emptyState}
            fitWidth
            // 시안 `.pager` — 좌측에 합계가 없으므로 페이저를 가운데 둔다
            footerAlign="center"
            bodyClassName="overflow-hidden whitespace-nowrap"
            headerClassName="whitespace-nowrap font-semibold tracking-[.2px]"
            /*
            시안 `tbody td{padding:13px 16px;border-top:1px solid n-100}` —
            공용 기본값(8px 패딩 · n-200 구분선)보다 행이 높고 선이 옅다.
          */
            cellClassName="border-sz-n-100 py-[13px]"
            // 시안 `tbody tr:hover{background:accent-50}` — 공용 기본은 무채색이다
            rowClassName="hover:bg-sz-accent-50"
          />
        </div>
      )}
    </ListViewWrapper>
  )
}
