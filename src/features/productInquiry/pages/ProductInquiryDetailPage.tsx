import { operatorThreadPath } from "@/features/connections/utils/operatorRequest"
import {
  DetailHeader,
  DetailLayout,
  Em,
  InfoGrid,
  K3Card,
  PanelActions,
  PanelCard,
  PanelFine,
  PanelHistory,
  PanelStatus,
} from "@/common/components/DetailLayout/DetailLayout"
import RecordNav from "@/common/components/RecordNav/RecordNav"
import StatusBadge from "@/common/components/StatusBadge/StatusBadge"
import toast from "@/common/lib/toast"
import { useMarketStore } from "@/common/stores/useMarketStore"
import { formatDateTimeShort } from "@/common/utils/formatDate"
import Btn from "@/features/contracts/components/shared/Btn"
import {
  ANSWER_TEMPLATE_CONTENT_MAX,
  ANSWER_TEMPLATE_WRITE_PATH,
  type AnswerTemplateDraftState,
} from "@/features/inquiry/constants/answerTemplate"
import AnswerEditor from "@/features/productInquiry/components/AnswerEditor/AnswerEditor"
import DeleteRequestModal from "@/features/productInquiry/components/DeleteRequestModal/DeleteRequestModal"
import { INQUIRY_INITIAL_PARAMS } from "@/features/productInquiry/constants/params"
import { useGetProductInquiryDetail } from "@/features/productInquiry/hooks/useGetProductInquiryDetail"
import {
  useModifyAnswer,
  useRegisterAnswer,
  useRequestInquiryDelete,
} from "@/features/productInquiry/hooks/useProductInquiryActions"
import { INQUIRY_LIST_PATH } from "@/features/productInquiry/pages/ProductInquiryListPage"
import type {
  InquiryDeleteReason,
  InquiryHistoryItem,
  InquirySort,
  InquiryStatusFilter,
  InquiryVisibility,
  ProductInquiryDetail,
  ProductInquiryDetailParams,
  ProductInquiryTypeCode,
} from "@/features/productInquiry/types"
import { answerDeadlineView } from "@/features/productInquiry/utils/answerDeadline"
import { formatShortDateTime } from "@/features/productInquiry/utils/elapsed"
import {
  ANSWER_STATUS_LABEL,
  getInquiryStatusVariant,
  inquiryStatusLabel,
} from "@/features/productInquiry/utils/statusBadge"
import { Lock } from "lucide-react"
import { useCallback, useMemo, useState, type ReactNode } from "react"
import {
  useLocation,
  useNavigate,
  useParams as useRouteParams,
  useSearchParams,
} from "react-router-dom"

/**
 * 이력 한 줄(시안 `.ck-hist`) — 서버 라벨(「답변 등록 · 공개 노출 시작」 · 「운영자」)을 시안 말로 바꾼다.
 * 모르는 이벤트가 오면 서버 라벨 · 행위자를 그대로 쓴다.
 */
function historyLabel(item: InquiryHistoryItem, secret: boolean): string {
  switch (item.event) {
    case "REGISTERED":
      return `문의 등록${secret ? " · 비밀글" : ""} · ${item.actorLabel}`
    case "ANSWERED":
      return secret ? "답변 등록" : "답변 등록 · 공개 시작"
    case "ANSWER_MODIFIED":
      return `답변 수정 · ${item.actorLabel}`
    case "DELETE_REQUESTED":
      return item.detail ? `문의 삭제 요청 · ${item.detail}` : "문의 삭제 요청"
    case "DELETE_REJECTED":
      return "삭제 요청 반려 · 운영팀"
    case "DELETE_EXECUTED":
      return "문의 삭제 · 운영팀"
    default:
      return `${item.label} · ${item.actorLabel}`.replace(/운영자/g, "운영팀")
  }
}

/**
 * B1 ~ B7 — 상품 문의 상세(07-inquiries rev.6 · U-3).
 *
 * 공통 상세 틀(K3): 왼쪽 카드 2장(문의 · 답변 — 삭제 요청 · 결과 카드는 맨 위) + 오른쪽 패널
 * (상태 문장 · 버튼 · 안내) + 이력. **행동 버튼은 패널에만** 둔다 — 답변 칸은 왼쪽 카드, [답변 등록]은 패널.
 * 어떤 버튼을 보일지는 서버 플래그(canRegisterAnswer · canModifyAnswer · canRequestDelete)가 정한다.
 * 이 화면에는 에러 문구가 없다 — 상한은 maxlength, 미입력은 버튼 비활성.
 */
