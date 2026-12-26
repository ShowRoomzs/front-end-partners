import DetailCard from "@/common/components/DetailCard/DetailCard"
import Notice from "@/common/components/Notice/Notice"
import StatusBadge from "@/common/components/StatusBadge/StatusBadge"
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
import { relativeSavedText } from "@/features/contracts/utils/format"
import type {
  AcceptedProposalOption,
  ProposalImportResult,
} from "@/features/contracts/utils/proposalImport"
import { parseServerDateTime } from "@/common/utils/formatDate"
import {
  contractStatusLabel,
  toneToVariant,
} from "@/features/contracts/utils/statusBadge"
import { cn } from "@/lib/utils"

interface CounterpartyCardProps {
  form: ContractFormApi
  detail: ContractDetailResponse
  counterparties: Array<ContractCounterpartyOption>
  /** 마지막 임시저장 시각 — 카드 헤더 메타 */
  savedAt: string | null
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
 * 시안 B1 「계약 상대 · 공구 식별」 — [제안서에서 가져오기](선택 · B1p) + 상대(연결됨만) + 공구명(내부 식별명).
 * 제안서를 고르면 상대는 그 제안서를 수락한 인플루언서로 정해지고 바꿀 수 없다.
 */
export default function CounterpartyCard(props: CounterpartyCardProps) {
  const {
    form,
    detail,
    counterparties,
    savedAt,
    proposals,
    importedKey,
    importResult,
    isImporting = false,
    onImport,
  } = props
  const { values, errors, set } = form
  const isImported = importedKey !== null
  const isFixed = detail.counterparty.fixed || isImported
  const savedText = relativeSavedText(savedAt)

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
    <DetailCard
      title="계약 상대 · 공구 식별"
      note={
        <span className="flex items-center gap-1.5">
          <StatusBadge variant={toneToVariant(detail.statusTone)}>
            {contractStatusLabel(detail.status, detail.statusLabel)}
          </StatusBadge>
          {savedText && <span>· 임시저장 · {savedText}</span>}
        </span>
      }
    >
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
            {isImported && importResult ? (
              <Notice tone="info" className="mt-2">
                수락한 때의 제안서 내용을 가져왔어요.{" "}
                <b className="font-semibold">
                  옵션별 최소 물량과 지급 시점은 제안서에 없어서 직접 넣어
                  주세요.
                </b>
                {importResult.periodClearedReason === "DAYS_ONLY" &&
                  " 공구 기간은 제안서가 일수만 정해서 비워 뒀어요."}
                {importResult.periodClearedReason === "LEAD_TIME" &&
                  " 공구 기간은 시작일이 검토 요청일 + 7일보다 일러서 비워 뒀어요."}
                {importResult.violations.length > 0 &&
                  " 지금 상품 상태와 맞지 않는 칸은 아래에 표시했어요. 고쳐 주세요."}
              </Notice>
            ) : (
              <div className={HINT_CLASS}>
                인플루언서가 수락한 제안서만 나와요. 고르면 계약 상대 · 공구명 ·
                공구 기간 · 상품 · 공구가 · 리워드율 · 고정 지급비 · 콘텐츠
                조건이 채워지고, 채운 뒤에도 고칠 수 있어요.
              </div>
            )}
          </FormRow>
        )}
        <FormRow label="계약 상대" required>
          <select
            className={cn(SELECT_CLASS, "w-[280px]")}
            style={FORM_SELECT_CHEVRON_STYLE}
            value={values.creatorId ?? ""}
            disabled={isFixed}
            onChange={event =>
              set({
                creatorId:
                  event.target.value === "" ? null : Number(event.target.value),
              })
            }
          >
            <option value="">계약 상대를 선택해 주세요</option>
            {options.map(item => (
              <option key={item.creatorId} value={item.creatorId}>
                {item.showroomName}
              </option>
            ))}
          </select>
          <div className={HINT_CLASS}>
            {isImported ? (
              <>
                제안서를 수락한 인플루언서로 정해졌어요. 이 계약에서는 바꿀 수
                없어요.
              </>
            ) : isFixed ? (
              <>
                연결·소통 대화방에서 들어와{" "}
                <b className="text-sz-n-700">자동으로 정해졌어요</b>. 이
                계약에서는 바꿀 수 없어요.
              </>
            ) : (
              <>
                <b className="text-sz-n-700">연결됨</b> 상태인 상대만 선택할 수
                있어요. 연결·소통 대화방에서 들어오면 자동으로 정해지고 바꿀 수
                없어요.
              </>
            )}
          </div>
        </FormRow>

        <FormRow label="공구명" required>
          <input
            className={cn(
              INPUT_CLASS,
              "w-[420px] max-w-full",
              errors.title && INPUT_ERROR_CLASS
            )}
            placeholder="예: 여름 수분 세럼 공구"
            value={values.title}
            maxLength={TITLE_MAX_LENGTH}
            onChange={event => set({ title: event.target.value })}
          />
          {errors.title && <div className={ERR_CLASS}>{errors.title}</div>}
          <div className={HINT_CLASS}>
            관리용 <b className="text-sz-n-700">내부 식별명</b>(2~40자)이고
            공구에 그대로 이어져요. 소비자에게 보이는 제목은 인플루언서가 공구
            게시물에서 써요.
          </div>
        </FormRow>
      </div>
    </DetailCard>
  )
}
