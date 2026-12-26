import Btn from "@/features/contracts/components/shared/Btn"

/** 목록 빈 화면 · 검색 결과 없음(AK-30 공통 글) */
export default function SearchEmpty(props: { onReset: () => void }) {
  return (
    <div className="px-6 py-[72px] text-center">
      <div className="mb-1 text-[13px] font-semibold text-sz-n-700">
        검색 결과가 없어요
      </div>
      <div className="text-[12px] text-sz-n-500">
        검색어나 조건을 바꿔 보세요
      </div>
      <Btn variant="secondary" className="mt-4" onClick={props.onReset}>
        검색 조건 초기화
      </Btn>
    </div>
  )
}
