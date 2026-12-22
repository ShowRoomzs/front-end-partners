import { reviewRejectReasonLabel } from "@/features/contracts/constants/labels"
import DetailCard, { FieldRow } from "@/common/components/DetailCard/DetailCard"
import Notice from "@/common/components/Notice/Notice"
import { formatDateTimeShort } from "@/common/utils/formatDate"
import SignatureBoxes from "@/features/contracts/components/detail/SignatureBoxes"
import Stepper from "@/features/contracts/components/detail/Stepper"
import Btn from "@/features/contracts/components/shared/Btn"
import { CANCEL_CONSENT_PHRASE } from "@/features/contracts/constants/provisional"
import { FSUB_CLASS } from "@/features/contracts/components/shared/styles"
import { SUSPENSION_COPY } from "@/features/suspension"
import type { ContractDetailResponse } from "@/features/contracts/types"
import {
  buildStepper,
  CLOSED_VIEWS,
  CONCLUDED_VIEWS,
  type ContractViewState,
} from "@/features/contracts/utils/contractView"

interface SigningProgressCardProps {
  detail: ContractDetailResponse
  view: ContractViewState
  brandName: string
  isResending: boolean
  isCanceling: boolean
  onResend: () => void
  onCancelRequest: () => void
  onEditAfterReject: () => void
  onDelete: () => void
  /** 계정 이용 정지 — [수정하고 다시 요청] · [서명 안내 다시 받기]를 비활성으로 둔다(시안 15 S4a · S4b) */
  suspended?: boolean
}

const NOTE_BY_VIEW: Partial<Record<ContractViewState, string>> = {
  reviewPending: "운영팀 검토 → 양측 동시 서명 요청",
  reviewRejected: "운영팀 검토 → 양측 동시 서명 요청",
  signingNone: "운영팀 검토 → 양측 동시 서명 요청",
  signingMine: "운영팀 검토 → 양측 동시 서명 요청",
  signingTheirs: "운영팀 검토 → 양측 동시 서명 요청",
  conclusionPending: "운영팀 검토 → 양측 동시 서명 요청",
  concludedNoFee: "체결 완료",
  concludedPaid: "체결 완료",
  concludedFeeDue: "체결 완료",
  declined: "상대 거절로 종결",
  expired: "서명 기한 초과로 종결",
  canceled: "운영팀 직권 취소로 종결",
  terminated: "계약 성립 후 해지로 종결",
}

/**
 * 좌측 첫 카드 「서명 진행」 — 배너(조치·종결 안내) → 스텝퍼 → 서명 카드 2장 → 기준 시각 → 안내.
 * 검토 대기·반려에서는 서명 카드 대신 인라인 액션([요청 취소] / [수정하고 다시 요청] [삭제])이 온다.
 */
