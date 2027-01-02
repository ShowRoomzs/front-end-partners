import { useCallback, useEffect, useMemo, useRef, useState } from "react"
import TableHeader from "./TableHeader"
import TableBody from "./TableBody"
import TableFooter from "./TableFooter"
import Pagination from "@/common/components/Pagination/Pagination"
import { produce, type Draft } from "immer"
import { Checkbox } from "@/components/ui/checkbox"
import ScrollBar from "../ScrollBar/ScrollBar"
import type { TableKey, TableProps } from "@/common/components/Table/types"
import { Loader2Icon } from "lucide-react"
import { useSyncHorizontalScroll } from "@/common/hooks/useSyncHorizontalScroll"
import { getColumnKeyWithLabel } from "@/common/components/Table/config"
import { cn } from "@/lib/utils"

const MAX_TABLE_WIDTH = 1760 // 최대 테이블 너비

export default function Table<T, K extends keyof T = keyof T>(
  props: TableProps<T, K>
) {
  const {
    columns: originColumns = [],
    data = [],
    renderFooter,
    showCheckbox,
    checkedKeys: originCheckedKeys = [],
    onCheckedKeysChange,
    onRowClick,
    pageInfo,
    rowKey,
    isLoading = false,
    sortOption,
    bodyClassName = "",
    headerClassName = "",
    onSortChange,
    emptyState,
    fitWidth = false,
    footerAlign = "between",
    cellClassName = "",
    rowClassName = "",
  } = props
  const [checkedKeys, setCheckedKeys] = useState<Array<T[K]>>(
    originCheckedKeys as Array<T[K]>
  )
  const [colWidths, setColWidths] = useState<Record<string, number>>({})
  const [isMounted, setIsMounted] = useState(false)
  const [headerScrollRef, bodyScrollRef] = useSyncHorizontalScroll()
  const bodyTableRef = useRef<HTMLTableElement>(null)
  const headerTableRef = useRef<HTMLTableElement>(null)

  const hasData = data.length > 0

  useEffect(() => {
    if (!onCheckedKeysChange) {
      return
    }
    onCheckedKeysChange(checkedKeys)
  }, [checkedKeys, onCheckedKeysChange])

  useEffect(() => {
    setCheckedKeys(prev => {
      const prevSet = new Set(prev)
      if (
        originCheckedKeys.length === prev.length &&
        originCheckedKeys.every(key => prevSet.has(key))
      ) {
        return prev
      }

      return originCheckedKeys as Array<T[K]>
    })
  }, [originCheckedKeys])

  const handleChangeAllCheckbox = useCallback(
    (newChecked: boolean) => {
      if (!rowKey) {
        return
      }
      if (newChecked) {
        const newCheckedKeys = data.map(item => item[rowKey] as T[K])
        setCheckedKeys(newCheckedKeys)
      } else {
        setCheckedKeys([])
      }
    },
    [data, rowKey]
  )

  const handleChangeCheckbox = useCallback(
    (record: T, newChecked: boolean) => {
      setCheckedKeys(
        produce(draft => {
          if (!draft || !rowKey) {
            return
          }
          const value = record[rowKey] as Draft<T[K]>
          if (newChecked) {
            const index = draft.indexOf(value)
            if (index === -1) {
              draft.push(value)
            }
          } else {
            const index = draft.indexOf(value)
            if (index > -1) {
              draft.splice(index, 1)
            }
          }
        })
      )
    },
    [rowKey]
  )

  const columns = useMemo(() => {
    let columns = originColumns
    const hasAllWidth = columns.every(col => col.width)

    /*
      가상 컬럼은 "모든 컬럼이 고정 폭이라 표가 컨테이너보다 좁을 때 남는 자리를
      메우는" 용도다. fitWidth 모드에서는 컬럼 폭을 비율(%)로 환산해 표가 이미
      100%를 채우므로 붙이면 안 된다 — 붙이면 이 빈 칸이 남는 폭을 통째로 가져가
      실제 컬럼들이 왼쪽으로 몰린다.
    */
    if (hasAllWidth && !fitWidth) {
      columns = [
        ...columns,
        {
          key: "virtual" as TableKey,
          label: "",
        },
      ]
    }

    if (showCheckbox) {
      columns = [
        {
          key: "checkbox" as TableKey,
          label: (
            <Checkbox
              checked={checkedKeys.length === data.length && data.length > 0}
              onCheckedChange={handleChangeAllCheckbox}
              className="flex items-center justify-center"
            />
          ),
          render: (_value, record: T) => (
            <Checkbox
              className="flex items-center justify-center"
              checked={
                rowKey ? checkedKeys.includes(record[rowKey] as T[K]) : false
              }
              onCheckedChange={newChecked =>
                handleChangeCheckbox(record, newChecked as boolean)
              }
            />
          ),
          width: 55,
          align: "center" as const,
          fixed: "left" as const,
          delegateClick: true,
        },
        ...columns,
      ]
    }

    return columns
  }, [
    checkedKeys,
    data.length,
    handleChangeAllCheckbox,
    handleChangeCheckbox,
    originColumns,
    rowKey,
    showCheckbox,
    fitWidth,
  ])

  const getRowWidths = useCallback(
    (table: Element, isHeader: boolean = false): Record<string, number> => {
      const targetTag = isHeader ? "th" : "td"
      const row = isHeader
        ? table.querySelector("thead tr")
        : table.querySelector("tbody tr")

      if (!row) {
        return {}
      }

      const cells = row.querySelectorAll(targetTag)

      const widths = columns.reduce(
        (acc, col, colIndex) => {
          const width = cells[colIndex]?.getBoundingClientRect().width || 0
          acc[getColumnKeyWithLabel(col)] = width
          return acc
        },
        {} as Record<string, number>
      )

      return widths
    },
    [columns]
  )

  // 나머지 폭을 갖는 열(`grow`)이 있으면 나머지 열은 지정한 px 그대로라 잴 것이 없다
  const hasGrowColumn = fitWidth && columns.some(col => col.grow)

  const handleMeasureWidths = useCallback(() => {
    if (
      hasGrowColumn ||
      !headerTableRef.current ||
      !bodyTableRef.current ||
      Object.values(colWidths).length > 0
    ) {
      return
    }
    const headerWidths = getRowWidths(headerTableRef.current, true)
    setColWidths(headerWidths)

    const bodyWidths = getRowWidths(bodyTableRef.current, false)
    const measuredWidths: Record<string, number> = {}

    columns.forEach(col => {
      const colKey = getColumnKeyWithLabel(col)
      const headerWidth = headerWidths[colKey]
      const bodyWidth = bodyWidths[colKey]

      // 우선순위
      // 1. columns 상수에서 지정한 col.width
      // 2. bodyWidth와 headerWidth 중 큰 값
      const maxWidth = Math.max(bodyWidth, headerWidth)
      measuredWidths[colKey] = col.width ?? maxWidth
    })

    // 너비 조정되기 전 초기 전체 width
    const totalWidth = Object.values(measuredWidths).reduce(
      (sum, w) => sum + w,
      0
    )

    // 컨테이너 폭에 맞추는 모드: 측정한 자연 너비를 비율(%)로 환산해
    // 헤더·바디 두 테이블이 같은 비율을 공유하도록 한다(별도 table이라 정렬이 어긋나면 안 됨)
    if (fitWidth) {
      if (totalWidth <= 0) {
        return
      }
      const ratios: Record<string, number> = {}
      columns.forEach(col => {
        const colKey = getColumnKeyWithLabel(col)
        ratios[colKey] = (measuredWidths[colKey] / totalWidth) * 100
      })
      setColWidths(ratios)
      return
    }

    // col.width가 있는 컬럼 너비의 합
    const absoluteWidths = columns.reduce(
      (abs, col) => (col.width ? abs + col.width : abs),
      0
    )

    // 전부 width가 있는 경우 뒷부분 채워주는 가상 컬럼 너비 계산
    if (totalWidth === absoluteWidths) {
      const virtualColWidth = MAX_TABLE_WIDTH - absoluteWidths
      setColWidths(prev => ({ ...prev, virtual: virtualColWidth }))
      return
    }

    if (totalWidth < MAX_TABLE_WIDTH) {
      columns.forEach(col => {
        if (col.width) {
          return
        }
        const colKey = getColumnKeyWithLabel(col)
        // 비율 = 현재 컬럼 너비 / 조정되어야하는 전체 width(절대값을 갖는 컬럼 제외한 나머지 컬럼의 너비)
        const ratio = measuredWidths[colKey] / (totalWidth - absoluteWidths)

        // 조정된 컬럼 너비 = 비율 * 분배되어야할 전체 width(절대값을 갖는 컬럼 제외한 나머지 컬럼의 너비)
        measuredWidths[colKey] = ratio * (MAX_TABLE_WIDTH - absoluteWidths)
      })
    }
    setColWidths(measuredWidths)
  }, [colWidths, columns, getRowWidths, fitWidth, hasGrowColumn])

  useEffect(() => {
    handleMeasureWidths()
    if (!isMounted) {
      setIsMounted(true)
    }
  }, [handleMeasureWidths, isMounted])

  // 측정 전에는 auto 레이아웃이어야 컬럼별 자연 너비가 나온다.
  // 처음부터 table-fixed를 걸면 콜그룹이 비어 있어 균등 분할된 값이 측정된다.
  const isFitWidthMeasured =
    fitWidth && (hasGrowColumn || Object.keys(colWidths).length > 0)

  // fitWidth 모드에서는 최소 너비를 강제하지 않아 가로 스크롤이 생기지 않는다
  const totalTableWidth = useMemo(() => {
    if (fitWidth) {
      return undefined
    }
    const total = Object.values(colWidths).reduce((sum, w) => sum + w, 0)
    return total > 0 ? total : MAX_TABLE_WIDTH
  }, [colWidths, fitWidth])

  const renderColGroup = useCallback(() => {
    return (
      <colgroup>
        {columns.map(col => {
          const colKey = getColumnKeyWithLabel(col)
          const width = hasGrowColumn ? col.width : colWidths[colKey]
          return (
            <col
              key={colKey}
              style={{
                width:
                  fitWidth && !hasGrowColumn && width != null
                    ? `${width}%`
                    : width,
              }}
            />
          )
        })}
      </colgroup>
    )
  }, [colWidths, columns, fitWidth, hasGrowColumn])

  const renderContent = useCallback(() => {
    if (!hasData) {
      /*
        ⚠️ absolute + h-full을 쓰면 안 된다.
        이 영역의 부모는 높이가 콘텐츠로 정해지는데, 행이 0건이면 그 콘텐츠가 곧
        이 블록 자신이다. absolute로 흐름에서 빼면 부모 높이가 0이 되고 h-full도
        0이라 빈 상태가 통째로 안 보인다(머리글만 덩그러니 남는다).
        일반 흐름 요소로 두고 자체 여백으로 높이를 만든다.
      */
      // 데이터 없음 and 로딩 중 : Spinner
      if (isLoading) {
        return (
          <div
            className="flex w-full items-center justify-center py-12"
            style={{
              animation: "spin 1s linear infinite",
            }}
          >
            <Loader2Icon />
          </div>
        )
      }
      // 데이터 없음 and 로딩 완료 : EmptyView (머리글은 위에서 항상 렌더된다)
      return (
        <div className="flex w-full items-center justify-center">
          {emptyState ?? (
            <div className="py-12 text-sm text-sz-n-500">
              아직 내역이 없어요
            </div>
          )}
        </div>
      )
    }

    return (
      <div style={{ minWidth: totalTableWidth }}>
        <table
          ref={bodyTableRef}
          className={cn(
            "border-separate border-spacing-0",
            fitWidth && "w-full",
            isFitWidthMeasured && "table-fixed"
          )}
        >
          {renderColGroup()}
          <TableBody<T>
            columns={columns}
            data={data}
            onRowClick={onRowClick}
            bodyClassName={bodyClassName}
            cellClassName={cellClassName}
            rowClassName={rowClassName}
          />
        </table>
      </div>
    )
  }, [
    columns,
    data,
    hasData,
    isLoading,
    onRowClick,
    renderColGroup,
    totalTableWidth,
    bodyClassName,
    cellClassName,
    rowClassName,
    emptyState,
    fitWidth,
    isFitWidthMeasured,
  ])

  return (
    <div
      // overflow-clip(hidden 아님) — hidden은 스크롤 컨테이너가 돼 머리글 sticky가 main 대신 이 안에 묶인다
      className="font-noto flex flex-col flex-1 min-h-0 bg-white transition-opacity duration-200 rounded-lg overflow-clip"
      style={{ opacity: isMounted ? 1 : 0 }}
    >
      {/*
        shrink-0 필수 — 이 래퍼는 세로 flex 아이템이라 기본값(flex-shrink:1)이면
        본문이 가용 높이를 넘길 때 헤더가 0px까지 눌리고, overflow-y-hidden이
        눌린 부분을 잘라내 머리글이 통째로 사라진다(행이 적을 땐 멀쩡해 보인다).
      */}
      <div
        id="table-layout"
        ref={headerScrollRef}
        className="sticky -top-6 z-10 shrink-0 overflow-x-auto overflow-y-hidden bg-white scrollbar-hidden"
      >
        <div
          style={{
            minWidth: totalTableWidth,
          }}
        >
          <table
            style={{
              minWidth: !hasData || isLoading ? totalTableWidth : undefined,
            }}
            className={cn(
              "border-separate border-spacing-0",
              fitWidth && "w-full",
              isFitWidthMeasured && "table-fixed"
            )}
            ref={headerTableRef}
          >
            {renderColGroup()}
            <TableHeader<T>
              columns={columns}
              sortOption={sortOption}
              onSortChange={onSortChange}
              headerClassName={headerClassName}
            />
          </table>
        </div>
      </div>
      {/*
        본문은 가로로만 스크롤한다 — 세로는 셸 본문(main) 한 곳만(11-24 세로 스크롤바 두 개 수정).
        머리글은 위 sticky로 화면 위에 붙어 있는다.
        -top-6은 셸 본문의 안쪽 여백(p-6)만큼 — top-0이면 여백 아래에 붙어 그 틈으로 행이 비친다.
      */}
      <div
        ref={bodyScrollRef}
        className="overflow-x-auto overflow-y-hidden scrollbar-hidden"
      >
        {renderContent()}
      </div>
      {hasData && !fitWidth && (
        <ScrollBar direction="horizontal" scrollRef={bodyScrollRef} />
      )}

      <div className="shrink-0">
        <TableFooter
          align={footerAlign}
          renderLeft={renderFooter}
          renderRight={
            pageInfo && hasData ? <Pagination {...pageInfo} /> : undefined
          }
        />
      </div>
    </div>
  )
}
