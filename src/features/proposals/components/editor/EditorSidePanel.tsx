import Btn from "@/features/contracts/components/shared/Btn"
import { SuspensionBlockedTip } from "@/features/suspension"
import { PROPOSAL_ITEM_MAX } from "@/features/proposals/constants"
import { scrollToSection } from "@/features/proposals/utils/editor"
import {
  missingCount,
  lastMissingText,
  missingTotal,
  type ProposalSectionKey,
} from "@/features/proposals/utils/validate"
import type { ProposalContent } from "@/features/proposals/types"
import { cn } from "@/lib/utils"
import type { ReactNode } from "react"

const SECTIONS: Array<{ key: ProposalSectionKey; label: string }> = [
  { key: "info", label: "제안서 정보" },
  { key: "brand", label: "1 브랜드 소개" },
  { key: "items", label: "2 상품 · 공구가" },
  { key: "conditions", label: "3 진행 조건" },
  { key: "shipping", label: "4 배송" },
  { key: "memo", label: "5 비고" },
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
  const missing = missingCount(key, content)
  if (missing > 0) return { text: `필수 ${missing}`, tone: "need" }
  switch (key) {
    case "brand":
    case "shipping":
      return { text: "자동", tone: "plain" }
    case "memo":
      return { text: "선택", tone: "plain" }
    case "items":
      return {
        text: `${content.items.length} / ${PROPOSAL_ITEM_MAX}`,
        tone: "ok",
      }
    default:
      return { text: "완료", tone: "ok" }
  }
}

export function PanelCard(props: { children: ReactNode; className?: string }) {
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

/** 숫자 칸(시안 `.pp-stats`) — 수락 · 거절 / 열람 · 가입 신청 · 거절. */
export function StatBoxes(props: {
  stats: Array<{ label: string; value: number }>
  className?: string
}) {
  return (
    <div
      className={cn("grid gap-1.5", props.className)}
      style={{
        gridTemplateColumns: `repeat(${props.stats.length}, minmax(0, 1fr))`,
      }}
    >
      {props.stats.map(stat => (
        <div
          key={stat.label}
          className="rounded-[6px] bg-sz-n-50 py-2 text-center"
        >
          <b className="block text-[16px] font-semibold tabular-nums text-sz-n-900">
            {stat.value.toLocaleString("ko-KR")}
          </b>
          <span className="text-[11px] text-sz-n-500">{stat.label}</span>
        </div>
      ))}
    </div>
  )
}

/**
 * P2 · P4 오른쪽 고정 패널. 새 제안서는 상태 문장 + 바로가기 여섯 줄, 저장한 제안서는 바로가기 대신
 * 수락 · 거절 수(보낸 적 있을 때)이고 칸을 비우거나 틀리게 적은 줄만 「채울 칸」에 나온다(AK-85).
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
  /** 보낸 사람 수 — 연락처를 남긴 사람까지 서버가 센다(AK-95) */
  sentCount: number
  /** 공용 링크를 한 번이라도 복사했다 */
  hasPublicLink: boolean
  updatedAt: string | null
  onSave: () => void
  onPreview: () => void
  onSend: () => void
  onCancel: () => void
  children?: ReactNode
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
    hasPublicLink,
    updatedAt,
    onSave,
    onPreview,
    onSend,
    onCancel,
    children,
  } = props
  const missing = missingTotal(content)
  const hasErrors = totalErrors > 0
  // 필수 칸이 남았거나 오류가 드러난 동안에는 [보내기] · [저장만 하기]가 꺼진다(P2 · P2a)
  const blocked = missing > 0 || hasErrors
  const needsSave = isNew || isDirty
  const rows = SECTIONS.map(section => ({
    ...section,
    state: sectionState(section.key, content, errorCounts),
  })).filter(
    row => isNew || row.state.tone === "err" || row.state.tone === "need"
  )
  const headline = hasErrors
    ? `수정할 곳이 ${totalErrors}개 있어요`
    : isNew
      ? missing > 0
        ? (missing === 1 && lastMissingText(content)) ||
          `필수 칸 ${missing}개가 남았어요`
        : "이제 보낼 수 있어요"
      : sentCount > 0
        ? `${sentCount.toLocaleString("ko-KR")}명에게 보냈어요`
        : hasPublicLink
          ? "공용 링크만 보낸 제안서예요"
          : "아직 보낸 적 없는 제안서예요"

  return (
    <aside className="sticky top-4 flex flex-col gap-3">
      <PanelCard>
        <b className="mt-1 block text-[16px] leading-[26px] font-semibold text-sz-n-900">
          {headline}
        </b>
        {stats && (
          <StatBoxes
            className="mt-3"
            stats={[
              { label: "수락", value: stats.accepted },
              { label: "거절", value: stats.rejected },
            ]}
          />
        )}

        {rows.length > 0 && (
          <>
            <div className="pt-3.5 pb-1 text-[11px] font-semibold text-sz-n-500">
              {isNew ? "바로가기" : "채울 칸"}
            </div>
            <ul className="m-0 list-none border-t border-sz-n-100 p-0">
              {rows.map(({ key, label, state }) => (
                <li key={key}>
                  <button
                    type="button"
                    onClick={() => scrollToSection(key)}
                    className="flex w-full items-center justify-between border-b border-sz-n-100 py-2 text-left text-[12px] leading-[19px] text-[#2a2c31] hover:text-sz-accent-600"
                  >
                    {label}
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
              ))}
            </ul>
          </>
        )}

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
          <button
            type="button"
            className="mx-auto mt-2 block py-1 text-[12px] text-sz-n-500 hover:text-sz-danger-text hover:underline"
            onClick={onCancel}
          >
            작성 취소
          </button>
        )}
        {updatedAt && (
          <div className="mt-2.5 text-[11px] text-sz-n-500">
            수정 {updatedAt}
          </div>
        )}
      </PanelCard>

      {children}
    </aside>
  )
}
