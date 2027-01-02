import NotReady from "@/common/components/NotReady/NotReady"
import StatusBadge from "@/common/components/StatusBadge/StatusBadge"
import toast from "@/common/lib/toast"
import { useMarketStore } from "@/common/stores/useMarketStore"
import Btn from "@/features/contracts/components/shared/Btn"
import {
  DetailHeader,
  DetailLayout,
} from "@/common/components/DetailLayout/DetailLayout"
import {
  AdjustmentHistoryCard,
  AmountCard,
  CashReceiptCard,
  PayoutInfoCard,
  PayoutRouteCard,
  StatementCard,
} from "@/features/settlement/components/detail/SettlementCards"
import { getApiErrorMessage } from "@/features/contracts/utils/apiError"
import { SettlementPanel } from "@/features/settlement/components/detail/SettlementPanel"
import { SETTLEMENT_PAGE_CLASS } from "@/features/settlement/components/list/SettlementListParts"
import AdjustmentRequestModal from "@/features/settlement/components/modals/AdjustmentRequestModal"
import CashReceiptRejectModal from "@/features/settlement/components/modals/CashReceiptRejectModal"
import PasswordConfirmModal from "@/features/settlement/components/modals/PasswordConfirmModal"
import {
  CONNECTIONS_PATH,
  PERFORMANCE_PATH,
  SETTLEMENT_ACCOUNT_PATH,
  SETTLEMENT_LIST_PATH,
} from "@/features/settlement/constants/params"
import {
  useConfirmCashReceipt,
  useGetSettlementDetail,
} from "@/features/settlement/hooks/useSettlementQueries"
import {
  PasswordConfirmRequiredError,
  settlementService,
} from "@/features/settlement/services/settlementService"
import type {
  SettlementDetail,
  SettlementTaxDocument,
} from "@/features/settlement/types"
import { formatPeriod } from "@/features/settlement/utils/format"
import {
  detailView,
  viewLabel,
  viewVariant,
} from "@/features/settlement/utils/status"
import { isAxiosError } from "axios"
import { Loader2 } from "lucide-react"
import { useState } from "react"
import {
  useLocation,
  useNavigate,
  useParams as useRouteParams,
} from "react-router-dom"

/**
 * 정산 상세(ui-partner-13 rev.16 — D2 정산 확인 중 · D4 조정 협의 · D5 지급 예정 · D7 지급 실패 ·
 * D1/D3 지급 완료 · D6/D6b 현금영수증 확인).
 *
 * 스튜디오 10과 같은 틀 — 왼쪽 카드(할 일 카드 → 금액 → 지급 경로 → 정산 명세 → 지급 정보) +
 * 오른쪽 고정 패널(상태 문장 · 내 수취액 · 단계 점 · 버튼 · 증빙 · 이력). 버튼은 패널에만 둔다.
 * 금액을 바꾸는 경로는 정산 확인 기간의 [정산 조정 요청](C1) 하나뿐이고, 협의 응답은 이슈 스레드에서만 한다.
 * 버튼 열림은 서버 `actions` · `cashReceipt.canConfirm`이 정한다.
 */
