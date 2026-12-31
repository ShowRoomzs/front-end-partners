import {
  PanelActions,
  PanelCard,
  PanelFine,
  PanelGroupTitle,
  PanelQuietAction,
  PanelStatus,
  PanelSteps,
} from "@/common/components/DetailLayout/DetailLayout"
import { withObjectParticle } from "@/common/utils/korean"
import Btn from "@/features/contracts/components/shared/Btn"
import { DRAFT_SUSPENDED_STATUS } from "@/features/contracts/constants/suspension"
import {
  countMissing,
  errorsBySection,
  type ContractFormSection,
  type MissingRequired,
  type RuleErrors,
} from "@/features/contracts/utils/contractForm"
import { formatMonthDayTime } from "@/features/contracts/utils/datetime"
import { SUSPENSION_COPY } from "@/features/suspension"
import { cn } from "@/lib/utils"

interface ContractFormPanelProps {
  missing: MissingRequired
  errors: RuleErrors
  /** 막지 않는 경고 — 검토 요청 모달(C3)이 다시 묻는다 */
  warnings: Array<string>
  savedAt: string | null
  /** 저장본을 불러온 뒤 아직 손대지 않았다(B2a) */
  isRestored: boolean
  /** [제안서에서 가져오기]로 채웠다(B1p) */
  isImported: boolean
  canDelete: boolean
  canRequestReview: boolean
  isSaving: boolean
  /** 바뀐 값이 있을 때만 [임시저장]을 켠다(결정 7-62) */
  canSave: boolean
  isRequesting: boolean
  /** 계정 이용 정지(시안 15 S4a) — [임시저장] · [검토 요청]은 끄고 삭제만 남긴다 */
  suspended: boolean
  /** 검토 반려 건을 고치는 중(B3d → 작성) */
  isRejected: boolean
  onDelete: () => void
  onSave: () => void
  onRequestReview: () => void
}

/** 바로가기 6줄 — 누르면 그 카드로 스크롤한다. 비고는 판정이 없다 */
const JUMPS: Array<{
  label: string
  cardId: string
  section?: ContractFormSection
  note?: string
}> = [
  {
    label: "계약 상대 · 공구",
    cardId: "contract-card-identity",
    section: "identity",
  },
  { label: "공구 기간", cardId: "contract-card-period", section: "period" },
  { label: "계약 상품", cardId: "contract-card-items", section: "items" },
  {
    label: "원고료(고정 지급)",
    cardId: "contract-card-fixed-fee",
    section: "fixedFee",
  },
  { label: "콘텐츠 의무", cardId: "contract-card-content", section: "content" },
  { label: "비고", cardId: "contract-card-note", note: "선택" },
]

const SECTION_LABEL = Object.fromEntries(
  JUMPS.flatMap(jump => (jump.section ? [[jump.section, jump.label]] : []))
) as Record<ContractFormSection, string>

/** 필수가 하나만 남았고 이름이 더 알기 쉬운 것은 이름으로(시안 B2 「확인 체크」 · B1p 「최소 물량」) */
const NAMED_MISSING = new Set(["확인 체크", "최소 물량"])

function scrollToCard(cardId: string) {
  const element = document.getElementById(cardId)
  const card = element?.closest("section") ?? element
  card?.scrollIntoView({ behavior: "smooth", block: "start" })
}

/**
 * 계약 작성의 오른쪽 고정 패널(시안 08 B1 · B2 · B3 · B2a · B1p · 15 S4a) — 남은 필수 · 단계 · 바로가기 ·
 * [검토 요청] [임시저장]. 필수 미입력은 오류로 다그치지 않고 남은 수만 알린다(절대 규칙).
 */
export default function ContractFormPanel(props: ContractFormPanelProps) {
  const {
    missing,
    errors,
    warnings,
    savedAt,
    isImported,
    canDelete,
    canRequestReview,
    isSaving,
    canSave,
    isRequesting,
    suspended,
    onDelete,
    onSave,
    onRequestReview,
  } = props
  const sectionErrors = errorsBySection(errors)
  const status = statusOf(props)
  const blockedTitle = suspended ? SUSPENSION_COPY.blockedTooltip : undefined

  return (
    <PanelCard>
      <PanelStatus title={status.title} sub={status.sub} />
      <PanelSteps
        steps={[
          {
            label: "작성",
            meta: savedAt
              ? `${formatMonthDayTime(savedAt)} 임시저장`
              : isImported
                ? "제안서에서 가져옴"
                : "저장 전",
            state: "current",
          },
          { label: "운영팀 검토", meta: "—", state: "todo" },
          { label: "양측 서명", meta: "—", state: "todo" },
          { label: "공구 생성", meta: "—", state: "todo" },
        ]}
      />

      <div className="pt-3.5">
        <PanelGroupTitle>바로가기</PanelGroupTitle>
      </div>
      <ul className="m-0 list-none border-t border-sz-n-100 p-0">
        {JUMPS.map(jump => {
          const state = jump.section
            ? jumpState(missing[jump.section], sectionErrors[jump.section])
            : { text: jump.note, className: "text-sz-n-500" }
          return (
            <li key={jump.cardId} className="border-b border-sz-n-100">
              <button
                type="button"
                onClick={() => scrollToCard(jump.cardId)}
                className="flex w-full cursor-pointer items-center justify-between gap-2 py-2 text-left text-[12px] text-sz-n-800 hover:text-sz-accent-600"
              >
                {jump.label}
                <span className={cn("text-[11px]", state.className)}>
                  {state.text}
                </span>
              </button>
            </li>
          )
        })}
      </ul>

      <PanelActions>
        <Btn
          variant="primary"
          disabled={!canRequestReview || suspended}
          title={blockedTitle}
          isLoading={isRequesting}
          onClick={onRequestReview}
        >
          검토 요청
        </Btn>
        <Btn
          variant="secondary"
          disabled={suspended || !canSave || isSaving}
          title={blockedTitle}
          onClick={onSave}
        >
          임시저장
        </Btn>
        {canDelete && (
          <PanelQuietAction onClick={onDelete}>작성 내용 삭제</PanelQuietAction>
        )}
      </PanelActions>
      {suspended ? (
        <PanelFine>{DRAFT_SUSPENDED_STATUS.fine}</PanelFine>
      ) : (
        // 막지 않는 경고 — 보낼 수 있을 때만 글로 알리고, 검토 요청 창(C3)이 다시 묻는다
        canRequestReview &&
        warnings.length > 0 && <PanelFine>{warnings.join(" · ")}</PanelFine>
      )}
    </PanelCard>
  )
}