export default function SigningProgressCard(props: SigningProgressCardProps) {
  const {
    detail,
    view,
    brandName,
    isResending,
    isCanceling,
    onResend,
    onCancelRequest,
    onEditAfterReject,
    onDelete,
    suspended = false,
  } = props
  const { signature, review, permissions, counterparty } = detail
  const creatorName = counterparty.showroomName ?? "인플루언서"
  const isConcluded = CONCLUDED_VIEWS.includes(view)
  const isClosed = CLOSED_VIEWS.includes(view)
  const showSignatureBoxes =
    view === "signingNone" ||
    view === "signingMine" ||
    view === "signingTheirs" ||
    view === "conclusionPending" ||
    view === "expired" ||
    isConcluded

  return (
    <DetailCard title="서명 진행" note={NOTE_BY_VIEW[view]}>
      {view === "signingTheirs" && (
        <Notice tone="warn" className="mb-3">
          <b className="font-semibold">
            인플루언서가 서명을 완료했어요. 내 서명만 남았어요.
          </b>{" "}
          기한({formatDateTimeShort(signature.deadlineAt)})까지 서명하지 않으면
          계약이 <b className="font-semibold">만료</b>되고 공구가 생성되지
          않아요 —{" "}
          <b className="font-semibold">메일·문자로 받은 전자서명 링크</b>에서
          서명해 주세요 — 안내를 받지 못했다면 아래{" "}
          <b className="font-semibold">[서명 안내 다시 받기]</b>를 눌러주세요.
        </Notice>
      )}
      {view === "declined" && (
        <Notice tone="danger" className="mb-4">
          <b className="font-semibold">인플루언서가 계약을 거절했어요.</b> 이
          계약은 되돌릴 수 없어요. 조건을 조정해{" "}
          <b className="font-semibold">새 계약을 작성</b>해 주세요 — 연결은
          유지되며 같은 상대와 다시 계약할 수 있어요.
        </Notice>
      )}
      {view === "expired" && (
        <Notice tone="neutral" className="mb-4">
          <b className="font-semibold">
            {/* 시안 B7 — 누가 서명하지 않았는지 밝힌다 */}
            서명 기한까지{" "}
            {signature.brandSignedAt && !signature.creatorSignedAt
              ? "인플루언서가 서명하지 않아"
              : !signature.brandSignedAt && signature.creatorSignedAt
                ? "브랜드 서명이 완료되지 않아"
                : "양측 서명이 완료되지 않아"}{" "}
            만료되었어요.
          </b>{" "}
          거절된 것이 아니라 <b className="font-semibold">응답이 없었던</b>{" "}
          건이에요 — 상대가 계약서를 열어보지 않았을 수 있으니, 대화방에서
          확인한 뒤 다시 보내는 것을 권해요.
        </Notice>
      )}
      {view === "canceled" && (
        <Notice tone="neutral" className="mb-4">
          <b className="font-semibold">
            운영팀 직권으로 취소되어 종결된 계약이에요.
          </b>{" "}
          인플루언서에게도 취소 사실과 사유가 전달되었어요. 조건을 고쳐 다시
          진행하려면 <b className="font-semibold">새 계약을 작성</b>해 주세요.
          취소는 <b className="font-semibold">{CANCEL_CONSENT_PHRASE}</b>{" "}
          처리돼요.
        </Notice>
      )}
      {view === "terminated" && (
        <Notice tone="neutral" className="mb-4">
          <b className="font-semibold">
            해지 요청이 운영팀 확인을 거쳐 처리되어 종결된 계약이에요.
          </b>{" "}
          공구는 오픈되지 않았고 인플루언서에게도 해지 사실과 사유가
          전달되었어요. 조건을 고쳐 다시 진행하려면{" "}
          <b className="font-semibold">새 계약을 작성</b>해 주세요.
        </Notice>
      )}

      <Stepper steps={buildStepper(view, detail, brandName)} />

      {view === "reviewPending" && (
        <>
          <Notice tone="info" className="mt-4">
            <b className="font-semibold">
              운영팀이 계약 내용을 확인하고 있어요.
            </b>{" "}
            통과하면{" "}
            <b className="font-semibold">전자서명 요청이 양측에 각각 발송</b>
            돼요 — 그때까지 브랜드가 할 일은 없어요.
          </Notice>
          <Notice tone="neutral" className="mt-3">
            내용을 고쳐야 하면 <b className="font-semibold">[요청 취소]</b>로
            작성중으로 돌아가 주세요 — 플랫폼을 거친 결제가 없어{" "}
            <b className="font-semibold">정산·환불 처리 없이</b> 되돌릴 수
            있어요.
          </Notice>
          {permissions.canCancelRequest && (
            <div className="mt-3">
              <Btn
                variant="secondary"
                className="w-full"
                isLoading={isCanceling}
                onClick={onCancelRequest}
              >
                요청 취소
              </Btn>
            </div>
          )}
        </>
      )}

      {view === "reviewRejected" && (
        <>
          <Notice tone="warn" className="mt-4">
            <b className="font-semibold">운영팀이 검토를 반려했어요.</b> 아래
            사유를 반영해 수정한 뒤{" "}
            <b className="font-semibold">다시 검토를 요청</b>해 주세요.
          </Notice>
          <div className="mt-3">
            <FieldRow label="반려 사유">
              {reviewRejectReasonLabel(review.rejectReason?.code)}
              {review.rejectReason?.detail && (
                <div className={FSUB_CLASS}>{review.rejectReason.detail}</div>
              )}
            </FieldRow>
            <FieldRow label="반려 처리">
              <span className="tabular-nums">
                {formatDateTimeShort(review.rejectedAt)} · 운영팀
              </span>
            </FieldRow>
          </div>
          <div className="mt-3 flex flex-col gap-2">
            {permissions.canEdit && (
              <Btn
                variant="primary"
                className="w-full"
                disabled={suspended}
                title={suspended ? SUSPENSION_COPY.blockedTooltip : undefined}
                onClick={onEditAfterReject}
              >
                수정하고 다시 요청
              </Btn>
            )}
            {/* 시안 B3d — 반려 건도 지울 수 있다(서버 permissions.canDelete) */}
            {permissions.canDelete && (
              <Btn variant="delete" className="w-full" onClick={onDelete}>
                삭제
              </Btn>
            )}
          </div>
        </>
      )}

      {showSignatureBoxes && (
        <SignatureBoxes
          brandName={brandName}
          creatorName={creatorName}
          brandSignedAt={signature.brandSignedAt}
          creatorSignedAt={signature.creatorSignedAt}
          // 어드민이 서명을 아직 한 번도 옮겨 적지 않았으면 asOf가 비어 온다 — 발송 시각이 기준이다
          asOf={
            isConcluded || isClosed
              ? null
              : (signature.asOf ?? signature.requestedAt)
          }
          counterpartyViewed={signature.counterpartyViewed}
          isExpired={view === "expired"}
          showResend={permissions.canRequestResend}
          resendBlocked={suspended}
          isResending={isResending}
          onResend={onResend}
        />
      )}

      {(view === "signingNone" ||
        view === "signingMine" ||
        view === "signingTheirs") && (
        <Notice tone="info" className="mt-3">
          <b className="font-semibold">양측이 모두 서명하면 계약이 성립</b>
          해요. 운영팀이 서명 완료를 확인해{" "}
          <b className="font-semibold">공구를 생성</b>하고, 그때 서명
          PDF·감사추적인증서를 업로드해요.
        </Notice>
      )}

      {view === "conclusionPending" && (
        <Notice tone="info" className="mt-3">
          <b className="font-semibold">
            양측 서명이 확인되어 운영팀 공구 생성 처리를 기다려요.
          </b>{" "}
          서명 완료는{" "}
          <b className="font-semibold">운영팀이 모두싸인에서 확인</b>한
          것이고(자동 통지가 아니에요), 공구 생성 처리 시{" "}
          <b className="font-semibold">
            운영팀이 서명 PDF·감사추적인증서를 내려받아 업로드
          </b>
          해요. 그때 체결완료로 바뀌고{" "}
          <b className="font-semibold">공구가 생성</b>돼요 —{" "}
          <b className="font-semibold">아직 공구는 만들어지지 않았어요.</b>
        </Notice>
      )}
    </DetailCard>
  )
}