export default function ProductInquiryDetailPage() {
  const navigate = useNavigate()
  const location = useLocation()
  const { inquiryId: inquiryIdParam } = useRouteParams<{ inquiryId: string }>()
  const [searchParams] = useSearchParams()
  const inquiryId = Number(inquiryIdParam)

  // 목록에서 들고 온 조건 — 서버가 이 범위로 이전/다음을 계산한다
  const detailParams = useMemo<ProductInquiryDetailParams>(
    () => ({
      status: (searchParams.get("status") ??
        INQUIRY_INITIAL_PARAMS.status) as InquiryStatusFilter,
      types: searchParams.getAll("types") as Array<ProductInquiryTypeCode>,
      visibilities: searchParams.getAll(
        "visibilities"
      ) as Array<InquiryVisibility>,
      keyword: searchParams.get("keyword") ?? "",
      sort: (searchParams.get("sort") ??
        INQUIRY_INITIAL_PARAMS.sort) as InquirySort,
    }),
    [searchParams]
  )

  const { data: detail, isLoading } = useGetProductInquiryDetail(
    inquiryId,
    detailParams
  )

  const goTo = useCallback(
    (id: number | null) =>
      id
        ? () =>
            navigate({
              pathname: `${INQUIRY_LIST_PATH}/${id}`,
              search: location.search,
            })
        : undefined,
    [navigate, location.search]
  )

  if (isLoading || !detail) {
    return (
      <div className="rounded-[8px] border border-sz-n-200 bg-white px-5 py-10 text-center text-[12px] text-sz-n-500">
        {isLoading ? "불러오는 중…" : "문의를 찾을 수 없어요"}
      </div>
    )
  }

  return (
    <>
      <DetailHeader
        back={{
          label: "문의 목록으로",
          onClick: () =>
            navigate({ pathname: INQUIRY_LIST_PATH, search: location.search }),
        }}
        title="상품 문의"
        badge={
          <StatusBadge
            variant={getInquiryStatusVariant(
              detail.status,
              detail.exposureStatus
            )}
          >
            {inquiryStatusLabel(
              detail.status,
              detail.exposureStatus,
              detail.statusLabel
            )}
          </StatusBadge>
        }
        description={`${detail.inquiryNumber} · ${detail.productName}`}
        right={
          <RecordNav
            onPrev={goTo(detail.prevInquiryId)}
            onNext={goTo(detail.nextInquiryId)}
          />
        }
      />
      {/* 문의를 옮기면 입력 중이던 답변을 비운다 */}
      <InquiryDetailBody key={detail.inquiryId} detail={detail} />
    </>
  )
}

