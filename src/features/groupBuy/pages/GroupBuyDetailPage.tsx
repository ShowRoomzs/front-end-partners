import { operatorThreadPath } from "@/features/connections/utils/operatorRequest"
import {
  DetailHeader,
  DetailLayout,
} from "@/common/components/DetailLayout/DetailLayout"
import RecordNav from "@/common/components/RecordNav/RecordNav"
import TerminationRequestModal from "@/features/contracts/components/modals/TerminationRequestModal"
import Btn from "@/features/contracts/components/shared/Btn"
import { TERMINATION_PENDING_TEXT } from "@/features/contracts/constants/provisional"
import { useGetContractDetail } from "@/features/contracts/hooks/useContractQueries"
import { useAccountSuspension } from "@/features/suspension"
import {
  ContractTermsCard,
  ItemSalesCard,
  ItemsCard,
  PostCard,
  SalesSummaryCard,
} from "@/features/groupBuy/components/detail/GroupBuyCards"
import GroupBuyPanel from "@/features/groupBuy/components/detail/GroupBuyPanel"
import { SituationCards } from "@/features/groupBuy/components/detail/SituationCards"
import {
  AppealModal,
  EarlyCloseRequestModal,
  ExtensionRequestModal,
  SuspensionRequestModal,
} from "@/features/groupBuy/components/modals/GroupBuyModals"
import {
  GROUP_BUY_INITIAL_PARAMS,
  GROUP_BUY_LIST_PATH,
} from "@/features/groupBuy/constants/params"
import {
  useConfirmStock,
  useRequestEarlyClose,
  useRequestExtension,
  useRequestSuspension,
  useRequestTermination,
  useSubmitAppeal,
} from "@/features/groupBuy/hooks/useGroupBuyMutations"
import { useGetGroupBuyDetail } from "@/features/groupBuy/hooks/useGroupBuyQueries"
import {
  salesFromDetail,
  salesFromPerformance,
} from "@/features/groupBuy/utils/sales"
import {
  groupBuyStatusLabel,
  headerMeta,
  sellingSituation,
} from "@/features/groupBuy/utils/view"
import { useGetPerformanceDetail } from "@/features/performance/hooks/usePerformanceQueries"
import { useGetSettlementDetail } from "@/features/settlement/hooks/useSettlementQueries"
import { GbBadge } from "@/features/groupBuy/components/shared/GbParts"
import { usePageSubtitle } from "@/common/components/MainLayout/usePageSubtitle"
import { useMarketStore } from "@/common/stores/useMarketStore"
import { useCallback, useMemo, useState } from "react"
import toast from "@/common/lib/toast"
import {
  useLocation,
  useNavigate,
  useParams as useRouteParams,
} from "react-router-dom"

type ModalKind =
  | "extension"
  | "earlyClose"
  | "suspension"
  | "termination"
  | "appeal"
  | null

/**
 * `/group-buy/:groupBuyId` — 상세 B1~B7a가 모두 이 한 화면이다.
 * 서버가 상태·요청·통지·권한을 판정해 내려주고, 화면은 그 값으로 카드 구성을 고른다.
 * 왼쪽: 지금 볼 카드 → 판매 요약 → 상품별 판매 → 게시물 → 계약 조건 / 오른쪽 고정 패널: 상태 · 단계 · 버튼 · 이력.
 */
