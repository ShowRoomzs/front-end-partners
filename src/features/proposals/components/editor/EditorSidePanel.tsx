import Btn from "@/features/contracts/components/shared/Btn"
import { SuspensionBlockedTip } from "@/features/suspension"
import { PROPOSAL_ITEM_MAX } from "@/features/proposals/constants"
import {
  expectedRewards,
  formatNumber,
  formatWon,
  rewardRangeLabel,
} from "@/features/proposals/utils/calc"
import { scrollToSection } from "@/features/proposals/utils/editor"
import { isPeriodChosen } from "@/features/proposals/utils/period"
import type { ProposalSectionKey } from "@/features/proposals/utils/validate"
import type { ProposalContent } from "@/features/proposals/types"
import { cn } from "@/lib/utils"
import type { ReactNode } from "react"

const SECTIONS: Array<{ key: ProposalSectionKey; label: string }> = [
  { key: "info", label: "제안서 정보" },
  { key: "brand", label: "1 브랜드 소개" },
  { key: "intro", label: "2 상품 소개" },
  { key: "items", label: "3 상품 · 공구가" },
  { key: "conditions", label: "4 진행 조건" },
  { key: "schedule", label: "5 진행 일정(예정)" },
  { key: "content", label: "6 콘텐츠 가이드" },
  { key: "shipping", label: "7 배송" },
  { key: "memo", label: "8 메모" },
]

type Tone = "ok" | "need" | "err" | "plain"

/** 바로가기 오른쪽 글자 — 완료 · 자동 · 선택 · 필수 N · 오류 N */
function sectionState(
  key: ProposalSectionKey,
  content: ProposalContent,
  errorCounts: Partial<Record<ProposalSectionKey, number>> | null
): { text: string; tone: Tone } {
  const errors = errorCounts?.[key] ?? 0
  if (errors > 0) return { text: `오류 ${errors}`, tone: "err" }
  switch (key) {
    case "brand":
    case "schedule":
    case "shipping":
      return { text: "자동", tone: "plain" }
    case "intro":
    case "memo":
      return { text: "선택", tone: "plain" }
    case "items":
      return {
        text: `${content.items.length} / ${PROPOSAL_ITEM_MAX}`,
        tone: "plain",
      }
    case "conditions": {
      const missing =
        (isPeriodChosen(content) ? 0 : 1) + (content.sampleType ? 0 : 1)
      return missing > 0
        ? { text: `필수 ${missing}`, tone: "need" }
        : { text: "완료", tone: "ok" }
    }
    default:
      return { text: "완료", tone: "ok" }
  }
}

function PanelCard(props: { children: ReactNode; className?: string }) {
  return (
    <div
      className={cn(
        "rounded-[8px] border border-sz-n-200 bg-white px-[18px] py-4",
        props.className
      )}
    >
      {props.children}
    </div>
  )
}

/**
 * P2 · P4 오른쪽 고정 패널 — 상태 문장 · 바로가기 · [저장][미리보기][보내기] · 인플루언서가 받는 것(예상 리워드).
 */