function InquiryDetailBody({ detail }: { detail: ProductInquiryDetail }) {
  const navigate = useNavigate()
  const { market } = useMarketStore()
  const brandName = market?.marketName ?? "브랜드"
  const inquiryId = detail.inquiryId

  const { mutateAsync: registerAnswer, isPending: isRegistering } =
    useRegisterAnswer()
  const { mutateAsync: modifyAnswer, isPending: isModifying } =
    useModifyAnswer()
  const { mutateAsync: requestDelete, isPending: isRequesting } =
    useRequestInquiryDelete()

  const [draft, setDraft] = useState("")
  const [isEditingAnswer, setIsEditingAnswer] = useState(false)
  const [isDeleteOpen, setIsDeleteOpen] = useState(false)

  const { deleteRequest } = detail
  const isDeleted = detail.exposureStatus === "DELETED"
  const isUnderReview = detail.exposureStatus === "DELETE_REQUESTED"
  const isRejected = !!deleteRequest?.rejected && !isDeleted && !isUnderReview
  const isWriting = !detail.answerContent && detail.canRegisterAnswer
  const isEditing = !!detail.answerContent && isEditingAnswer
  const trimmedDraft = draft.trim()

  const handleRegister = async () => {
    if (isRegistering || !trimmedDraft) return
    try {
      await registerAnswer({ inquiryId, answerContent: trimmedDraft })
      setDraft("")
      // 17-toast rev.3 T6
      toast.success("답변을 등록했어요", {
        description: detail.secret
          ? "작성자에게만 보여요"
          : "상품 상세에 질문과 함께 공개됐어요",
      })
    } catch {
      // 실패 토스트는 apiInstance가 띄운다 · 입력은 그대로 둔다
    }
  }

  const startEdit = () => {
    setDraft(detail.answerContent ?? "")
    setIsEditingAnswer(true)
  }

  const handleModify = async () => {
    if (isModifying || !trimmedDraft) return
    try {
      await modifyAnswer({ inquiryId, answerContent: trimmedDraft })
      setIsEditingAnswer(false)
      toast.success("답변을 수정했어요")
    } catch {
      // 입력을 날리지 않도록 편집은 열어 둔다(실패 토스트는 apiInstance)
    }
  }

  const handleRequestDelete = async (
    reason: InquiryDeleteReason,
    requestDetail: string
  ) => {
    if (isRequesting) return
    try {
      await requestDelete({
        inquiryId,
        data: { reason, detail: requestDetail || undefined },
      })
      setIsDeleteOpen(false)
      toast.success("삭제를 요청했어요", {
        description: "운영팀이 검토한 뒤 알림으로 알려 드려요",
      })
    } catch {
      // 실패 토스트는 apiInstance가 띄운다
    }
  }

  // [템플릿으로 저장](U-8) — 문의 유형 · 답변 앞 1,000자를 채운 등록 화면으로
  const saveAsTemplate = () => {
    if (!detail.answerContent) return
    const state: AnswerTemplateDraftState = {
      fromInquiry: {
        inquiryNumber: detail.inquiryNumber,
        category: detail.type,
        content: detail.answerContent.slice(0, ANSWER_TEMPLATE_CONTENT_MAX),
      },
    }
    navigate(ANSWER_TEMPLATE_WRITE_PATH, { state })
  }

  /* ─────────── 왼쪽 카드 ─────────── */

  // 요청 직전 상태 이름 — 삭제 요청 중에는 statusLabel이 「삭제 요청」이라 답변 축으로 고른다
  const priorStatus = ANSWER_STATUS_LABEL[detail.status]

  const deleteRequestCard = deleteRequest && (isUnderReview || isDeleted) && (
    <K3Card
      title="삭제 요청"
      aside={`${formatShortDateTime(deleteRequest.requestedAt)} 요청`}
      lead={
        isDeleted ? (
          <>
            <Em>{formatShortDateTime(deleteRequest.deletedAt)}</Em>에 삭제돼
            소비자 화면에서 내려갔어요
          </>
        ) : (
          <>
            운영팀이 삭제 요청을 <Em>검토하고 있어요</Em>
          </>
        )
      }
      foot={
        isUnderReview
          ? `삭제되거나, 반려되면 요청 전 상태(${priorStatus})로 돌아가요`
          : undefined
      }
    >
      <InfoGrid
        rows={[
          { label: "요청 사유", value: deleteRequest.reasonName },
          !!deleteRequest.detail && {
            label: "상세 설명",
            value: deleteRequest.detail,
          },
        ]}
      />
    </K3Card>
  )

  const rejectedCard = isRejected && deleteRequest && (
    <K3Card
      title="삭제 요청 결과"
      aside={`${formatShortDateTime(deleteRequest.reviewedAt)} 반려`}
      lead={
        <>
          삭제 요청이 <Em>반려</Em>됐고, 문의는 그대로 게시돼요
        </>
      }
    >
      <InfoGrid
        rows={[
          { label: "요청 사유", value: deleteRequest.reasonName },
          !!deleteRequest.rejectReason && {
            label: "반려 사유",
            value: deleteRequest.rejectReason,
          },
        ]}
      />
    </K3Card>
  )

  const inquiryCard = (
    <K3Card
      title="문의"
      aside={
        <>
          {detail.typeName} ·{" "}
          {detail.secret && (
            <Lock
              className="mr-1 inline-block size-3 align-[-1px]"
              strokeWidth={2}
              aria-hidden
            />
          )}
          {detail.visibilityName}
        </>
      }
      foot={
        isDeleted
          ? "원문은 분쟁에 대비해 보관하고 이 화면에서만 볼 수 있어요"
          : undefined
      }
    >
      <p className="m-0 mb-3.5 whitespace-pre-wrap text-[15px] font-semibold leading-[1.6] text-sz-n-900">
        {detail.content}
      </p>
      {detail.imageUrls.length > 0 && (
        <div className="mb-3.5 flex gap-2">
          {detail.imageUrls.map((url, index) => (
            <a
              key={url}
              href={url}
              target="_blank"
              rel="noreferrer"
              className="block size-[72px] overflow-hidden rounded-[6px] border border-sz-n-200 bg-sz-n-100"
            >
              <img
                src={url}
                alt={`첨부 사진 ${index + 1}`}
                className="size-full object-cover"
              />
            </a>
          ))}
        </div>
      )}
      <InfoGrid
        rows={[
          {
            label: "상품",
            value: (
              <>
                {detail.productName}
                <button
                  type="button"
                  onClick={() => navigate(`/product/edit/${detail.productId}`)}
                  className="ml-2 cursor-pointer text-[12px] font-normal text-sz-accent-600 underline"
                >
                  상품 상세 보기
                </button>
              </>
            ),
          },
          // 닉네임 마스킹만 — 브랜드는 실명 · 연락처 · 회원 상세를 볼 수 없다
          { label: "작성자", value: detail.writerName },
          { label: "등록", value: formatDateTimeShort(detail.createdAt) },
        ]}
      />
    </K3Card>
  )

  const answerMeta =
    isWriting || isEditing
      ? brandName
      : detail.answeredAt
        ? `${formatShortDateTime(detail.answeredAt)} 등록${
            detail.answerModifiedAt
              ? ` · ${formatShortDateTime(detail.answerModifiedAt)} 수정`
              : ""
          }`
        : undefined

  const answerCard = (
    <K3Card
      title="답변"
      aside={answerMeta}
      foot={
        isWriting || isEditing
          ? detail.secret
            ? "비밀글이라 답변해도 작성자에게만 보여요 · 상품 상세에는 잠금 표시만 나와요"
            : "답변을 등록하면 상품 상세에 질문과 함께 공개돼요 · 작성자는 닉네임 일부만 보여요"
          : undefined
      }
    >
      {isWriting || isEditing ? (
        <AnswerEditor
          value={draft}
          onChange={setDraft}
          inquiryType={detail.type}
        />
      ) : detail.answerContent ? (
        <p className="m-0 whitespace-pre-wrap text-[13px] leading-[1.7] text-sz-n-900">
          {detail.answerContent}
        </p>
      ) : (
        <p className="m-0 text-[12px] text-sz-n-500">
          답변 없이 종료된 문의예요
        </p>
      )}
    </K3Card>
  )

  /* ─────────── 오른쪽 패널 ─────────── */

  const deleteButton = detail.canRequestDelete && (
    <Btn variant="secondary" onClick={() => setIsDeleteOpen(true)}>
      {isRejected ? "문의 삭제 재요청" : "문의 삭제 요청"}
    </Btn>
  )

  let status: { title: string; sub?: ReactNode }
  let actions: ReactNode = null
  let fine: ReactNode

  if (isDeleted) {
    status = {
      title: "삭제된 문의예요",
      sub: `${formatShortDateTime(deleteRequest?.deletedAt)} 운영팀 삭제`,
    }
    fine = (
      <>
        삭제 사유는 공개되지 않아요 · 되돌리려면{" "}
        <button
          type="button"
          onClick={() =>
            navigate(
              operatorThreadPath("PRODUCT_INQUIRY_RESTORE", {
                id: detail.inquiryId,
                name: detail.productName,
              })
            )
          }
          className="cursor-pointer font-medium text-sz-accent-600 hover:underline"
        >
          운영팀 스레드
        </button>
        로 문의해 주세요
      </>
    )
  } else if (isUnderReview) {
    status = {
      title: "삭제 요청을 검토하고 있어요",
      sub: `${formatShortDateTime(deleteRequest?.requestedAt)} 요청 · 결과는 알림으로 알려드려요`,
    }
    fine = "요청은 취소할 수 없어요 · 검토 중에도 문의는 그대로 게시돼요"
  } else if (isEditing) {
    status = {
      title: "답변을 수정하고 있어요",
      sub: "저장하면 수정 시각이 함께 표시돼요",
    }
    actions = (
      <>
        <Btn
          variant="primary"
          isLoading={isModifying}
          disabled={
            !trimmedDraft || trimmedDraft === detail.answerContent?.trim()
          }
          onClick={handleModify}
        >
          저장
        </Btn>
        <Btn variant="secondary" onClick={() => setIsEditingAnswer(false)}>
          취소
        </Btn>
      </>
    )
    fine = "수정한 답변은 상품 상세에 바로 반영돼요"
  } else if (isRejected) {
    status = {
      title: "삭제 요청이 반려됐어요",
      sub: `${formatShortDateTime(deleteRequest?.reviewedAt)} · ${priorStatus} 상태로 돌아왔어요`,
    }
    actions = (
      <>
        {isWriting && (
          <Btn
            variant="primary"
            isLoading={isRegistering}
            disabled={!trimmedDraft}
            onClick={handleRegister}
          >
            답변 등록
          </Btn>
        )}
        {detail.canModifyAnswer && (
          <Btn variant="secondary" onClick={startEdit}>
            답변 수정
          </Btn>
        )}
        {deleteButton}
      </>
    )
    fine = "사유를 보완해 다시 요청할 수 있어요"
  } else if (isWriting) {
    const deadline = answerDeadlineView(detail)
    status = {
      title: "답변을 기다리고 있어요",
      sub: (
        <>
          {formatShortDateTime(detail.createdAt)} 등록
          {deadline && (
            <>
              {" · "}
              <span className={deadline.className}>{deadline.longLabel}</span>
            </>
          )}
        </>
      ),
    }
    actions = (
      <>
        <Btn
          variant="primary"
          isLoading={isRegistering}
          disabled={!trimmedDraft}
          onClick={handleRegister}
        >
          답변 등록
        </Btn>
        {deleteButton}
      </>
    )
    fine = detail.secret
      ? "공개 · 비밀글은 작성자가 정하고 바꿀 수 없어요"
      : "비방 · 개인정보 · 광고 같은 문의는 운영팀에 삭제를 요청할 수 있어요"
  } else {
    status = {
      title: "답변을 등록했어요",
      sub: [
        formatShortDateTime(detail.answeredAt),
        detail.answerElapsedText && `답변까지 ${detail.answerElapsedText}`,
      ]
        .filter(Boolean)
        .join(" · "),
    }
    actions = (
      <>
        {detail.canModifyAnswer && (
          <Btn variant="secondary" onClick={startEdit}>
            답변 수정
          </Btn>
        )}
        {!!detail.answerContent && (
          <Btn variant="secondary" onClick={saveAsTemplate}>
            템플릿으로 저장
          </Btn>
        )}
        {deleteButton}
      </>
    )
    fine =
      "답변을 수정하면 수정 시각이 함께 표시돼요 · [템플릿으로 저장]은 이 답변이 채워진 등록 화면으로 가요"
  }

  return (
    <>
      <DetailLayout
        panel={
          <>
            <PanelCard>
              <PanelStatus title={status.title} sub={status.sub} />
              {actions && <PanelActions>{actions}</PanelActions>}
              <PanelFine>{fine}</PanelFine>
            </PanelCard>
            <PanelHistory
              items={detail.history.map(item => ({
                label: historyLabel(item, detail.secret),
                at: formatShortDateTime(item.occurredAt),
              }))}
            />
          </>
        }
      >
        {deleteRequestCard}
        {rejectedCard}
        {inquiryCard}
        {/* 시안 B7 — 답변 없이 삭제된 문의에는 답변 카드를 두지 않는다 */}
        {!(isDeleted && !detail.answerContent) && answerCard}
      </DetailLayout>

      <DeleteRequestModal
        open={isDeleteOpen}
        onOpenChange={setIsDeleteOpen}
        isSubmitting={isRequesting}
        target={{
          inquiryNumber: detail.inquiryNumber,
          productName: detail.productName,
          content: detail.content,
        }}
        onSubmit={handleRequestDelete}
      />
    </>
  )
}
