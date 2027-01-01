import { confirm } from "@/common/components/ConfirmModal/confirm"
import {
  DetailHeader,
  DetailLayout,
  K3Card,
  PanelActions,
  PanelCard,
  PanelFine,
  PanelStatus,
} from "@/common/components/DetailLayout/DetailLayout"
import { usePageSubtitle } from "@/common/components/MainLayout/usePageSubtitle"
import { useCustomBlocker } from "@/common/hooks/useCustomBlocker"
import { queryClient } from "@/common/lib/queryClient"
import toast from "@/common/lib/toast"
import { parseServerDateTime } from "@/common/utils/formatDate"
import Btn from "@/features/contracts/components/shared/Btn"
import {
  INPUT_CLASS,
  SELECT_CLASS,
  TEXTAREA_CLASS,
} from "@/features/contracts/components/shared/styles"
import {
  ANSWER_TEMPLATE_CONTENT_MAX,
  ANSWER_TEMPLATE_LIMIT_REASON,
  ANSWER_TEMPLATE_LIST_PATH,
  ANSWER_TEMPLATE_MAX_COUNT,
  ANSWER_TEMPLATE_TITLE_MAX,
  type AnswerTemplateCategory,
  type AnswerTemplateDraftState,
} from "@/features/inquiry/constants/answerTemplate"
import { INQUIRY_QUERY_KEYS } from "@/features/inquiry/constants/queryKeys"
import { useGetAnswerTemplateDetail } from "@/features/inquiry/hooks/useGetAnswerTemplateDetail"
import { useGetAllAnswerTemplates } from "@/features/inquiry/hooks/useGetAnswerTemplateList"
import { answerTemplateService } from "@/features/inquiry/services/answerTemplateService"
import {
  INQUIRY_TYPE_OPTIONS,
  MODAL_SELECT_CHEVRON_STYLE,
} from "@/features/productInquiry/constants/params"
import { cn } from "@/lib/utils"
import { useEffect, useMemo, useRef, useState, type ReactNode } from "react"
import { useLocation, useNavigate, useSearchParams } from "react-router-dom"

interface TemplateForm {
  title: string
  category: AnswerTemplateCategory
  content: string
}

const EMPTY_FORM: TemplateForm = {
  title: "",
  category: "OPTION",
  content: "",
}

/** 서버 날짜 → 2026.08.11 */
function formatDay(date: string) {
  return parseServerDateTime(date).format("YYYY.MM.DD")
}

/**
 * T2 ~ T2d — 답변 템플릿 등록 · 수정(07-inquiries rev.6 · U-4 · U-6 · U-8 · U-9).
 *
 * 왼쪽 카드(제목 30자 · 문의 유형 · 답변 내용 1,000자) + 오른쪽 패널([등록] · [취소] / 수정은 [저장] · [취소] · [삭제]).
 * 「자주 쓰는 문구」 · 「사용 여부」는 없다(U-9). 오류(제목 중복 · 필수 누락)는 [등록]을 눌렀을 때만 칸 아래 한 줄.
 * 제목 중복 · 50개 한도는 서버 검증(U-5 · U-6)이 아직 없어 화면이 전체 목록으로 먼저 막는다.
 * [템플릿으로 저장](U-8)으로 들어오면 문의 유형 · 답변 내용이 채워져 있고 제목만 비어 있다(T2c).
 */
