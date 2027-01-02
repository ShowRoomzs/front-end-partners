import NotReady from "@/common/components/NotReady/NotReady"
import StatusBadge from "@/common/components/StatusBadge/StatusBadge"
import toast from "@/common/lib/toast"
import { useMarketStore } from "@/common/stores/useMarketStore"
import Btn from "@/features/contracts/components/shared/Btn"
import { CONTRACT_LIST_PATH } from "@/features/contracts/constants/params"
import CostCard from "@/features/performance/components/detail/CostSection"
import {
  BreakdownCard,
  ConsumersCard,
  ContentCard,
  DeliveryCard,
  FunnelCard,
  OverviewCard,
  ProductCard,
} from "@/features/performance/components/detail/PerformanceCards"
import PerformancePanel from "@/features/performance/components/detail/PerformancePanel"
import ReportDownloadModal from "@/features/performance/components/detail/ReportDownloadModal"
import {
  DetailHeader,
  DetailLayout,
} from "@/common/components/DetailLayout/DetailLayout"
import {
  PERFORMANCE_GROUP_LABEL,
  PERFORMANCE_GROUP_VARIANT,
  PERFORMANCE_LIST_PATH,
} from "@/features/performance/constants/params"
import {
  useGetPerformanceDetail,
  useSavePerformanceCost,
} from "@/features/performance/hooks/usePerformanceQueries"
import { performanceService } from "@/features/performance/services/performanceService"
import type {
  PerformanceCostRequest,
  PerformanceDetail,
} from "@/features/performance/types"
import { formatPeriod } from "@/features/performance/utils/format"
import {
  CONNECTIONS_PATH,
  SETTLEMENT_LIST_PATH,
} from "@/features/settlement/constants/params"
import { isAxiosError } from "axios"
import { Loader2 } from "lucide-react"
import { useState } from "react"
import {
  useLocation,
  useNavigate,
  useParams as useRouteParams,
} from "react-router-dom"

/** 서버 실패 문구(집계 중 잠김 · 항목 불일치 · 금액 범위)를 그대로 띄운다 */
function toastSaveError(error: unknown) {
  const message =
    isAxiosError(error) && typeof error.response?.data?.message === "string"
      ? error.response.data.message
      : "원가를 저장하지 못했어요. 잠시 뒤 다시 시도해 주세요."
  toast.error(message)
}

/**
 * 공구 성과 상세(ui-partner-12 rev.15 D1 · D2 · D3 · D4 · D1-C · D1-D) — K3 틀(왼쪽 카드 + 오른쪽 고정 패널).
 * 수치의 상태(예정 · 정산 후 확정 · 협의 중 · 합의 반영)는 서버 `PerformanceFigure.state`가 정하고 화면은 그대로 그린다.
 * 조정 협의 응답은 이 화면에서 하지 않는다(이슈 스레드에서만) · 행동 버튼은 패널에만.
 */
