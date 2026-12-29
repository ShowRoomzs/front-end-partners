import { ModalShell } from "@/common/components/ModalShell/ModalShell"
import Btn from "@/features/contracts/components/shared/Btn"
import { cn } from "@/lib/utils"
import { Check } from "lucide-react"
import { useState } from "react"

/**
 * [성과 보고서 다운로드](R1 · AA-2) — 받기 전에 「원가 · 수익 쪽 넣기」를 고른다.
 * 기본 꺼짐 · 서버 `report.profitabilityAvailable`(계약 상품의 개당 원가를 **모두** 적었을 때 · 설계서 63 4-1)일 때만
 * 선택 줄이 보인다(없으면 확인 문장만). 일부만 적었을 때 넣게 할지는 기획 확인 중(61 계획 17절).
 * 「받는 사람도 원가를 보게 돼요」 경고는 두지 않는다(대표 결정 AA-2 · 2장 16 — 넣을지는 브랜드가 고른다).
 * 쪽수는 고정하지 않는다(상품 · 옵션 · 공구 기간에 따라 늘어남).
 */
export default function ReportDownloadModal(props: {
  groupBuyTitle: string
  /** 「원가 · 수익 쪽 넣기」를 고를 수 있는가 — 서버 `report.profitabilityAvailable` */
  profitabilityAvailable: boolean
  isDownloading: boolean
  onClose: () => void
  onDownload: (includeProfit: boolean) => void
}) {
  const {
    groupBuyTitle,
    profitabilityAvailable,
    isDownloading,
    onClose,
    onDownload,
  } = props
  const [includeProfit, setIncludeProfit] = useState(false)

  return (
    <ModalShell
      isOpen
      title="성과 보고서를 다운로드할까요?"
      width={440}
      onClose={onClose}
      footer={
        <>
          <Btn variant="secondary" onClick={onClose}>
            닫기
          </Btn>
          <Btn
            variant="primary"
            isLoading={isDownloading}
            onClick={() => onDownload(profitabilityAvailable && includeProfit)}
          >
            다운로드
          </Btn>
        </>
      }
    >
      <p className="m-0 text-[13px] leading-[1.6] text-sz-n-700">
        {groupBuyTitle}의 확정 수치를 PDF 문서로 다운로드해요 · 쪽수는 상품 ·
        옵션 · 공구 기간에 따라 달라져요
      </p>
      {profitabilityAvailable && (
        <button
          type="button"
          role="checkbox"
          aria-checked={includeProfit}
          onClick={() => setIncludeProfit(value => !value)}
          className="mt-4 flex w-full cursor-pointer items-start gap-2.5 rounded-[6px] border border-sz-n-200 px-3 py-2.5 text-left hover:bg-sz-n-50"
        >
          <span
            className={cn(
              "mt-0.5 flex size-[15px] shrink-0 items-center justify-center rounded-[4px] border-[1.5px]",
              includeProfit
                ? "border-sz-accent-500 bg-sz-accent-500"
                : "border-sz-n-300 bg-white"
            )}
          >
            {includeProfit && (
              <Check className="size-[9px] text-white" strokeWidth={3} />
            )}
          </span>
          <span className="flex flex-col gap-0.5">
            <b className="text-[13px] font-medium text-sz-n-900">
              원가 · 수익 쪽 넣기
            </b>
            <span className="text-[12px] text-sz-n-500">
              입력한 원가와 원가 차감 후 수익이 마지막 쪽에 들어가요 · 기본은
              꺼져 있어요
            </span>
          </span>
        </button>
      )}
    </ModalShell>
  )
}
