import StatusBadge from "@/common/components/StatusBadge/StatusBadge"
import toast from "@/common/lib/toast"
import ClaimPanel, {
  type OpenForm,
} from "@/features/claims/components/detail/ClaimPanel"
import { WideModal } from "@/features/claims/components/detail/DetailParts"
import {
  AttachmentCards,
  CollectionCard,
  DisputeCard,
  HoldCard,
  RefundCard,
  RequestCard,
  ResultCard,
  SameBoxCard,
} from "@/features/claims/components/detail/InfoCards"
import OverturnForm from "@/features/claims/components/detail/OverturnForm"
import RejectForm from "@/features/claims/components/detail/RejectForm"
import {
  useClaimMutations,
  useGetClaimDetail,
} from "@/features/claims/hooks/useClaimQueries"
import { useOverturnForm } from "@/features/claims/hooks/useOverturnForm"
import { useRejectForm } from "@/features/claims/hooks/useRejectForm"
import type { ClaimDetailResponse, ClaimStatus } from "@/features/claims/types"
import {
  claimStageVariant,
  isDisputeRefunded,
  outcomeLabelOf,
} from "@/features/claims/utils/format"
import {
  canChangeFaultOnPass,
  canOverturnOf,
} from "@/features/claims/utils/inspection"
import { Loader2 } from "lucide-react"
import { useState } from "react"

/**
 * 반품·교환 상세 모달(B1 · B1r · B1o · B1s · B2 · B2b · B2c · D1 ~ D4) — 왼쪽 카드 + 오른쪽 고정 패널(A안).
 *
 * 브랜드는 검수 판정까지만 하고 돈은 만지지 않는다 — 금액 입력·환불 실행 요소가 없다.
 * 통과 확인 창(M1)은 없앴다 — [검수 통과]를 누르면 같은 자리 버튼이 [N원 환불 확정] · [취소]로 바뀐다(M-6).
 * 반려 · 사유 번복 폼은 왼쪽 맨 위 카드로 펼치고 제출 버튼은 패널에 둔다(모달 위 모달 금지).
 */
export default function ClaimDetailModal(props: {
  claimId: number
  onClose: () => void
  onPrev?: () => void
  onNext?: () => void
  /** 같은 박스의 다른 신청으로 옮긴다(B2c) */
  onOpenClaim?: (claimId: number) => void
}) {
  const { claimId, onClose, onPrev, onNext, onOpenClaim } = props
  const { data: detail, isLoading, isError } = useGetClaimDetail(claimId)

  return (
    <WideModal
      onClose={onClose}
      onPrev={onPrev}
      onNext={onNext}
      title={
        <>
          <span className="tabular-nums">
            {detail?.summary.claimNumber ?? "—"}
          </span>
          {detail && <ClaimBadge detail={detail} />}
        </>
      }
    >
      {isLoading && (
        <div className="flex justify-center py-24">
          <Loader2 className="size-5 animate-spin text-sz-n-400" />
        </div>
      )}
      {isError && (
        <div className="py-24 text-center text-[12px] text-sz-n-500">
          신청을 찾을 수 없어요. 목록을 새로고침해 주세요.
        </div>
      )}
      {detail && (
        <DetailBody
          key={detail.summary.claimId}
          detail={detail}
          onOpenClaim={onOpenClaim}
        />
      )}
    </WideModal>
  )
}

function ClaimBadge({ detail }: { detail: ClaimDetailResponse }) {
  const { summary } = detail
  // 상세에서는 지나온 일을 적는다(11 B1) — 서버 이름은 「검수 대기」
  const stage =
    summary.statusLabel === "검수 대기" ? "입고 확인 완료" : summary.statusLabel
  return (
    <StatusBadge variant={claimStageVariant(summary)}>
      {outcomeLabelOf(summary) ?? stage}
    </StatusBadge>
  )
}

/** 판정 전 단계 — 같은 박스에 이 상태의 신청이 남아 있으면 환불은 박스 판정이 끝난 뒤 한 번에(Q-3) */
const UNDECIDED_STATUSES: ReadonlyArray<ClaimStatus> = [
  "REQUESTED",
  "COLLECTING",
  "ARRIVED",
  "RECEIVED",
]

