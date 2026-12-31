import DetailCard from "@/common/components/DetailCard/DetailCard"
import FormRow from "@/features/contracts/components/shared/FormRow"
import {
  ERR_CLASS,
  HINT_CLASS,
  INPUT_CLASS,
  INPUT_ERROR_CLASS,
  SELECT_CLASS,
} from "@/features/contracts/components/shared/styles"
import { FORM_SELECT_CHEVRON_STYLE } from "@/features/contracts/constants/params"
import { TITLE_MAX_LENGTH } from "@/features/contracts/constants/rules"
import type { ContractFormApi } from "@/features/contracts/hooks/useContractForm"
import type {
  ContractCounterpartyOption,
  ContractDetailResponse,
} from "@/features/contracts/types"
import type {
  AcceptedProposalOption,
  ProposalImportResult,
} from "@/features/contracts/utils/proposalImport"
import { parseServerDateTime } from "@/common/utils/formatDate"
import { cn } from "@/lib/utils"

interface CounterpartyCardProps {
  form: ContractFormApi
  detail: ContractDetailResponse
  counterparties: Array<ContractCounterpartyOption>
  /** [제안서에서 가져오기](B1) — 수락한 제안서. 비어 있으면 줄째 숨긴다 */
  proposals: Array<AcceptedProposalOption>
  /** 고른 제안서(B1p) — 「가져오지 않음」이면 null */
  importedKey: string | null
  importResult: ProposalImportResult | null
  /** 서버 미리보기를 받는 중 — 고르기 칸을 잠근다 */
  isImporting?: boolean
  onImport: (key: string | null) => void
}

/**
 * 시안 B1 「계약 상대 · 공구」 — [제안서에서 가져오기](선택 · B1p) + 상대(연결됨만) + 공구명(내부 식별명).
 * 제안서를 고르면 상대는 그 제안서를 수락한 인플루언서로 정해지고 바꿀 수 없다.
 */
export default function CounterpartyCard(props: CounterpartyCardProps) {
  const {
    form,
    detail,
    counterparties,
    proposals,
    importedKey,
    importResult,
    isImporting = false,
    onImport,
  } = props
  const { values, errors, set } = form
  const isImported = importedKey !== null
  const isFixed = detail.counterparty.fixed || isImported

  /*
    상세가 들고 있던 상대가 선택지(연결됨 전량)에 없을 수 있다 — 그 사이 연결이 끊긴 경우다.
    값을 잃지 않도록 옵션에 남겨 두고, 검토 요청 시 서버가 COUNTERPARTY_NOT_CONNECTED로 막는다.
  */
  const options =
    values.creatorId !== null &&
    !counterparties.some(item => item.creatorId === values.creatorId)
      ? [
          {
            creatorId: values.creatorId,
            showroomName: detail.counterparty.showroomName ?? "(연결 없음)",
          },
          ...counterparties,
        ]
      : counterparties

  return (
    <DetailCard title="계약 상대 · 공구">
      <div id="contract-card-identity">
        {proposals.length > 0 && (
          <FormRow label="제안서에서 가져오기">
            <select
              className={cn(SELECT_CLASS, "w-[420px] max-w-full")}
              style={FORM_SELECT_CHEVRON_STYLE}
              value={importedKey ?? ""}
              disabled={isImporting}
              onChange={event => onImport(event.target.value || null)}
            >
              <option value="">가져오지 않음</option>
              {proposals.map(option => (
                <option key={option.key} value={option.key}>
                  {option.title} · {option.showroomName} ·{" "}
                  {parseServerDateTime(option.acceptedAt).format("MM.DD")} 수락
                </option>
              ))}
            </select>
            {isImported && !!importResult?.violations.length && (
              <div className={ERR_CLASS}>
                지금 상품 상태와 맞지 않는 칸은 아래에 표시했어요. 고쳐 주세요.
              </div>
            )}
          </FormRow>
        )}
        <FormRow label="계약 상대" required>
          <select
            className={cn(SELECT_CLASS, "w-[280px] max-w-full")}
            style={isFixed ? undefined : FORM_SELECT_CHEVRON_STYLE}
            value={values.creatorId ?? ""}
            disabled={isFixed}
            onChange={event =>
              set({
                creatorId:
                  event.target.value === "" ? null : Number(event.target.value),
              })
            }
          >
            <option value="">연결된 인플루언서를 선택해 주세요</option>
            {options.map(item => (
              <option key={item.creatorId} value={item.creatorId}>
                {item.showroomName}
              </option>
            ))}
          </select>
          {isFixed && (
            <div className={HINT_CLASS}>
              {isImported
                ? "제안서를 수락한 인플루언서라 바꿀 수 없어요."
                : "스레드에서 시작한 계약이라 바꿀 수 없어요."}
            </div>
          )}
        </FormRow>

        <FormRow label="공구명" required>
          <input
            className={cn(
              INPUT_CLASS,
              "w-[420px] max-w-full",
              errors.title && INPUT_ERROR_CLASS
            )}
            placeholder="소비자에게 안 보이는 이름 · 예: 여름 수분 세럼 공구"
            value={values.title}
            maxLength={TITLE_MAX_LENGTH}
            onChange={event => set({ title: event.target.value })}
          />
          {errors.title && <div className={ERR_CLASS}>{errors.title}</div>}
        </FormRow>
      </div>
    </DetailCard>
  )
}
