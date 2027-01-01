import BackButton from "@/common/components/BackButton/BackButton"
import SearchEmpty from "@/common/components/SearchEmpty/SearchEmpty"
import { confirm } from "@/common/components/ConfirmModal/confirm"
import ListViewWrapper from "@/common/components/ListViewWrapper/ListViewWrapper"
import Table from "@/common/components/Table/Table"
import { usePaginationInfo } from "@/common/hooks/usePaginationInfo"
import { useParams } from "@/common/hooks/useParams"
import { queryClient } from "@/common/lib/queryClient"
import toast from "@/common/lib/toast"
import Btn from "@/features/contracts/components/shared/Btn"
import {
  ANSWER_TEMPLATE_LIMIT_REASON,
  ANSWER_TEMPLATE_MAX_COUNT,
  ANSWER_TEMPLATE_WRITE_PATH,
  type AnswerTemplateCategory,
} from "@/features/inquiry/constants/answerTemplate"
import { ANSWER_TEMPLATE_COLUMNS } from "@/features/inquiry/constants/columns"
import { INQUIRY_QUERY_KEYS } from "@/features/inquiry/constants/queryKeys"
import {
  useGetAllAnswerTemplates,
  useGetAnswerTemplateList,
} from "@/features/inquiry/hooks/useGetAnswerTemplateList"
import {
  answerTemplateService,
  type AnswerTemplateItem,
  type AnswerTemplateListParams,
} from "@/features/inquiry/services/answerTemplateService"
import InquiryQueryRow from "@/features/productInquiry/components/InquiryQueryRow/InquiryQueryRow"
import { INQUIRY_TYPE_OPTIONS } from "@/features/productInquiry/constants/params"
import { INQUIRY_LIST_PATH } from "@/features/productInquiry/pages/ProductInquiryListPage"
import { useCallback, useMemo, useState } from "react"
import { useNavigate } from "react-router-dom"

interface TemplateSearchParams {
  page: number
  size: number
  /** "" = 문의 유형 전체 */
  category: AnswerTemplateCategory | ""
  keyword: string
}

const INITIAL_PARAMS: TemplateSearchParams = {
  page: 1,
  size: 20,
  category: "",
  keyword: "",
}

/**
 * T1 ~ T1c — 답변 템플릿 목록(07-inquiries rev.6 · U-4 · U-9 ~ U-11).
 *
 * 문의 목록의 [답변 템플릿]으로 들어온다(사이드바는 늘리지 않는다). 조회 한 줄(문의 유형 · 제목 검색) ·
 * 표 위 막대 = 「총 N건 · 최대 50건」 + [선택 삭제][템플릿 등록](U-11) · 수정일 최신순 · 행 클릭 = 수정.
 * 「사용 여부」 · 「자주 쓰는 문구」는 없다 — 안 쓰는 템플릿은 삭제한다(U-9).
 * 브랜드당 50개 — 다 차면 [템플릿 등록] 비활성 + 호버 사유(U-10). 서버 제한(U-5)이 생기기 전까지 화면이 막는다.
 */
