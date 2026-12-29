/** 상세 · 작성 화면 제목 왼쪽의 뒤로가기(시안 `.bk` · AK-55) — `label`은 「계약 목록으로」처럼 메뉴에 맞춘다 */
export default function BackButton(props: {
  label: string
  onClick: () => void
}) {
  return (
    <button
      type="button"
      aria-label={props.label}
      title={props.label}
      onClick={props.onClick}
      className="mr-3.5 grid size-9 shrink-0 place-items-center rounded-[8px] border border-sz-n-300 bg-white p-0 text-sz-n-700 hover:border-sz-n-400 hover:bg-sz-n-100 hover:text-sz-n-900 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-sz-accent-500"
    >
      <svg
        viewBox="0 0 18 18"
        className="block size-[18px]"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.6"
        strokeLinecap="round"
        strokeLinejoin="round"
        aria-hidden
      >
        <path d="M14.5 9h-11M8 4.5 3.5 9 8 13.5" />
      </svg>
    </button>
  )
}
