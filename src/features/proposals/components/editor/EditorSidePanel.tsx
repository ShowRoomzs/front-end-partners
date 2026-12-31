import Btn from "@/features/contracts/components/shared/Btn"
import { SuspensionBlockedTip } from "@/features/suspension"
import { PROPOSAL_ITEM_MAX } from "@/features/proposals/constants"
import { formatWon, rewardRangeLabel } from "@/features/proposals/utils/calc"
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

/** 카드별로 남은 필수 칸 수(P2) — 상품 카드는 하나라도 비면 1 */
function missingCount(key: ProposalSectionKey, content: ProposalContent) {
  switch (key) {
    case "info":
      return content.title.trim() ? 0 : 1
    case "items":
      return content.items.length === 0 ||
        content.items.some(
          item =>
            item.groupBuyPrice === null ||
            item.options.some(option => option.unitReward === null)
        )
        ? 1
        : 0
    case "conditions":
      return (
        (content.fixedFee === null ? 1 : 0) +
        (isPeriodChosen(content) ? 0 : 1) +
        (content.sampleType ? 0 : 1)
      )
    default:
      return 0
  }
}

/** 바로가기 오른쪽 글자 — 완료 · 자동 · 선택 · 필수 N · 오류 N */
function sectionState(
  key: ProposalSectionKey,
  content: ProposalContent,
  errorCounts: Partial<Record<ProposalSectionKey, number>> | null
): { text: string; tone: Tone } {
  const errors = errorCounts?.[key] ?? 0
  if (errors > 0) return { text: `오류 ${errors}`, tone: "err" }
  const missing = missingCount(key, content)
  if (missing > 0) return { text: `필수 ${missing}`, tone: "need" }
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
 * P2 · P4 오른쪽 고정 패널 — 상태 문장 · 바로가기 · [저장하고 보내기][미리보기][저장만 하기] · 인플루언서가 받는 것.
 * 보낸 적 있으면 맨 위가 「N명에게 보냈어요」(AK-121) — N은 서버가 센 값이다.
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
  /** 보낸 사람 수 — 공용 링크에서 수락한 사람까지 서버가 센다(AK-95) */
  sentCount: number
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
    sentCount,
    updatedAt,
    onSave,
    onPreview,
    onSend,
    onCancel,
    recipientsSlot,
  } = props
  const missing = SECTIONS.reduce(
    (sum, section) => sum + missingCount(section.key, content),
    0
  )
  const hasErrors = totalErrors > 0
  // 필수 칸이 남았거나 오류가 드러난 동안에는 [보내기] · [저장만 하기]가 꺼진다(P2 · P2a)
  const blocked = missing > 0 || hasErrors
  const needsSave = isNew || isDirty
  const rewardRange = rewardRangeLabel(content)

  return (
    <aside className="sticky top-4 flex flex-col gap-3">
      <PanelCard>
        {hasErrors ? (
          <b className="mb-3 block text-[16px] font-semibold text-sz-n-900">
            수정할 곳이 {totalErrors}개 있어요
          </b>
        ) : stats ? (
          <div className="mb-3">
            <b className="block text-[16px] font-semibold text-sz-n-900">
              {sentCount.toLocaleString("ko-KR")}명에게 보냈어요
            </b>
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
        ) : missing > 0 ? (
          <b className="mb-3 block text-[16px] font-semibold text-sz-n-900">
            필수 칸 {missing}개가 남았어요
          </b>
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

        <div className="mt-3.5">
          <SuspensionBlockedTip blocked={isSuspended} className="flex w-full">
            <Btn
              variant="primary"
              className="w-full"
              disabled={blocked || isSuspended}
              onClick={onSend}
            >
              {needsSave ? "저장하고 보내기" : "보내기"}
            </Btn>
          </SuspensionBlockedTip>
        </div>
        <div className="mt-2 grid grid-cols-2 gap-2">
          <Btn className="w-full" onClick={onPreview}>
            미리보기
          </Btn>
          <Btn
            className="w-full"
            disabled={blocked || !needsSave}
            isLoading={isSaving}
            onClick={onSave}
          >
            저장만 하기
          </Btn>
        </div>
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
            ? `수정 ${updatedAt}`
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
      </PanelCard>

      {recipientsSlot}
    </aside>
  )
}