export default function GroupBuyDetailPage() {
  const navigate = useNavigate()
  const location = useLocation()
  const { groupBuyId: idParam } = useRouteParams<{ groupBuyId: string }>()
  const groupBuyId = Number(idParam)
  const { market } = useMarketStore()

  usePageSubtitle("공구 상세")

  // 목록 조건을 넘기면 서버가 그 범위로 이전/다음 공구를 계산한다
  const navParams = useMemo(() => {
    const query = new URLSearchParams(location.search)
    return {
      tab: query.get("tab") ?? undefined,
      keyword: query.get("keyword") || undefined,
      // 목록 없이 바로 들어온 경우(알림 등)도 목록 기본 정렬로 이웃을 계산한다 — 서버 기본값은 시작일순이다
      sort: query.get("sort") ?? GROUP_BUY_INITIAL_PARAMS.sort,
    }
  }, [location.search])

  const {
    data: detail,
    isLoading,
    isError,
  } = useGetGroupBuyDetail(groupBuyId, navParams)
  const [modal, setModal] = useState<ModalKind>(null)
  const { isSuspended } = useAccountSuspension()
  const { mutate: confirmStock, isPending: isConfirming } = useConfirmStock()
  const { mutate: requestExtension, isPending: isExtending } =
    useRequestExtension()
  const { mutate: requestEarlyClose, isPending: isEarlyClosing } =
    useRequestEarlyClose()
  const { mutate: requestSuspension, isPending: isSuspending } =
    useRequestSuspension()
  const { mutate: requestTermination, isPending: isTerminating } =
    useRequestTermination()
  const { mutate: submitAppeal, isPending: isAppealing } = useSubmitAppeal()

  const isEnded = detail?.groupBuy.status === "ENDED"
  // 공구 응답에 없는 리워드 세금 · 지급 기한은 원 계약에서 읽는다
  const { data: contract } = useGetContractDetail(
    detail?.contract.contractId ?? NaN,
    {}
  )
  // 종료 공구의 정산 단계(확인 중 · 조정 협의)와 이력에 쓸 시각 — 정산이 생기기 전이면 부르지 않는다
  const { data: settlement = null, isLoading: isSettlementLoading } =
    useGetSettlementDetail(
      ((isEnded || detail?.groupBuy.status === "SETTLED") &&
        detail.afterEnd?.settlementId) ||
        NaN
    )
  // 종료(정산 전)에는 서버가 `sales`를 내리지 않는다 — 같은 주문을 집계한 성과 상세를 읽는다(주문이 있을 때만)
  const { data: performance } = useGetPerformanceDetail(
    isEnded && detail.orderClosure?.totalCount ? groupBuyId : NaN
  )

  const closeModal = useCallback(() => setModal(null), [])

  const goToList = useCallback(() => {
    navigate({ pathname: GROUP_BUY_LIST_PATH, search: location.search })
  }, [navigate, location.search])

  const goToRecord = useCallback(
    (id: number) => {
      navigate({
        pathname: `${GROUP_BUY_LIST_PATH}/${id}`,
        search: location.search,
      })
    },
    [navigate, location.search]
  )

  const openThreadById = useCallback(
    (threadId: number) => navigate(`/connections?threadId=${threadId}`),
    [navigate]
  )

  if (isLoading || isSettlementLoading) {
    return (
      <div className="rounded-[8px] border border-sz-n-200 bg-white px-5 py-10 text-center text-[12px] text-sz-n-500">
        불러오는 중…
      </div>
    )
  }

  if (isError || !detail) {
    return (
      <div className="flex flex-col items-center gap-3 rounded-[8px] border border-sz-n-200 bg-white px-5 py-10 text-center">
        <div className="text-[13px] font-semibold text-sz-n-700">
          공구를 찾을 수 없어요
        </div>
        <div className="text-[12px] text-sz-n-500">
          삭제되었거나 이 브랜드의 공구가 아니에요.
        </div>
        <Btn variant="secondary" onClick={() => navigate(GROUP_BUY_LIST_PATH)}>
          목록
        </Btn>
      </div>
    )
  }

  const status = detail.groupBuy.status
  const isSelling =
    status === "IN_PROGRESS" || status === "SUSPENSION_SCHEDULED"
  const situation = isSelling ? sellingSituation(detail) : null
  // 판매를 시작한 공구만 실적을 둔다 — 그 전에는 같은 자리에 계약 확정값(공구 상품)
  const sales = isEnded
    ? performance
      ? salesFromPerformance(detail, performance)
      : null
    : isSelling ||
        status === "SETTLED" ||
        (status === "SUSPENDED" && detail.groupBuy.openedAt !== null)
      ? salesFromDetail(detail)
      : null
  const brandName = market?.marketName ?? "브랜드"
  const prevId = detail.navigation?.prevGroupBuyId ?? null
  const nextId = detail.navigation?.nextGroupBuyId ?? null

  const openPairThread = () => {
    if (detail.counterparty.pairThreadId !== null) {
      openThreadById(detail.counterparty.pairThreadId)
    } else {
      navigate(
        `/connections?counterpart=${encodeURIComponent(detail.counterparty.name)}`
      )
    }
  }
  const isRejected = detail.post.status === "REJECTED"
  // 정산이 생겼으면 그 정산 상세로(서버 `afterEnd.settlementId`), 아니면 정산 목록으로
  const goSettlement = () =>
    navigate(
      detail.afterEnd?.settlementId
        ? `/settlement/history/${detail.afterEnd.settlementId}`
        : "/settlement/history"
    )

  return (
    <>
      <DetailHeader
        back={{ label: "공구 목록으로", onClick: goToList }}
        title={detail.groupBuy.title}
        badge={
          <GbBadge tone={detail.groupBuy.statusTone}>
            {groupBuyStatusLabel(
              detail.groupBuy.status,
              detail.groupBuy.statusLabel
            )}
          </GbBadge>
        }
        description={headerMeta(detail, situation, settlement)}
        right={
          <RecordNav
            onPrev={prevId !== null ? () => goToRecord(prevId) : undefined}
            onNext={nextId !== null ? () => goToRecord(nextId) : undefined}
          />
        }
      />

      <DetailLayout
        panel={
          <GroupBuyPanel
            detail={detail}
            situation={situation}
            settlement={settlement}
            brandName={brandName}
            suspended={isSuspended}
            isConfirmingStock={isConfirming}
            onConfirmStock={() =>
              confirmStock(detail.groupBuy.groupBuyId, {
                onSuccess: () =>
                  toast.success("최소 준비 물량 확보를 기록했어요."),
              })
            }
            onOpenThread={openPairThread}
            onOpenOperatorThread={() =>
              navigate(
                operatorThreadPath("GROUP_BUY_SUSPENSION_OPINION", {
                  id: detail.groupBuy.groupBuyId,
                  name: detail.groupBuy.title,
                })
              )
            }
            onOpenIssueThread={openThreadById}
            onGoSales={() => navigate("/sales/orders")}
            onGoSettlement={goSettlement}
            onExtension={() => setModal("extension")}
            onEarlyClose={() => setModal("earlyClose")}
            onSuspension={() => setModal("suspension")}
            onTermination={() => setModal("termination")}
            onAppeal={() => setModal("appeal")}
          />
        }
      >
        <SituationCards
          detail={detail}
          situation={situation}
          settlement={settlement}
          brandName={brandName}
          terminationMemo={contract?.terminationRequest?.memo ?? null}
          onOpenSettlement={goSettlement}
        />
        {/* 시안 B2a — 반려됐으면 사유가 든 게시물이 먼저다 */}
        {isRejected && <PostCard detail={detail} />}
        {sales ? (
          <>
            <SalesSummaryCard
              detail={detail}
              settlement={settlement}
              sales={sales}
            />
            <ItemSalesCard detail={detail} sales={sales} />
          </>
        ) : (
          <ItemsCard detail={detail} />
        )}
        {!isRejected && <PostCard detail={detail} />}
        <ContractTermsCard
          detail={detail}
          contract={contract}
          onOpenContract={() =>
            navigate(`/contract/${detail.contract.contractId}`)
          }
        />
      </DetailLayout>

      {modal === "extension" && !isSuspended && (
        <ExtensionRequestModal
          detail={detail}
          isPending={isExtending}
          onClose={closeModal}
          onConfirm={body =>
            requestExtension(
              { groupBuyId, body },
              {
                onSuccess: () => {
                  closeModal()
                  toast.info(
                    `「${detail.groupBuy.title}」 연장 요청을 보냈어요`,
                    {
                      description:
                        "인플루언서가 수락하면 종료일이 바로 바뀌어요",
                    }
                  )
                },
              }
            )
          }
        />
      )}
      {modal === "earlyClose" && (
        <EarlyCloseRequestModal
          detail={detail}
          isPending={isEarlyClosing}
          onClose={closeModal}
          onConfirm={body =>
            requestEarlyClose(
              { groupBuyId, body },
              {
                onSuccess: () => {
                  closeModal()
                  toast.info("조기 마감을 요청했어요. 운영팀이 검토해요.")
                },
              }
            )
          }
        />
      )}
      {modal === "suspension" && (
        <SuspensionRequestModal
          detail={detail}
          isPending={isSuspending}
          onClose={closeModal}
          onConfirm={body =>
            requestSuspension(
              { groupBuyId, body },
              {
                onSuccess: () => {
                  closeModal()
                  toast.info(
                    "중단을 요청했어요. 검토 중에도 공구는 계속 진행돼요."
                  )
                },
              }
            )
          }
        />
      )}
      {/* 08 C4 = 07 C9 — 해지 요청 창 하나(계약 쪽 공용 창 · 요청서 Y-7) */}
      {modal === "termination" && (
        <TerminationRequestModal
          title={detail.groupBuy.title}
          counterpartyName={detail.counterparty.name}
          establishedAt={detail.contract.concludedAt}
          openAt={detail.timeline.startAt}
          fixedFeeAmount={detail.fixedFee.amount}
          isPending={isTerminating}
          onClose={closeModal}
          onConfirm={body =>
            requestTermination(
              {
                contractId: detail.contract.contractId,
                body: {
                  reasonCode: body.reasonCode,
                  memo: body.memo ?? undefined,
                },
              },
              {
                onSuccess: () => {
                  closeModal()
                  toast.info(TERMINATION_PENDING_TEXT.toast)
                },
              }
            )
          }
        />
      )}
      {modal === "appeal" && (
        <AppealModal
          detail={detail}
          isPending={isAppealing}
          onClose={closeModal}
          onConfirm={({ content, files }) =>
            submitAppeal(
              { groupBuyId, content, files },
              {
                onSuccess: () => {
                  closeModal()
                  toast.info("의견을 제출했어요")
                },
                onError: error => {
                  // 파일 PUT 실패는 우리 API 에러가 아니라 공용 토스트가 뜨지 않는다
                  if (!(error as { isAxiosError?: boolean }).isAxiosError) {
                    toast.error(error.message)
                  }
                },
              }
            )
          }
        />
      )}
    </>
  )
}
