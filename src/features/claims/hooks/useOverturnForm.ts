import toast from "@/common/lib/toast"
import { useClaimMutations } from "@/features/claims/hooks/useClaimQueries"
import { useEvidenceUpload } from "@/features/claims/hooks/useEvidenceUpload"
import type { ClaimDetailResponse } from "@/features/claims/types"
import { overturnReturnCharge } from "@/features/claims/utils/charges"
import { useGetOrderDetail } from "@/features/orders/hooks/useOrderQueries"
import { useState } from "react"

/**
 * 사유 번복 폼 상태 — 입력은 왼쪽 맨 위 카드, [사유 번복 제출] · [취소]는 오른쪽 패널이라 둘이 이 값을 나눠 쓴다.
 * 설명 · 증빙은 소비자에게 그대로 전달돼 필수다 — 미입력은 에러 없이 버튼만 비활성(전역 규칙).
 */
export function useOverturnForm(
  detail: ClaimDetailResponse,
  options: { isOpen: boolean; onDone: () => void }
) {
  const isExchange = detail.summary.type === "EXCHANGE"
  const mutations = useClaimMutations()
  const upload = useEvidenceUpload()
  const [explanation, setExplanation] = useState("")
  // 무료배송 주문인지(최초 배송비를 뺄지)는 주문 상세에만 있다 — 반품 폼을 펼쳤을 때만 읽는다
  const { data: order } = useGetOrderDetail(
    options.isOpen && !isExchange ? detail.deliveryGroupId : null
  )
  const charge = isExchange
    ? null
    : overturnReturnCharge(detail, order?.amounts.deliveryFee)

  const canSubmit =
    explanation.trim() !== "" &&
    upload.uploadedUrls.length > 0 &&
    !upload.uploading &&
    !mutations.overturn.isPending

  const submit = async () => {
    try {
      await mutations.overturn.mutateAsync({
        current: detail,
        body: {
          explanation: explanation.trim(),
          evidenceImageUrls: upload.uploadedUrls,
        },
      })
      toast.success(
        isExchange
          ? "사유 번복을 제출했어요. 소비자에게 교환 배송비 결제가 요청돼요."
          : "사유 번복을 제출했어요. 소비자 귀책으로 바뀌어 환불돼요."
      )
      options.onDone()
    } catch {
      // 토스트는 apiInstance가 띄운다
    }
  }

  return {
    explanation,
    setExplanation,
    upload,
    charge,
    canSubmit,
    isPending: mutations.overturn.isPending,
    submit,
  }
}
