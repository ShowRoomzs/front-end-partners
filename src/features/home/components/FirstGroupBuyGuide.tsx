import Btn from "@/features/contracts/components/shared/Btn"
import { CONTRACT_LIST_PATH } from "@/features/contracts/constants/params"
import { useCreateContract } from "@/features/contracts/hooks/useContractMutations"
import {
  GUIDE_STEP_COUNT,
  GUIDE_STEP_LABEL,
  GUIDE_TONE_TAG,
  type GuideAction,
} from "@/features/home/constants/guide"
import {
  HOME_LINKS,
  contractDetailPath,
  groupBuyDetailPath,
} from "@/features/home/constants/links"
import { useHideGuide } from "@/features/home/hooks/useHomeQueries"
import type { ResolvedGuide } from "@/features/home/utils/guide"
import { SuspensionBlockedTip } from "@/features/suspension"
import { cn } from "@/lib/utils"
import { Fragment, type ReactNode } from "react"
import { useNavigate } from "react-router-dom"

/** 정지 중에 막히는 가이드 버튼 — 새로 벌이는 일(상품 등록 · 연결 요청 · 계약 작성)만 */
const BLOCKED_WHEN_SUSPENDED: Array<GuideAction> = [
  "PRODUCT_REGISTER",
  "CONNECTION_REQUEST",
  "CONTRACT_CREATE",
]

/** `**굵게**`를 그린다 */
function rich(text: string): ReactNode {
  return text.split("**").map((part, index) =>
    index % 2 === 1 ? (
      <b key={index} className="font-semibold text-sz-n-900">
        {part}
      </b>
    ) : (
      <Fragment key={index}>{part}</Fragment>
    )
  )
}

/** 색 면(시안 `.g6` · `.g6.wait` · `.g6.redo`) */
const TONE_CLASS = {
  todo: { box: "bg-sz-accent-50", tag: "text-sz-accent-600" },
  wait: { box: "bg-sz-n-50", tag: "text-sz-n-600" },
  redo: { box: "bg-sz-warning-bg", tag: "text-sz-warning-text" },
} as const

/**
 * 첫 공구 가이드(16 홈 rev.11 H3 ~ H3g · X) — 시안 `.gd`.
 * 위 = 색 면 안에 할 일 한 줄 + 버튼 하나(기다리는 중은 회색 면 + 흰 보조 버튼), 아래 = 5단계 표시 +
 * 「첫 공구까지 5단계 중 N단계 완료」 · [가이드 숨기기]. 단계는 서버가 판정하고 사람이 체크하지 않는다.
 * 첫 공구가 열리면 서버가 `visible=false`로 내려 가이드가 사라진다.
 */
export default function FirstGroupBuyGuide(props: {
  guide: ResolvedGuide
  suspended: boolean
}) {
  const { guide, suspended } = props
  const navigate = useNavigate()
  const hideGuide = useHideGuide()
  const { mutateAsync: createContract, isPending: isCreating } =
    useCreateContract()

  const { copy } = guide
  const tone = TONE_CLASS[copy.tone]
  const action = copy.button.action
  const blocked = suspended && BLOCKED_WHEN_SUSPENDED.includes(action)

  const run = async () => {
    switch (action) {
      case "CONTRACT_CREATE": {
        // 계약 목록의 [+ 계약 작성]과 같다 — 빈 초안을 먼저 만들고 작성 화면으로 간다
        if (isCreating) return
        const created = await createContract({})
        navigate(`${CONTRACT_LIST_PATH}/${created.contractId}`)
        return
      }
      case "CONTRACT_VIEW":
        navigate(
          guide.contractId != null
            ? contractDetailPath(guide.contractId)
            : HOME_LINKS.contracts
        )
        return
      case "GROUP_BUY_VIEW":
        navigate(
          guide.groupBuyId != null
            ? groupBuyDetailPath(guide.groupBuyId)
            : HOME_LINKS.groupBuys
        )
        return
      case "BASIC_INFO":
        navigate(HOME_LINKS.basicInfo)
        return
      case "PRODUCT_REGISTER":
        navigate(HOME_LINKS.productRegister)
        return
      case "CONNECTION_REQUEST":
        navigate(HOME_LINKS.connectionRequest)
        return
      case "SENT_REQUESTS":
        navigate(HOME_LINKS.sentRequests)
        return
    }
  }

  return (
    <section className="mb-6 overflow-hidden rounded-[8px] border border-sz-n-200 bg-white">
      <div
        className={cn(
          "mx-4 mt-4 flex items-center gap-6 rounded-[10px] px-6 py-[22px]",
          tone.box
        )}
      >
        <div className="min-w-0 flex-1">
          <div className={cn("text-[12px] font-semibold", tone.tag)}>
            {GUIDE_TONE_TAG[copy.tone]} · {guide.currentIndex + 1}단계
          </div>
          <div className="mt-1 text-[20px] leading-[1.4] font-bold text-sz-n-900">
            {guide.title}
          </div>
          <div className="mt-1 text-[13px] text-sz-n-700">
            {rich(guide.description)}
          </div>
        </div>
        <SuspensionBlockedTip blocked={blocked}>
          <Btn
            variant={copy.tone === "wait" ? "secondary" : "primary"}
            onClick={run}
            isLoading={isCreating}
            disabled={blocked}
            className={cn(
              "h-11 flex-none px-6 text-[13px] font-semibold",
              copy.tone === "wait" && "bg-white"
            )}
          >
            {copy.button.label}
          </Btn>
        </SuspensionBlockedTip>
      </div>

      <div className="grid grid-cols-5 px-5 pt-[22px] pb-3">
        {guide.steps.map((step, index) => {
          const now = index === guide.currentIndex && !step.done
          return (
            <div
              key={step.key}
              className="relative flex flex-col items-center gap-1.5 text-center"
            >
              {index > 0 && (
                <span
                  className={cn(
                    "absolute top-[11px] right-[calc(50%+14px)] left-[calc(-50%+14px)] h-0.5",
                    step.done || now ? "bg-sz-accent-500" : "bg-sz-n-200"
                  )}
                />
              )}
              <span
                className={cn(
                  "relative z-[1] flex h-6 w-6 items-center justify-center rounded-full border-[1.5px] text-[11px] font-semibold",
                  step.done
                    ? "border-sz-accent-500 bg-sz-accent-500 text-white"
                    : now
                      ? "border-sz-accent-500 bg-white text-sz-accent-500 shadow-[0_0_0_4px_var(--color-sz-accent-50)]"
                      : "border-sz-n-300 bg-white text-sz-n-500"
                )}
              >
                {step.done ? "✓" : index + 1}
              </span>
              <span
                className={cn(
                  "text-[12px]",
                  step.done
                    ? "text-sz-n-700"
                    : now
                      ? "font-semibold text-sz-n-900"
                      : "text-sz-n-500"
                )}
              >
                {GUIDE_STEP_LABEL[step.key]}
              </span>
            </div>
          )
        })}
      </div>

      <div className="flex justify-between px-5 pb-3.5 text-[11px] text-sz-n-500">
        <span>
          첫 공구까지 {GUIDE_STEP_COUNT}단계 중 {guide.completed}단계 완료
        </span>
        <button
          type="button"
          onClick={() => hideGuide.mutate()}
          disabled={hideGuide.isPending}
          className="cursor-pointer text-sz-n-500 hover:text-sz-n-700"
        >
          가이드 숨기기
        </button>
      </div>
    </section>
  )
}