export default function SettlementDetailPage() {
  const navigate = useNavigate()
  const location = useLocation()
  const { settlementId } = useRouteParams()
  const id = Number(settlementId)
  const {
    data: detail,
    isLoading,
    isError,
    error,
    refetch,
  } = useGetSettlementDetail(id)

  const goList = () => navigate(`${SETTLEMENT_LIST_PATH}${location.search}`)

  if (isLoading) {
    return (
      <div className="flex justify-center py-[120px]">
        <Loader2 className="size-5 animate-spin text-sz-n-400" />
      </div>
    )
  }

  if (isError || !detail) {
    // 남의 정산 · 없는 정산은 서버가 404로 존재를 알리지 않는다 — 그 밖의 실패는 다시 시도할 수 있게
    const notFound =
      !Number.isFinite(id) ||
      (isAxiosError(error) && error.response?.status === 404)
    return (
      <div className="overflow-hidden rounded-[8px] border border-sz-n-200 bg-white">
        {notFound ? (
          <NotReady
            title="정산 내역을 찾을 수 없어요"
            action={
              <Btn variant="secondary" onClick={goList}>
                목록
              </Btn>
            }
          >
            삭제됐거나 볼 수 없는 정산이에요.
          </NotReady>
        ) : (
          <NotReady
            title="정산 내역을 불러오지 못했어요"
            action={
              <div className="flex gap-1.5">
                <Btn variant="secondary" onClick={goList}>
                  목록
                </Btn>
                <Btn variant="primary" onClick={() => refetch()}>
                  다시 시도
                </Btn>
              </div>
            }
          >
            네트워크 상태를 확인한 뒤 다시 시도해 주세요.
          </NotReady>
        )}
      </div>
    )
  }

  return (
    <SettlementDetailView
      detail={detail}
      onGoList={goList}
      onGoPerformance={() =>
        navigate(`${PERFORMANCE_PATH}/${detail.groupBuy.groupBuyId}`)
      }
      onOpenThread={threadId =>
        navigate(`${CONNECTIONS_PATH}?threadId=${threadId}`)
      }
      onGoAccount={() => navigate(SETTLEMENT_ACCOUNT_PATH)}
    />
  )
}