export default function EditorSidePanel(props: {
  content: ProposalContent
  isNew: boolean
  isDirty: boolean
  isSaving: boolean
  isSuspended: boolean
  /** 저장을 눌러 드러난 카드별 오류 수 — 없으면 null */
  errorCounts: Partial<Record<ProposalSectionKey, number>> | null
  totalErrors: number
  stats: { accepted: number; rejected: number } | null
  updatedAt: string | null
  onSave: () => void
  onPreview: () => void
  onSend: () => void
  onCancel: () => void
  recipientsSlot?: ReactNode
}) {
  const {
    content,
    isNew,
    isDirty,
    isSaving,
    isSuspended,
    errorCounts,
    totalErrors,
    stats,
    updatedAt,
    onSave,
    onPreview,
    onSend,
    onCancel,
    recipientsSlot,
  } = props
  const periodChosen = isPeriodChosen(content)
  const hasErrors = totalErrors > 0
  // 공구 기간을 고르기 전 · 오류가 드러난 동안에는 [저장] [보내기]가 꺼진다(P2 · P2a)
  const blocked = !periodChosen || hasErrors
  const needsSave = isNew || isDirty
  const rewardRange = rewardRangeLabel(content)
  const expected = expectedRewards(content)

  return (
    <aside className="sticky top-4 flex flex-col gap-3">
      <PanelCard>
        {hasErrors ? (
          <div className="mb-3">
            <b className="block text-[16px] font-semibold text-sz-danger-text">
              수정할 곳이 {totalErrors}개 있어요
            </b>
            <span className="text-[12px] text-sz-n-600">
              빨간 칸을 수정하면 저장하고 보낼 수 있어요
            </span>
          </div>
        ) : stats ? (
          <div className="mb-3">
            <b className="block text-[16px] font-semibold text-sz-n-900">
              보낸 적 있는 제안서예요
            </b>
            <span className="text-[12px] text-sz-n-600">
              수정하면 다음에 보내는 사람부터 바뀐 내용이 보여요. 이미 받은
              사람에게는 보낸 때 내용 그대로 보여요
            </span>
            <div className="mt-3 grid grid-cols-2 gap-1.5">
              {[
                { label: "수락", value: stats.accepted },
                { label: "거절", value: stats.rejected },
              ].map(stat => (
                <div
                  key={stat.label}
                  className="rounded-[6px] bg-sz-n-50 py-2 text-center"
                >
                  <b
                    className={cn(
                      "block text-[16px] font-semibold tabular-nums",
                      stat.value === 0 ? "text-sz-n-400" : "text-sz-n-900"
                    )}
                  >
                    {stat.value}
                  </b>
                  <span className="text-[11px] text-sz-n-500">
                    {stat.label}
                  </span>
                </div>
              ))}
            </div>
          </div>
        ) : !periodChosen ? (
          <div className="mb-3">
            <b className="block text-[16px] font-semibold text-sz-n-900">
              공구 기간을 골라 주세요
            </b>
            <span className="text-[12px] text-sz-n-600">
              {isNew
                ? "진열 상위 3개 상품으로 초안을 채웠어요. 공구 기간만 고르면 저장할 수 있어요"
                : "공구 기간을 고르면 저장할 수 있어요"}
            </span>
          </div>
        ) : null}

        <div className="pb-1 text-[11px] font-semibold text-sz-n-500">
          바로가기
        </div>
        <ul className="m-0 list-none border-t border-sz-n-100 p-0">
          {SECTIONS.map(section => {
            const state = sectionState(section.key, content, errorCounts)
            return (
              <li key={section.key}>
                <button
                  type="button"
                  onClick={() => scrollToSection(section.key)}
                  className="flex w-full items-center justify-between border-b border-sz-n-100 py-2 text-left text-[12px] text-sz-n-700 hover:text-sz-accent-600"
                >
                  {section.label}
                  <span
                    className={cn(
                      "text-[11px] tabular-nums",
                      state.tone === "err" &&
                        "font-semibold text-sz-danger-text",
                      state.tone === "need" &&
                        "font-semibold text-sz-accent-600",
                      state.tone === "ok" && "text-sz-success-text",
                      state.tone === "plain" && "text-sz-n-500"
                    )}
                  >
                    {state.text}
                  </span>
                </button>
              </li>
            )
          })}
        </ul>

        <div className="mt-3.5 grid grid-cols-2 gap-2">
          <Btn
            className="w-full"
            disabled={blocked}
            isLoading={isSaving}
            onClick={onSave}
          >
            저장
          </Btn>
          <Btn className="w-full" onClick={onPreview}>
            미리보기
          </Btn>
        </div>
        <SuspensionBlockedTip
          blocked={isSuspended}
          className="mt-2 flex w-full"
        >
          <Btn
            variant="primary"
            className="w-full"
            disabled={blocked || isSuspended}
            onClick={onSend}
          >
            {needsSave ? "저장하고 보내기" : "보내기"}
          </Btn>
        </SuspensionBlockedTip>
        {!isNew && isDirty && (
          <div className="mt-2 text-[11px] text-sz-n-600">
            저장하지 않은 내용이 있어요
          </div>
        )}
        {isNew && (
          <Btn variant="ghost" className="mt-2 w-full" onClick={onCancel}>
            작성 취소
          </Btn>
        )}
        <div className="mt-2.5 text-[11px] leading-[1.6] text-sz-n-500">
          {updatedAt
            ? `수정 ${updatedAt} · 이미 보낸 제안서는 브랜드 소개까지 보낸 때 그대로 남아요`
            : "카드 번호는 문서의 섹션 번호와 같아요 · 비워 둔 선택 칸은 문서에서 줄째로 빠져요"}
        </div>
      </PanelCard>

      <PanelCard>
        <div className="pb-2 text-[11px] font-semibold text-sz-n-500">
          인플루언서가 받는 것
        </div>
        <ul className="m-0 list-none p-0">
          <li className="flex justify-between gap-2.5 border-b border-sz-n-100 py-[7px] text-[12px]">
            1개당 리워드
            <span className="font-medium tabular-nums text-sz-n-900">
              {rewardRange ?? "—"}
            </span>
          </li>
          {content.fixedFee ? (
            <li className="flex justify-between gap-2.5 border-b border-sz-n-100 py-[7px] text-[12px]">
              원고료(고정 지급)
              <span className="font-medium tabular-nums text-sz-n-900">
                {formatWon(content.fixedFee)}
              </span>
            </li>
          ) : null}
        </ul>
        {expected.length > 0 && (
          <>
            <div className="mt-2.5 text-[11px] font-semibold text-sz-n-600">
              예상 리워드 · 상품마다 100개 팔면
            </div>
            <ul className="m-0 mt-1 list-none p-0">
              {expected.map(entry => (
                <li
                  key={entry.productName}
                  className="flex justify-between gap-2.5 py-1 text-[12px] text-sz-n-700"
                >
                  <span className="truncate">{entry.productName}</span>
                  <span className="shrink-0 font-medium tabular-nums text-sz-n-900">
                    {formatNumber(entry.amount)}원
                  </span>
                </li>
              ))}
            </ul>
          </>
        )}
        <div className="mt-2.5 text-[11px] leading-[1.6] text-sz-n-500">
          공구가 × 리워드율로 자동 계산돼요 · 예상 리워드는 예시라 보장 금액이
          아니에요
        </div>
      </PanelCard>

      {recipientsSlot}
    </aside>
  )
}
