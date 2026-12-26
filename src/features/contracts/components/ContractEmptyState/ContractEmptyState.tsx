import Btn from "@/features/contracts/components/shared/Btn"
import { CONTRACT_TABS } from "@/features/contracts/constants/params"
import type { ContractTab } from "@/features/contracts/types"
import { SUSPENSION_COPY } from "@/features/suspension"

interface ContractEmptyStateProps {
  /** 조건(검색어·기간·전체 아닌 탭)이 걸려 있으면 "검색 결과 없음"(A2a), 아니면 "계약 없음"(A2) */
  hasCondition: boolean
  tab: ContractTab
  keyword: string
  onReset: () => void
  onCreate: () => void
  isCreating: boolean
  /** 계정 이용 정지 — 위쪽 [+ 계약 작성]과 같이 비활성 */
  createBlocked: boolean
}

/**
 * 빈 상태 2종(시안 08 A2 · A2a · 요청서 AK-30) — 제목 한 줄과 설명 한 줄.
 * 계약이 아예 없으면 바로 만들 수 있으니 [계약 작성]만 두고 다른 메뉴로 보내는 버튼은 없다.
 * 검색 결과가 없으면 조건 탓임을 밝히고 초기화로 되돌린다.
 */
export default function ContractEmptyState(props: ContractEmptyStateProps) {
  const {
    hasCondition,
    tab,
    keyword,
    onReset,
    onCreate,
    isCreating,
    createBlocked,
  } = props

  if (hasCondition) {
    const tabLabel =
      CONTRACT_TABS.find(item => item.value === tab)?.label ?? "전체"
    return (
      <div className="px-6 py-[72px] text-center">
        <div className="mb-1 text-[13px] font-semibold text-sz-n-700">
          검색 결과가 없어요
        </div>
        <div className="text-[12px] text-sz-n-500">
          {keyword
            ? `${tabLabel} 탭에서 “${keyword}”${objectParticle(keyword)} 찾지 못했어요`
            : `${tabLabel} 탭에 계약이 없어요`}
          {tab !== "ALL" && " · 다른 탭에는 있을 수 있어요"}
        </div>
        <Btn variant="secondary" className="mt-4" onClick={onReset}>
          검색 조건 초기화
        </Btn>
      </div>
    )
  }

  return (
    <div className="px-6 py-[72px] text-center">
      <div className="mb-1 text-[13px] font-semibold text-sz-n-700">
        아직 계약이 없어요
      </div>
      <div className="text-[12px] text-sz-n-500">
        연결된 인플루언서와 계약을 작성할 수 있어요
      </div>
      <Btn
        variant="primary"
        className="mt-4"
        onClick={onCreate}
        isLoading={isCreating}
        disabled={createBlocked}
        title={createBlocked ? SUSPENSION_COPY.blockedTooltip : undefined}
      >
        계약 작성
      </Btn>
    </div>
  )
}

/** 받침 유무로 목적격 조사를 고른다 — 「앵콜을」 · 「크림을」 · 「세럼을」 · 「토너를」 */
function objectParticle(word: string) {
  const last = word.charCodeAt(word.length - 1)
  const isHangul = last >= 0xac00 && last <= 0xd7a3
  return isHangul && (last - 0xac00) % 28 === 0 ? "를" : "을"
}