export default function AnswerTemplateWritePage() {
  const navigate = useNavigate()
  const location = useLocation()
  const [searchParams] = useSearchParams()
  const bypassBlockerRef = useRef(false)

  const templateId = useMemo(() => {
    const parsed = Number(searchParams.get("templateId"))
    return Number.isFinite(parsed) && parsed > 0 ? parsed : null
  }, [searchParams])
  const isEdit = templateId !== null
  usePageSubtitle(isEdit ? "답변 템플릿 수정" : "답변 템플릿 등록")

  // [템플릿으로 저장]에서 넘겨준 값(T2c)
  const fromInquiry = (location.state as AnswerTemplateDraftState | null)
    ?.fromInquiry
  const initialForm = useMemo<TemplateForm>(
    () =>
      fromInquiry
        ? {
            title: "",
            category: fromInquiry.category,
            content: fromInquiry.content.slice(0, ANSWER_TEMPLATE_CONTENT_MAX),
          }
        : EMPTY_FORM,
    [fromInquiry]
  )

  const { data: detail } = useGetAnswerTemplateDetail(templateId ?? 0, isEdit)
  const { data: all } = useGetAllAnswerTemplates()

  const [form, setForm] = useState<TemplateForm>(initialForm)
  const [baseline, setBaseline] = useState<TemplateForm>(initialForm)
  const [isSubmitted, setIsSubmitted] = useState(false)
  const [isSaving, setIsSaving] = useState(false)

  useEffect(() => {
    if (!detail) return
    const loaded = {
      title: detail.title,
      category: detail.category,
      content: detail.content,
    }
    setForm(loaded)
    setBaseline(loaded)
  }, [detail])

  const isDirty =
    form.title !== baseline.title ||
    form.category !== baseline.category ||
    form.content !== baseline.content

  const blockerOption = useMemo(
    () => ({
      type: "default" as const,
      framed: true,
      title: `답변 템플릿 ${isEdit ? "수정" : "등록"} 취소`,
      content: "작성 중인 내용이 저장되지 않아요. 취소할까요?",
      cancelText: "돌아가기",
      confirmText: "취소",
    }),
    [isEdit]
  )
  // T2d — 고친 내용이 있을 때만 확인창, 없으면 바로 나간다
  useCustomBlocker({
    condition: isDirty,
    bypassRef: bypassBlockerRef,
    confirmOption: blockerOption,
  })

  const goList = () => navigate(ANSWER_TEMPLATE_LIST_PATH)

  /* ─────────── 검증 ─────────── */

  const trimmedTitle = form.title.trim()
  const isDuplicateTitle =
    trimmedTitle !== "" &&
    (all?.content ?? []).some(
      item =>
        item.title.trim() === trimmedTitle && item.templateId !== templateId
    )
  const titleError = !trimmedTitle
    ? "템플릿 제목을 입력해 주세요"
    : isDuplicateTitle
      ? "같은 제목의 템플릿이 이미 있어요"
      : undefined
  const contentError = !form.content.trim()
    ? "답변 내용을 입력해 주세요"
    : undefined
  const errors = [titleError, contentError].filter(Boolean)

  const totalCount = all?.pageInfo.totalResults ?? 0
  const isFull = !isEdit && totalCount >= ANSWER_TEMPLATE_MAX_COUNT

  const handleSubmit = async () => {
    setIsSubmitted(true)
    if (errors.length > 0 || isSaving || isFull) return
    const body = {
      title: trimmedTitle,
      category: form.category,
      content: form.content.trim(),
    }
    try {
      setIsSaving(true)
      if (isEdit && templateId !== null) {
        await answerTemplateService.updateAnswerTemplate(templateId, body)
      } else {
        await answerTemplateService.createAnswerTemplate(body)
      }
      await queryClient.invalidateQueries({
        queryKey: [INQUIRY_QUERY_KEYS.ANSWER_TEMPLATE_LIST],
      })
      await queryClient.invalidateQueries({
        queryKey: [INQUIRY_QUERY_KEYS.ANSWER_TEMPLATE_DETAIL],
      })
      toast.success(isEdit ? "저장했어요" : "템플릿을 등록했어요")
      bypassBlockerRef.current = true
      goList()
    } catch {
      // 실패 토스트는 apiInstance가 띄운다
    } finally {
      setIsSaving(false)
    }
  }

  const handleDelete = async () => {
    if (templateId === null) return
    const ok = await confirm({
      type: "warn",
      framed: true,
      title: "답변 템플릿 삭제",
      content:
        "이 템플릿을 삭제할까요?\n이미 등록한 답변은 그대로 남아요 · 삭제한 템플릿은 되돌릴 수 없어요",
      cancelText: "돌아가기",
      confirmText: "삭제",
    })
    if (!ok) return
    await answerTemplateService.deleteAnswerTemplates([templateId])
    await queryClient.invalidateQueries({
      queryKey: [INQUIRY_QUERY_KEYS.ANSWER_TEMPLATE_LIST],
    })
    toast.success("템플릿을 삭제했어요")
    bypassBlockerRef.current = true
    goList()
  }

  /* ─────────── 패널 ─────────── */

  const shownErrors = isSubmitted ? errors : []
  const panelStatus =
    shownErrors.length > 0
      ? {
          title: `고칠 곳이 ${shownErrors.length}개 있어요`,
          sub: titleError
            ? contentError
              ? isDuplicateTitle
                ? "제목이 겹치고 답변 내용이 비어 있어요"
                : "제목과 답변 내용이 비어 있어요"
              : isDuplicateTitle
                ? "제목이 겹쳐요"
                : "제목이 비어 있어요"
            : "답변 내용이 비어 있어요",
        }
      : isEdit
        ? {
            title: "템플릿을 수정하고 있어요",
            sub: detail
              ? `${formatDay(detail.modifiedAt)} 수정 · ${formatDay(detail.createdAt)} 등록`
              : undefined,
          }
        : fromInquiry
          ? {
              title: "답변을 템플릿으로 저장해요",
              sub: `${fromInquiry.inquiryNumber}의 답변과 문의 유형을 가져왔어요 · 제목만 넣으면 돼요`,
            }
          : {
              title: "새 템플릿을 만들고 있어요",
              sub: "제목 · 문의 유형 · 답변 내용은 꼭 넣어야 해요",
            }

  const panelFine =
    shownErrors.length > 0
      ? "제목은 브랜드 안에서 겹칠 수 없어요"
      : isEdit
        ? "고쳐도 이미 등록한 답변은 바뀌지 않아요"
        : fromInquiry
          ? "제목은 불러오기 목록에 보이는 이름이에요"
          : "불러온 뒤에도 답변은 자유롭게 고칠 수 있어요 · 답변은 2,000자, 템플릿은 1,000자까지"

  const submitButton = (
    <Btn
      variant="primary"
      isLoading={isSaving}
      // T2c — 가져온 상태에선 제목을 넣기 전까지 비활성
      disabled={isFull || (!!fromInquiry && !trimmedTitle)}
      onClick={handleSubmit}
    >
      {isEdit ? "저장" : "등록"}
    </Btn>
  )

  return (
    <>
      <DetailHeader
        back={{ label: "답변 템플릿 목록으로", onClick: goList }}
        title={isEdit ? "답변 템플릿 수정" : "답변 템플릿 등록"}
        description="문의 답변의 [템플릿 불러오기]에 나타나요"
      />
      <DetailLayout
        panel={
          <PanelCard>
            <PanelStatus title={panelStatus.title} sub={panelStatus.sub} />
            <PanelActions>
              {isFull ? (
                <span title={ANSWER_TEMPLATE_LIMIT_REASON}>{submitButton}</span>
              ) : (
                submitButton
              )}
              <Btn variant="secondary" onClick={goList}>
                취소
              </Btn>
              {isEdit && (
                <Btn variant="secondary" onClick={handleDelete}>
                  삭제
                </Btn>
              )}
            </PanelActions>
            <PanelFine>
              {isFull ? ANSWER_TEMPLATE_LIMIT_REASON : panelFine}
            </PanelFine>
          </PanelCard>
        }
      >
        <K3Card
          title="템플릿"
          foot={
            isEdit
              ? "저장하면 문의 답변의 [템플릿 불러오기]에 바로 반영돼요"
              : "등록하면 문의 답변의 [템플릿 불러오기]에 바로 나타나요"
          }
        >
          <FieldLabel
            first
            label="템플릿 제목"
            count={`${form.title.length} / ${ANSWER_TEMPLATE_TITLE_MAX}`}
          />
          <input
            aria-label="템플릿 제목"
            value={form.title}
            maxLength={ANSWER_TEMPLATE_TITLE_MAX}
            placeholder="불러오기 목록에 보이는 이름"
            onChange={event =>
              setForm(prev => ({ ...prev, title: event.target.value }))
            }
            className={cn(
              INPUT_CLASS,
              "w-full",
              isSubmitted && titleError && "border-sz-danger-text"
            )}
          />
          {isSubmitted && titleError && <FieldError>{titleError}</FieldError>}

          <FieldLabel label="문의 유형" />
          <select
            aria-label="문의 유형"
            value={form.category}
            onChange={event =>
              setForm(prev => ({
                ...prev,
                category: event.target.value as AnswerTemplateCategory,
              }))
            }
            style={MODAL_SELECT_CHEVRON_STYLE}
            className={cn(SELECT_CLASS, "w-[220px]")}
          >
            {INQUIRY_TYPE_OPTIONS.map(option => (
              <option key={option.value} value={option.value}>
                {option.label}
              </option>
            ))}
          </select>

          <FieldLabel
            label="답변 내용"
            count={`${form.content.length.toLocaleString("ko-KR")} / ${ANSWER_TEMPLATE_CONTENT_MAX.toLocaleString("ko-KR")}`}
          />
          <textarea
            aria-label="답변 내용"
            value={form.content}
            maxLength={ANSWER_TEMPLATE_CONTENT_MAX}
            placeholder="답변 내용을 입력해 주세요"
            onChange={event =>
              setForm(prev => ({ ...prev, content: event.target.value }))
            }
            className={cn(
              TEXTAREA_CLASS,
              "min-h-[132px]",
              isSubmitted && contentError && "border-sz-danger-text"
            )}
          />
          {isSubmitted && contentError && (
            <FieldError>{contentError}</FieldError>
          )}
        </K3Card>
      </DetailLayout>
    </>
  )
}

/** 시안 `.flab` — 라벨 12/500 + 필수 * · 오른쪽 글자 수 */
function FieldLabel(props: { label: string; count?: string; first?: boolean }) {
  return (
    <div
      className={cn(
        "mb-1.5 flex justify-between text-[12px] font-medium text-sz-n-700",
        props.first ? "mt-0" : "mt-4"
      )}
    >
      <b className="font-semibold">
        {props.label}
        <i className="ml-0.5 not-italic text-sz-danger-text">*</i>
      </b>
      {props.count && (
        <span className="text-[11px] font-normal tabular-nums text-sz-n-500">
          {props.count}
        </span>
      )}
    </div>
  )
}

function FieldError({ children }: { children: ReactNode }) {
  return <div className="mt-1 text-[11px] text-sz-danger-text">{children}</div>
}