function DetailBody(props: {
  detail: ClaimDetailResponse
  onOpenClaim?: (claimId: number) => void
}) {
  const { detail, onOpenClaim } = props
  const { summary, actions } = detail
  const mutations = useClaimMutations()
  /** 판정 폼 — 왼쪽 맨 위 카드로 하나만 펼친다(B1r 반려 · B1o · B2b 사유 번복) */
  const [openForm, setOpenForm] = useState<OpenForm>(null)
  /** [검수 통과]를 누른 뒤 같은 자리 버튼이 [N원 환불 확정] · [취소]로 바뀐 상태 */
  const [passArmed, setPassArmed] = useState(false)
  /** 「배송비는 브랜드가 부담」 — 소비자 귀책 반품만(API faultToSeller · 기본 꺼짐) */
  const [passFault, setPassFault] = useState(false)

  const closeForm = () => setOpenForm(null)
  const rejectForm = useRejectForm(detail, closeForm)
  const overturnForm = useOverturnForm(detail, {
    isOpen: openForm === "OVERTURN",
    onDone: closeForm,
  })

  const isExchange = summary.type === "EXCHANGE"
  const undecided = UNDECIDED_STATUSES.includes(summary.status)
  const sameBox = detail.sameBoxClaims ?? []
  const boxUndecided = sameBox.some(item =>
    UNDECIDED_STATUSES.includes(item.status)
  )
  // 송장 · 입고는 한 곳에만 — 같은 박스는 회수 박스 카드가, 일부 반려로 갈라진 건은 원래 건이 보여 준다(B2c · B1s)
  const hasCollectionCard =
    sameBox.length === 0 &&
    !detail.rejection?.splitFromClaimNumber &&
    !isDisputeRefunded(detail)
  const faultChangeable = actions.canPass && canChangeFaultOnPass(detail)
  const faultToSeller = faultChangeable && passFault
  // 브랜드 부담으로 바꾸면 뺐던 배송비(반품 배송비 + 최초 배송비)와, 고정 배송비 전 주문이면
  // 소비자가 낸 선불 운임을 환불에 더한다(서버 passInspection · FreightPreview.prepaidFreight)
  const restored =
    (detail.refund?.requestDeduction ?? 0) +
    (detail.freightPreview?.prepaidFreight ?? 0)
  const expected = detail.refund
    ? detail.refund.requestExpectedAmount + (faultToSeller ? restored : 0)
    : null

  const handlePass = async () => {
    try {
      await mutations.pass.mutateAsync({ current: detail, faultToSeller })
      toast.success(
        isExchange
          ? "검수를 통과했어요. 교환 옵션의 재발송 송장을 등록해 주세요."
          : boxUndecided
            ? "검수를 통과했어요. 같은 박스 판정이 완료되면 환불돼요."
            : "검수를 통과했어요. 환불은 PG가 자동으로 처리해요."
      )
    } catch {
      // 토스트는 apiInstance가 띄운다
    } finally {
      setPassArmed(false)
    }
  }

  return (
    <div className="grid grid-cols-[minmax(0,1fr)_300px] items-start gap-4 px-5 pb-5 pt-4">
      <div className="flex min-w-0 flex-col gap-3">
        {openForm === "REJECT" && actions.canReject && (
          <RejectForm detail={detail} form={rejectForm} />
        )}
        {openForm === "OVERTURN" && canOverturnOf(detail) && (
          <OverturnForm detail={detail} form={overturnForm} />
        )}
        {summary.status === "REJECT_HOLD" ? (
          <HoldCard detail={detail} />
        ) : (
          !undecided && (
            <ResultCard
              detail={detail}
              badge={<ClaimBadge detail={detail} />}
              onOpenClaim={onOpenClaim}
            />
          )
        )}
        <DisputeCard detail={detail} />
        <RequestCard detail={detail} />
        {hasCollectionCard && <CollectionCard detail={detail} />}
        {undecided && openForm !== "OVERTURN" && expected !== null && (
          <RefundCard
            detail={detail}
            expected={expected}
            restored={restored}
            fault={
              faultChangeable && openForm === null
                ? {
                    checked: passFault,
                    onChange: checked => {
                      setPassFault(checked)
                      setPassArmed(false)
                    },
                  }
                : null
            }
          />
        )}
        {sameBox.length > 0 && (
          <SameBoxCard detail={detail} onOpenClaim={onOpenClaim} />
        )}
        <AttachmentCards detail={detail} />
      </div>

      <div className="sticky top-4 flex min-w-0 flex-col gap-3">
        <ClaimPanel
          detail={detail}
          openForm={openForm}
          onOpenForm={form => {
            setPassArmed(false)
            setOpenForm(form)
          }}
          pass={{
            armed: passArmed,
            setArmed: setPassArmed,
            refund: isExchange ? null : expected,
            boxUndecided,
            onConfirm: handlePass,
            isPending: mutations.pass.isPending,
          }}
          rejectForm={rejectForm}
          overturnForm={overturnForm}
        />
      </div>
    </div>
  )
}