export default function AnswerTemplateListPage() {
  const navigate = useNavigate()
  const [checkedKeys, setCheckedKeys] = useState<Array<number>>([])
  const {
    localParams,
    params,
    updateLocalParam,
    updateParams,
    update,
    reset,
    updateParam,
  } = useParams<TemplateSearchParams>(INITIAL_PARAMS)

  const requestParams = useMemo<AnswerTemplateListParams>(
    () => ({
      page: Number(params.page),
      size: Number(params.size),
      includeInactive: true,
      category: params.category || null,
      keyword: params.keyword,
    }),
    [params]
  )

  const { data: list, isLoading } = useGetAnswerTemplateList(requestParams)
  // 조건 없는 전체 개수 — 50 한도 · 빈 상태(T1a) 판단
  const { data: all, isLoading: isAllLoading } = useGetAllAnswerTemplates()
  const totalCount = all?.pageInfo.totalResults ?? 0
  const isFull = totalCount >= ANSWER_TEMPLATE_MAX_COUNT
  const hasNoTemplate = !isAllLoading && !!all && totalCount === 0

  const handlePageChange = useCallback(
    (page: number) => {
      setCheckedKeys([])
      updateParam("page", page)
    },
    [updateParam]
  )

  const pageInfo = usePaginationInfo({
    data: list?.pageInfo,
    onPageChange: handlePageChange,
  })

  const goRegister = () => {
    if (isFull) return
    navigate(ANSWER_TEMPLATE_WRITE_PATH)
  }

  const handleDelete = async () => {
    if (checkedKeys.length === 0) return
    const ok = await confirm({
      type: "warn",
      framed: true,
      title: "답변 템플릿 삭제",
      content: (
        <>
          선택한 템플릿 <b>{checkedKeys.length}개</b>를 삭제할까요?
          <br />
          이미 등록한 답변은 그대로 남아요 · 삭제한 템플릿은 되돌릴 수 없어요
        </>
      ),
      cancelText: "돌아가기",
      confirmText: "삭제",
    })
    if (!ok) return

    await answerTemplateService.deleteAnswerTemplates(checkedKeys)
    toast.success("템플릿을 삭제했어요")
    setCheckedKeys([])
    await queryClient.invalidateQueries({
      queryKey: [INQUIRY_QUERY_KEYS.ANSWER_TEMPLATE_LIST],
    })
  }

  const registerButton = (
    <span title={isFull ? ANSWER_TEMPLATE_LIMIT_REASON : undefined}>
      <Btn variant="primary" disabled={isFull} onClick={goRegister}>
        템플릿 등록
      </Btn>
    </span>
  )

  return (
    <ListViewWrapper>
      <div className="mb-4 flex shrink-0 items-center">
        <BackButton
          label="문의 목록으로"
          onClick={() => navigate(INQUIRY_LIST_PATH)}
        />
        <div className="min-w-0">
          <h1 className="text-[20px] font-semibold text-sz-n-900">
            답변 템플릿
          </h1>
          <p className="mt-0.5 text-[12px] text-sz-n-600">
            자주 쓰는 답변을 저장해 두고 문의 답변에서 불러와요.
          </p>
        </div>
      </div>

      {hasNoTemplate ? (
        // T1a — 기본 제공 템플릿은 두지 않는다 · 조회 줄 · 표는 숨김
        <div className="rounded-[8px] border border-sz-n-200 bg-white px-6 py-[72px] text-center">
          <div className="mb-1 text-[13px] font-semibold text-sz-n-700">
            아직 템플릿이 없어요
          </div>
          <div className="text-[12px] text-sz-n-500">
            자주 받는 문의의 답변을 저장해 두면 한 번에 불러올 수 있어요
          </div>
          <Btn variant="primary" className="mt-4" onClick={goRegister}>
            템플릿 등록
          </Btn>
        </div>
      ) : (
        <>
          <InquiryQueryRow
            selects={[
              {
                label: "문의 유형",
                allLabel: "문의 유형 전체",
                value: params.category,
                options: INQUIRY_TYPE_OPTIONS,
                onChange: value => {
                  setCheckedKeys([])
                  updateParams({
                    category: value as AnswerTemplateCategory | "",
                    page: 1,
                  })
                },
              },
            ]}
            keyword={localParams.keyword}
            placeholder="템플릿 제목 검색"
            onKeywordChange={keyword => updateLocalParam("keyword", keyword)}
            onSearch={() => {
              setCheckedKeys([])
              update()
            }}
            onReset={() => {
              setCheckedKeys([])
              reset()
            }}
          />

          <div className="flex flex-col overflow-clip rounded-[8px] border border-sz-n-200 bg-white">
            <div className="flex shrink-0 items-center justify-between border-b border-sz-n-200 px-4 py-2.5">
              <span className="text-[12px] text-sz-n-600">
                총 <b className="text-sz-n-900">{totalCount}</b>건 · 최대{" "}
                {ANSWER_TEMPLATE_MAX_COUNT}건
              </span>
              <div className="flex items-center gap-2">
                <Btn
                  variant="secondary"
                  disabled={checkedKeys.length === 0}
                  onClick={handleDelete}
                >
                  선택 삭제
                </Btn>
                {registerButton}
              </div>
            </div>

            <Table<AnswerTemplateItem, "templateId">
              rowKey="templateId"
              columns={ANSWER_TEMPLATE_COLUMNS}
              data={list?.content ?? []}
              // 최대 50건 — 한 쪽이면 쪽 번호를 두지 않는다(시안 T1)
              pageInfo={pageInfo.totalPages > 1 ? pageInfo : undefined}
              isLoading={isLoading}
              showCheckbox
              checkedKeys={checkedKeys}
              onCheckedKeysChange={setCheckedKeys}
              onRowClick={record =>
                navigate(
                  `${ANSWER_TEMPLATE_WRITE_PATH}?templateId=${record.templateId}`
                )
              }
              emptyState={
                <SearchEmpty
                  onReset={() => {
                    setCheckedKeys([])
                    reset()
                  }}
                />
              }
              fitWidth
              footerAlign="center"
              bodyClassName="overflow-hidden whitespace-nowrap"
              headerClassName="whitespace-nowrap font-semibold tracking-[.2px]"
              cellClassName="border-sz-n-100 py-[13px]"
              rowClassName="hover:bg-sz-accent-50"
            />
          </div>
        </>
      )}
    </ListViewWrapper>
  )
}
