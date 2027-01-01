import { formatDateTimeShort } from "@/common/utils/formatDate"
import { Button } from "@/components/ui/button"
import { SettlementRequestModal } from "@/features/storeManagement/components/ChangeRequestModal/SettlementRequestModal"
import { SubmittedModal } from "@/features/storeManagement/components/ChangeRequestModal/SubmittedModal"
import RequestBanner from "@/features/storeManagement/components/RequestBanner/RequestBanner"
import {
  StoreButtonRow,
  StoreFormCard,
  StoreSection,
  STORE_BUTTON_CLASS,
} from "@/features/storeManagement/components/StoreFormLayout/StoreFormLayout"
import { BASIC_INFO_QUERY_KEYS } from "@/features/storeManagement/constants/queryKeys"
import { useGetSettlementInfo } from "@/features/storeManagement/hooks/useGetSettlementInfo"
import {
  changeRequestService,
  type ChangeRequestCreateResponse,
} from "@/features/storeManagement/services/changeRequestService"
import {
  getBannerActionLabel,
  getBannerDate,
  getBannerTitle,
  getBannerTone,
} from "@/features/storeManagement/utils/changeRequestBanner"
import { useAccountSuspension } from "@/features/suspension"
import { useQueryClient } from "@tanstack/react-query"
import { useState } from "react"

/** 시안 15 S6 — 이 사유로 정지됐을 때만 상단 안내를 둔다(계좌를 고쳐야 정지가 풀린다) */
const SETTLEMENT_MISMATCH_REASON = "SETTLEMENT_INFO_MISMATCH"

export default function SettlementAccountTab() {
  const { data, isLoading } = useGetSettlementInfo()
  // 정지 중에도 [변경 요청]은 그대로다(시안 15 S6) — 정산 정보 불일치로 정지됐는데 못 고치면 풀 방법이 없다
  const { sanction } = useAccountSuspension()
  const showMismatchNotice = sanction?.reason === SETTLEMENT_MISMATCH_REASON
  const queryClient = useQueryClient()

  const [isRequestModalOpen, setIsRequestModalOpen] = useState(false)
  const [submitted, setSubmitted] =
    useState<ChangeRequestCreateResponse | null>(null)
  const [isBannerActionLoading, setIsBannerActionLoading] = useState(false)

  const invalidateSettlement = () =>
    queryClient.invalidateQueries({
      queryKey: [BASIC_INFO_QUERY_KEYS.SETTLEMENT],
    })

  const handleCancelRequest = async (requestId: number) => {
    setIsBannerActionLoading(true)
    try {
      await changeRequestService.cancel(requestId)
      invalidateSettlement()
    } catch {
      // 인터셉터가 토스트 처리
    } finally {
      setIsBannerActionLoading(false)
    }
  }

  const handleAcknowledge = async (requestId: number) => {
    setIsBannerActionLoading(true)
    try {
      await changeRequestService.acknowledge(requestId)
      invalidateSettlement()
    } catch {
      // 인터셉터가 토스트 처리
    } finally {
      setIsBannerActionLoading(false)
    }
  }

  if (isLoading || !data) {
    return (
      <StoreFormCard title="정산 수취 계좌">
        <div className="p-5 text-[12px] text-sz-n-500">불러오는 중…</div>
      </StoreFormCard>
    )
  }

  const banner = data.changeRequest
  const isRequestPending = banner?.status === "PENDING"
  // 요청한 계좌 정보가 통째로 비어 있을 수 있어(항목 값이 서버에서 null) 빈 문자열이면
  // 항목 라벨 나열로 되돌린다 — "null null"이 배너에 찍히는 걸 막는다.
  const requestedAccountText = banner?.requestedAccount
    ? [
        banner.requestedAccount.bankName,
        banner.requestedAccount.maskedAccountNumber,
      ]
        .filter(Boolean)
        .join(" ")
    : ""
  const accountClause =
    requestedAccountText || (banner?.changedFieldLabels.join(", ") ?? "")

  return (
    <>
      {showMismatchNotice && (
        // 시안 15 S6 — 정지 사실은 위 배너가 말하므로 여기는 할 일 한 줄만
        <p className="mb-3 max-w-[820px] rounded-[8px] bg-sz-n-100 px-3.5 py-2.5 text-[12px] leading-[1.6] text-sz-n-700">
          정산 계좌 예금주가 사업자 상호와 달라 지급이 멈춰 있어요. [변경
          요청]으로 계좌를 바로잡아 주세요.
        </p>
      )}
      <StoreFormCard title="정산 수취 계좌">
        {banner && (
          <RequestBanner
            tone={getBannerTone(banner.status)}
            title={getBannerTitle(banner.status, "정산 계좌")}
            body={
              <>
                {formatDateTimeShort(getBannerDate(banner))}{" "}
                {banner.status === "PENDING"
                  ? "요청"
                  : banner.status === "APPROVED"
                    ? "승인"
                    : "반려"}{" "}
                {banner.status === "APPROVED" ? (
                  <>
                    · 새 계좌가 반영됐어요.{" "}
                    <b className="font-semibold">
                      이미 확정된 정산은 기존 계좌로
                    </b>
                    , 다음 정산부터 새 계좌로 지급돼요.
                  </>
                ) : (
                  <>
                    · {accountClause}
                    {banner.status === "PENDING" &&
                      " · 결과는 알림으로 알려드려요"}
                  </>
                )}
              </>
            }
            rejectReason={
              banner.status === "REJECTED" ? banner.rejectReason : null
            }
            rejectReasonDetail={banner.rejectReasonDetail}
            actionLabel={getBannerActionLabel(banner.status)}
            isSubmitting={isBannerActionLoading}
            onAction={() =>
              isRequestPending
                ? handleCancelRequest(banner.requestId)
                : handleAcknowledge(banner.requestId)
            }
          />
        )}

        {/* 시안 2-A `.dl` — 조회 전용이라 입력 칸이 아니라 글자 목록 */}
        <StoreSection>
          <dl className="grid grid-cols-[150px_1fr] items-baseline gap-x-3 gap-y-2.5">
            <dt className="text-[12px] text-sz-n-600">은행</dt>
            <dd className="text-[13px] text-sz-n-900">
              {data.bankName || "-"}
            </dd>
            <dt className="text-[12px] text-sz-n-600">계좌번호</dt>
            <dd className="text-[13px] text-sz-n-900 tabular-nums">
              {data.maskedAccountNumber || "-"}
            </dd>
            <dt className="text-[12px] text-sz-n-600">예금주</dt>
            <dd className="min-w-0 text-[13px] break-words text-sz-n-900">
              {data.accountHolder || "-"}
            </dd>
          </dl>
        </StoreSection>

        <StoreButtonRow>
          <Button
            type="button"
            variant="outline"
            size="sm"
            className={STORE_BUTTON_CLASS}
            disabled={isRequestPending}
            onClick={() => setIsRequestModalOpen(true)}
          >
            변경 요청
          </Button>
        </StoreButtonRow>
      </StoreFormCard>

      <SettlementRequestModal
        isOpen={isRequestModalOpen}
        onClose={() => setIsRequestModalOpen(false)}
        current={data}
        onSubmitted={response => {
          setIsRequestModalOpen(false)
          // 토스트 없이 접수 완료 창 M3(1220 토스트 시안 17 「띄우지 않는 곳」)
          setSubmitted(response)
          invalidateSettlement()
        }}
      />
      <SubmittedModal response={submitted} onClose={() => setSubmitted(null)} />
    </>
  )
}