function jumpState(
  missing: Array<string>,
  error: { count: number } | undefined
): { text: string; className: string } {
  if (error) {
    return {
      text: `오류 ${error.count}`,
      className: "font-semibold text-sz-danger-text",
    }
  }
  if (missing.length > 0) {
    return {
      text:
        missing.length === 1 && NAMED_MISSING.has(missing[0])
          ? missing[0]
          : `필수 ${missing.length}`,
      className: "font-semibold text-sz-accent-600",
    }
  }
  return { text: "완료", className: "text-sz-success-text" }
}

/** 패널 한 줄용 — 칸 아래 오류 문장을 짧게(시안 B2) */
function panelErrorText(message: string): string {
  return message.startsWith("공구가는 정가")
    ? "공구가가 정가보다 높아요"
    : message.replace(/\.$/, "")
}

/** 남은 필수를 이름으로 — 하나만 남았고 이름이 더 알기 쉬우면 그 이름, 아니면 카드 이름(시안 B1p) */
function missingNames(missing: MissingRequired): Array<string> {
  return (Object.keys(SECTION_LABEL) as Array<ContractFormSection>).flatMap(
    section => {
      const names = missing[section]
      if (names.length === 0) return []
      return names.length === 1 && names[0] === "최소 물량"
        ? [names[0]]
        : [SECTION_LABEL[section]]
    }
  )
}

/** 「원고료(고정 지급) 확인 체크」 · 여럿이면 「필수 3개」 */
function remainingText(missing: MissingRequired): string {
  const entries = (
    Object.entries(missing) as Array<[ContractFormSection, Array<string>]>
  ).flatMap(([section, names]) => names.map(name => ({ section, name })))
  const [only] = entries
  return entries.length === 1 && NAMED_MISSING.has(only.name)
    ? `${SECTION_LABEL[only.section]} ${only.name}`
    : `필수 ${entries.length}개`
}

function statusOf(props: ContractFormPanelProps): {
  title: string
  sub: string
} {
  const {
    missing,
    errors,
    savedAt,
    isRestored,
    isImported,
    isRejected,
    suspended,
  } = props
  if (suspended) {
    return DRAFT_SUSPENDED_STATUS
  }
  const missingCount = countMissing(missing)
  const sectionErrors = Object.entries(errorsBySection(errors)).flatMap(
    ([section, error]) =>
      error ? [{ section: section as ContractFormSection, ...error }] : []
  )
  if (sectionErrors.length > 0) {
    const [first] = sectionErrors
    const count = sectionErrors.reduce((sum, error) => sum + error.count, 0)
    return {
      title: `고칠 곳이 ${count}개 있어요`,
      sub: `${SECTION_LABEL[first.section]} · ${panelErrorText(first.message)}${missingCount > 0 ? ` · ${remainingText(missing)}도 남았어요` : ""}`,
    }
  }
  if (isRejected && isRestored) {
    return {
      title: "반려 사유를 반영해 고쳐 주세요",
      sub: `고친 뒤 [검토 요청]을 누르면 다시 검토해요${missingCount > 0 ? ` · 필수 ${missingCount}개가 남았어요` : ""}`,
    }
  }
  if (isRestored && savedAt) {
    return {
      title: "임시저장한 내용을 불러왔어요",
      sub: `${formatMonthDayTime(savedAt)} 저장본 · ${missingCount > 0 ? `필수 ${missingCount}개가 남았어요` : "검토 요청을 보낼 수 있어요"}`,
    }
  }
  if (missingCount > 0) {
    return {
      title: `필수 ${missingCount}개가 남았어요`,
      sub: isImported
        ? `${withObjectParticle(missingNames(missing).join(" · "))} 채우면 [검토 요청]을 누를 수 있어요`
        : "다 채우면 [검토 요청]을 누를 수 있어요",
    }
  }
  return {
    title: "검토 요청을 보낼 수 있어요",
    sub: "보내면 운영팀 검토로 넘어가고 편집이 잠겨요",
  }
}