function SettlementDetailView(props: {
  detail: SettlementDetail
  onGoList: () => void
  onGoPerformance: () => void
  /** 이슈 스레드(ui-partner-14) — 연결·소통에서 그 스레드를 연다 */
  onOpenThread: (threadId: number) => void
  onGoAccount: () => void
}) {
  const { detail, onGoList, onGoPerformance, onOpenThread, onGoAccount } = props
  const { market } = useMarketStore()
  const brandName = market?.marketName || "브랜드"
  const view = detailView(detail)
  const [adjustOpen, setAdjustOpen] = useState(false)
  const [rejectOpen, setRejectOpen] = useState(false)
  const [statementDownloading, setStatementDownloading] = useState(false)
  const [downloadingKey, setDownloadingKey] = useState<string | null>(null)
  const [lockedDocument, setLockedDocument] = useState<{
    documentId: number
    type: string
  } | null>(null)
  const [openingCashReceipt, setOpeningCashReceipt] = useState(false)
  const confirmCashReceipt = useConfirmCashReceipt(detail.settlementId)

  // 실패 문구는 서비스가 서버 메시지로 띄운다(파일 응답이라 공용 인터셉터는 끈다)
  const runDownload = async (key: string, task: () => Promise<void>) => {
    setDownloadingKey(key)
    try {
      await task()
    } catch {
      // 토스트 처리됨
    } finally {
      setDownloadingKey(null)
    }
  }

  const handleDownloadStatement = async () => {
    setStatementDownloading(true)
    try {
      await settlementService.downloadStatement(
        detail.settlementId,
        detail.settlementNumber
      )
    } catch {
      // 토스트 처리됨
    } finally {
      setStatementDownloading(false)
    }
  }

  // 원천징수영수증이 아직 만들어지지 않았으면 문서 번호가 없다(null) — [다운로드]가 막혀 여기 오지 않는다
  const handleDownloadDocument = (document: SettlementTaxDocument) => {
    const { documentId, type } = document
    if (documentId == null) return
    void runDownload(`doc-${documentId}`, async () => {
      try {
        await settlementService.downloadTaxDocument(
          detail.settlementId,
          { documentId, type },
          detail.settlementNumber
        )
      } catch (error) {
        // 주민등록번호가 든 영수증은 비밀번호를 확인하는 서버면 여기서 창을 연다(D1a)
        if (error instanceof PasswordConfirmRequiredError) {
          setLockedDocument({ documentId, type })
        }
      }
    })
  }

  const handleConfirmPassword = async (password: string) => {
    if (!lockedDocument) return null
    let token: string
    try {
      token = await settlementService.confirmPassword(password)
    } catch (error) {
      return (
        // 시안은 칸 아래 문장 끝에 마침표를 찍지 않는다(D1a)
        getApiErrorMessage(error)?.replace(/\.$/, "") ??
        "비밀번호를 확인하지 못했어요. 잠시 뒤에 다시 시도해 주세요"
      )
    }
    try {
      await settlementService.downloadTaxDocument(
        detail.settlementId,
        lockedDocument,
        detail.settlementNumber,
        token
      )
    } catch (error) {
      if (error instanceof PasswordConfirmRequiredError) {
        return "비밀번호를 다시 확인해 주세요"
      }
      // 그 밖의 실패는 서비스가 토스트로 알렸다
      return null
    }
    setLockedDocument(null)
    return null
  }

  const handleOpenCashReceipt = async () => {
    if (!detail.cashReceipt) return
    setOpeningCashReceipt(true)
    try {
      await settlementService.openCashReceipt(
        detail.settlementId,
        detail.cashReceipt,
        detail.settlementNumber
      )
    } catch {
      // 토스트 처리됨
    } finally {
      setOpeningCashReceipt(false)
    }
  }

  const handleDownloadCashReceipt = () => {
    const receipt = detail.cashReceipt
    if (!receipt) return
    void runDownload("cash-receipt", () =>
      settlementService.downloadCashReceipt(
        detail.settlementId,
        receipt,
        detail.settlementNumber
      )
    )
  }

  const handleOpenThread = () => {
    if (detail.adjustment) onOpenThread(detail.adjustment.threadId)
  }

  return (
    <div className={SETTLEMENT_PAGE_CLASS}>
      <DetailHeader
        variant="report"
        back={{ label: "정산 목록으로", onClick: onGoList }}
        title={detail.groupBuy.title}
        badge={
          <StatusBadge variant={viewVariant(view)}>
            {viewLabel(view)}
          </StatusBadge>
        }
        description={`${detail.influencer.showroomName} · 정산 대상 기간 ${formatPeriod(detail.periodStartAt, detail.periodEndAt, true)}`}
      />

      <DetailLayout
        panel={
          <SettlementPanel
            detail={detail}
            view={view}
            brandName={brandName}
            actions={{
              onRequestAdjustment: () => setAdjustOpen(true),
              onOpenThread: handleOpenThread,
              onGoPerformance,
              onGoAccount,
              onConfirmCashReceipt: () =>
                confirmCashReceipt.mutate(undefined, {
                  onSuccess: () => toast.success("현금영수증을 확인했어요"),
                }),
              onRejectCashReceipt: () => setRejectOpen(true),
              onOpenCashReceipt: () => void handleOpenCashReceipt(),
              onDownloadCashReceipt: handleDownloadCashReceipt,
              onDownloadDocument: handleDownloadDocument,
              isConfirming: confirmCashReceipt.isPending,
              openingCashReceipt,
              downloadingKey,
            }}
          />
        }
      >
        <AdjustmentHistoryCard
          detail={detail}
          view={view}
          brandName={brandName}
        />
        <CashReceiptCard detail={detail} view={view} brandName={brandName} />
        <AmountCard detail={detail} view={view} brandName={brandName} />
        <PayoutRouteCard detail={detail} view={view} brandName={brandName} />
        <StatementCard
          detail={detail}
          view={view}
          brandName={brandName}
          isDownloading={statementDownloading}
          onDownload={handleDownloadStatement}
        />
        <PayoutInfoCard detail={detail} view={view} brandName={brandName} />
      </DetailLayout>

      {adjustOpen && detail.actions.canRequestAdjustment && (
        <AdjustmentRequestModal
          detail={detail}
          onClose={() => setAdjustOpen(false)}
          onRequested={() => {
            setAdjustOpen(false)
            toast.info(
              "정산 조정을 요청했어요. 합의 전까지 정산이 보류되고 이슈가 열렸어요."
            )
          }}
        />
      )}

      {lockedDocument && (
        <PasswordConfirmModal
          description="영수증에 인플루언서의 주민등록번호가 들어 있어요"
          submitLabel="영수증 다운로드"
          onClose={() => setLockedDocument(null)}
          onSubmit={handleConfirmPassword}
        />
      )}

      {rejectOpen && detail.cashReceipt && (
        <CashReceiptRejectModal
          detail={detail}
          onClose={() => setRejectOpen(false)}
          onRejected={() => {
            setRejectOpen(false)
            toast.success("현금영수증을 반려했어요")
          }}
        />
      )}
    </div>
  )
}
