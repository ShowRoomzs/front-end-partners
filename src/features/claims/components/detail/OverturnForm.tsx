import Notice from "@/common/components/Notice/Notice"
import Btn from "@/features/contracts/components/shared/Btn"
import { TEXTAREA_CLASS } from "@/features/contracts/components/shared/styles"
import { EvidenceField } from "@/features/claims/components/detail/EvidenceField"
import {
  AmountRow,
  CollectFreightNotice,
  MWARN_CLASS,
} from "@/features/claims/components/detail/FreightParts"
import {
  useClaimMutations,
  useGetClaimFreightPreview,
} from "@/features/claims/hooks/useClaimQueries"
import { useEvidenceUpload } from "@/features/claims/hooks/useEvidenceUpload"
import type { ClaimDetailResponse } from "@/features/claims/types"
import { formatWon } from "@/features/claims/utils/format"
import { cn } from "@/lib/utils"
import type { ReactNode } from "react"
import { useState } from "react"
import toast from "@/common/lib/toast"

function Label(props: { children: ReactNode; first?: boolean }) {
  return (
    <label
      className={cn(
        "mb-1 block text-[12px] font-medium text-sz-n-600",
        props.first ? "mt-0" : "mt-4"
      )}
    >
      {props.children}
      <span className="ml-0.5 text-sz-danger-text">*</span>
    </label>
  )
}

/**
 * 사유 번복(교환 B2b · 반품 B1o · 같은 박스 B2c) — 불량 · 오배송(착불) 신청을 단순 변심으로 재분류한다.
 * 교환은 진행하고 소비자가 재발송 배송비 + 착불 운임을 결제한다. 반품은 받고 환불액에서 착불 운임 ·
 * 최초 배송비를 뺀다(소비자 추가 결제 없음 · 요청서 Q-2).
 * 귀책 · 운임은 박스 단위라 같은 박스의 다른 신청도 소비자 귀책으로 바뀐다(요청서 O-3 · overturnToConsumer(collectionId)).
 * 설명 · 증빙은 소비자에게 그대로 전달돼 필수다 — 미입력은 에러 없이 버튼만 비활성(전역 규칙).
 */
export default function OverturnForm(props: {
  detail: ClaimDetailResponse
  onCancel: () => void
}) {
  const { detail, onCancel } = props
  const isExchange = detail.summary.type === "EXCHANGE"
  const sameBox = detail.sameBoxClaims ?? []
  const mutations = useClaimMutations()
  const upload = useEvidenceUpload()
  const [explanation, setExplanation] = useState("")
  const { data: preview } = useGetClaimFreightPreview(detail, true)
  const itemAmount = detail.refund?.itemAmount ?? null

  const canSubmit =
    explanation.trim() !== "" &&
    upload.uploadedUrls.length > 0 &&
    !upload.uploading &&
    !mutations.overturn.isPending

  const handleSubmit = async () => {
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
          ? "사유 번복을 제출했어요. 소비자에게 재발송비 결제가 요청돼요."
          : "사유 번복을 제출했어요. 소비자 귀책으로 바뀌어 환불돼요."
      )
      onCancel()
    } catch {
      // 토스트는 apiInstance가 띄운다
    }
  }

  return (
    <div>
      <div className="mb-3 flex items-center justify-between text-[13px] font-semibold text-sz-n-900">
        <span>
          사유 번복 · 단순 변심으로 재분류{" "}
          <span className="text-[11px] font-normal text-sz-n-500">
            {isExchange ? "교환은 진행돼요" : "반품은 받아요"}
          </span>
        </span>
        <button
          type="button"
          onClick={onCancel}
          className="cursor-pointer text-[11px] font-normal text-sz-n-500 hover:text-sz-n-700"
        >
          접기
        </button>
      </div>

      <Label first>판정 근거</Label>
      <textarea
        value={explanation}
        onChange={event => setExplanation(event.target.value)}
        className={cn(TEXTAREA_CLASS, "min-h-16")}
        placeholder="불량이 아니라고 판단한 근거를 적어 주세요 · 소비자에게 그대로 전달돼요"
      />

      <Label>증빙 사진</Label>
      <EvidenceField title="정상 작동 · 상태가 보이는 사진" upload={upload} />

      {sameBox.length > 0 && (
        <Notice tone="warn" className="mt-3">
          같은 박스의{" "}
          <b>
            {sameBox
              .map(item => `${item.productName}(${item.claimNumber})`)
              .join(", ")}
          </b>
          도 소비자 귀책이 돼요 · 착불 운임은 박스당 한 번이에요
        </Notice>
      )}

      {preview ? (
        <div className="mt-2">
          {isExchange ? (
            <>
              <AmountRow
                label="착불 운임(회수)"
                sub={`브랜드가 낸 금액${sameBox.length > 0 ? " · 박스당 한 번" : ""} · 소비자 청구`}
              >
                {formatWon(preview.collectFreight)}
              </AmountRow>
              <AmountRow
                label="소비자 결제 합계"
                sub={`재발송 배송비 ${preview.reshipFee.toLocaleString()} + 착불 운임 ${preview.collectFreight.toLocaleString()}`}
              >
                <b className="font-semibold">
                  {formatWon(preview.reshipFee + preview.collectFreight)}
                </b>
              </AmountRow>
            </>
          ) : (
            itemAmount !== null && (
              <>
                <AmountRow label="상품 금액">{formatWon(itemAmount)}</AmountRow>
                <AmountRow
                  label="착불 운임(회수)"
                  sub="브랜드가 낸 금액 · 소비자 부담으로"
                >
                  −{formatWon(preview.collectFreight)}
                </AmountRow>
                <AmountRow
                  label="환불 예정"
                  sub={`번복 전 ${formatWon(detail.refund?.requestExpectedAmount ?? itemAmount)} · 무료배송 주문이면 최초 배송비도 빠져요`}
                >
                  <b className="font-semibold">
                    {formatWon(
                      Math.max(0, itemAmount - preview.collectFreight)
                    )}
                  </b>
                </AmountRow>
              </>
            )
          )}
        </div>
      ) : (
        <CollectFreightNotice />
      )}

      <div className={cn(MWARN_CLASS, "mt-3")}>
        {isExchange
          ? "제출하면 소비자 귀책으로 바뀌고 재발송비 결제가 요청돼요 · 결제가 확인되면 재발송 탭으로 넘어가요"
          : "제출하면 소비자 귀책으로 바뀌고 환불돼요 · 소비자 추가 결제는 없어요"}
      </div>
      <Btn
        variant="primary"
        className="mt-3 w-full"
        disabled={!canSubmit}
        isLoading={mutations.overturn.isPending}
        onClick={handleSubmit}
      >
        사유 번복 제출
      </Btn>
    </div>
  )
}