export default function PerformanceDetailPage() {
  const navigate = useNavigate()
  const location = useLocation()
  const { groupBuyId } = useRouteParams()
  const id = Number(groupBuyId)
  const {
    data: detail,
    isLoading,
    isError,
    error,
    refetch,
  } = useGetPerformanceDetail(id)

  const goList = () => navigate(`${PERFORMANCE_LIST_PATH}${location.search}`)

  if (isLoading) {
    return (
      <div className="flex justify-center py-[120px]">
        <Loader2 className="size-5 animate-spin text-sz-n-400" />
      </div>
    )
  }

  if (isError || !detail) {
    // 남의 공구 · 없는 공구는 404
    const notFound =
      !Number.isFinite(id) ||
      (isAxiosError(error) && error.response?.status === 404)
    return (
      <div className="overflow-hidden rounded-[8px] border border-sz-n-200 bg-white">
        {notFound ? (
          <NotReady
            title="공구 성과를 찾을 수 없어요"
            action={
              <Btn variant="secondary" onClick={goList}>
                목록
              </Btn>
            }
          >
            삭제됐거나 볼 수 없는 공구예요.
          </NotReady>
        ) : (
          <NotReady
            title="공구 성과를 불러오지 못했어요"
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

  return <PerformanceDetailView detail={detail} onGoList={goList} />
}

function PerformanceDetailView(props: {
  detail: PerformanceDetail
  onGoList: () => void
}) {
  const { detail, onGoList } = props
  const navigate = useNavigate()
  const { market } = useMarketStore()
  const saveCost = useSavePerformanceCost(detail.groupBuyId)
  const [reportOpen, setReportOpen] = useState(false)
  const [reportDownloading, setReportDownloading] = useState(false)
  const group = detail.stage

  const handleSave = (body: PerformanceCostRequest) =>
    saveCost.mutate(body, {
      onSuccess: () => toast.success("원가를 저장했어요."),
      onError: toastSaveError,
    })

  // 성과 보고서(R1 · 설계서 63) — 서버 `report.available`(정산 완료만)일 때만 켠다. 집계 중 · 조정 협의는 막힌 버튼(시안 D2 · D3)
  const report = detail.report
  const reportAvailable = report?.available === true
  const reportTitle = reportAvailable
    ? undefined
    : group !== "SETTLED"
      ? "정산이 완료되면 다운로드할 수 있어요"
      : "지금은 다운로드할 수 없어요"

  const handleDownloadReport = async (includeProfitability: boolean) => {
    setReportDownloading(true)
    try {
      await performanceService.downloadReport(
        detail.groupBuyId,
        includeProfitability
      )
      setReportOpen(false)
    } catch {
      // 실패 문구(409 · 503)는 서비스가 서버 메시지로 띄운다
    } finally {
      setReportDownloading(false)
    }
  }

  return (
    <div className="leading-[1.6]">
      <DetailHeader
        variant="report"
        back={{ label: "성과 목록으로", onClick: onGoList }}
        title={detail.groupBuyTitle}
        badge={
          <StatusBadge variant={PERFORMANCE_GROUP_VARIANT[group]}>
            {PERFORMANCE_GROUP_LABEL[group]}
          </StatusBadge>
        }
        description={`${detail.influencer.showroomName} · ${formatPeriod(detail.periodStart, detail.periodEnd, true)}`}
        right={
          <>
            {/* 연결·소통은 스레드 ID 대신 상대 쇼룸명으로도 1:1 대화방을 고른다 */}
            <Btn
              variant="secondary"
              onClick={() =>
                navigate(
                  `${CONNECTIONS_PATH}?counterpart=${encodeURIComponent(detail.influencer.showroomName)}`
                )
              }
            >
              이 인플루언서와 재협업 제안
            </Btn>
          </>
        }
      />

      <DetailLayout
        panel={
          <PerformancePanel
            detail={detail}
            brandName={market?.marketName ?? "브랜드"}
            report={{
              enabled: reportAvailable,
              title: reportTitle,
              onClick: () => setReportOpen(true),
            }}
            onOpenSettlement={settlementId =>
              navigate(`${SETTLEMENT_LIST_PATH}/${settlementId}`)
            }
            onOpenThread={threadId =>
              navigate(`${CONNECTIONS_PATH}?threadId=${threadId}`)
            }
            onOpenContract={() =>
              navigate(`${CONTRACT_LIST_PATH}/${detail.contract.contractId}`)
            }
          />
        }
      >
        <OverviewCard detail={detail} />
        <FunnelCard detail={detail} />
        <ContentCard detail={detail} />
        <ProductCard detail={detail} />
        <BreakdownCard detail={detail} />
        <DeliveryCard detail={detail} />
        <ConsumersCard detail={detail} />
        {/* 저장 응답으로 원가가 바뀌면 입력칸을 서버 값으로 다시 채운다 */}
        <CostCard
          key={`${detail.groupBuyId}:${detail.cost.updatedAt ?? ""}:${detail.cost.editable}`}
          cost={detail.cost}
          isSaving={saveCost.isPending}
          onSave={handleSave}
        />
      </DetailLayout>

      {reportOpen && (
        <ReportDownloadModal
          groupBuyTitle={detail.groupBuyTitle}
          profitabilityAvailable={report?.profitabilityAvailable === true}
          isDownloading={reportDownloading}
          onClose={() => setReportOpen(false)}
          onDownload={handleDownloadReport}
        />
      )}
    </div>
  )
}
