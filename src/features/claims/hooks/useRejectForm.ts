import toast from "@/common/lib/toast"
import { useClaimMutations } from "@/features/claims/hooks/useClaimQueries"
import { useEvidenceUpload } from "@/features/claims/hooks/useEvidenceUpload"
import type {
  ClaimDetailResponse,
  ClaimRejectReason,
} from "@/features/claims/types"
import { useState } from "react"

/** 검수 반려 폼 상태 — 입력은 왼쪽 맨 위 카드, [반려 제출] · [취소]는 오른쪽 패널이 쓴다. 제출 = 즉시 확정 */
export function useRejectForm(detail: ClaimDetailResponse, onDone: () => void) {
  const claimedQuantity = detail.summary.quantity
  const mutations = useClaimMutations()
  const upload = useEvidenceUpload()
  const [reasonCode, setReasonCode] = useState<ClaimRejectReason | "">("")
  const [memo, setMemo] = useState("")
  const [partial, setPartial] = useState(false)
  const [rejectedQuantity, setRejectedQuantity] = useState("")
  const [faultToSeller, setFaultToSeller] = useState(false)
  const [consumerMessage, setConsumerMessage] = useState("")

  const partialQuantity = Number(rejectedQuantity)
  // 일부 반려는 1 이상 · 신청 수량 미만 — 신청 수량과 같으면 전체 반려와 같다
  const quantityValid =
    !partial ||
    (Number.isInteger(partialQuantity) &&
      partialQuantity >= 1 &&
      partialQuantity < claimedQuantity)
  const canSubmit =
    !!reasonCode &&
    memo.trim() !== "" &&
    consumerMessage.trim() !== "" &&
    quantityValid &&
    upload.uploadedUrls.length > 0 &&
    !upload.uploading &&
    !mutations.reject.isPending

  const submit = async () => {
    if (!reasonCode) return
    try {
      await mutations.reject.mutateAsync({
        claimId: detail.summary.claimId,
        body: {
          reasonCode,
          detail: memo.trim(),
          // 법적 근거는 보내지 않는다 — 서버가 사유로 정한다(constants REJECT_LEGAL_BASIS_BY_REASON)
          rejectedQuantity: partial ? partialQuantity : undefined,
          faultChangedToSeller: faultToSeller,
          consumerMessage: consumerMessage.trim(),
          evidenceImageUrls: upload.uploadedUrls,
        },
      })
      toast.success("검수를 반려했어요. 소비자에게 사유와 증빙이 전달돼요.")
      onDone()
    } catch {
      // 토스트는 apiInstance가 띄운다
    }
  }

  return {
    reasonCode,
    setReasonCode,
    memo,
    setMemo,
    partial,
    setPartial,
    rejectedQuantity,
    setRejectedQuantity,
    quantityValid,
    /** 금액 줄에 쓰는 반려 수량 — 일부 반려 수량을 아직 안 적었으면 null */
    effectiveQuantity: !partial
      ? claimedQuantity
      : quantityValid
        ? partialQuantity
        : null,
    faultToSeller,
    setFaultToSeller,
    consumerMessage,
    setConsumerMessage,
    upload,
    canSubmit,
    isPending: mutations.reject.isPending,
    submit,
  }
}
