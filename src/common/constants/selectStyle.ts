/**
 * 목록 · 표 머리의 작은 셀렉트 — 시안 `.sel-sm`(28px · 12px · 채운 삼각형).
 * 폼에서 쓰는 `.sel`은 `SELECT_CLASS`(36px · 갈매기표)다.
 */
export const SELECT_SM_CLASS =
  "h-7 cursor-pointer appearance-none rounded-[6px] border border-sz-n-300 bg-white py-0 pl-2 pr-[22px] text-[12px] text-sz-n-700 outline-none focus:border-sz-accent-500 focus:ring-[3px] focus:ring-sz-accent-50 disabled:cursor-not-allowed disabled:bg-sz-n-100 disabled:text-sz-n-400"

/** 조회 줄 안의 작은 셀렉트 — 옆의 기간 버튼과 같은 32px */
export const SELECT_QUERY_CLASS = "h-8 pr-[26px]"

export const SELECT_SM_CHEVRON_STYLE = {
  backgroundImage:
    "url(\"data:image/svg+xml;charset=UTF-8,%3Csvg xmlns='http://www.w3.org/2000/svg' width='9' height='5'%3E%3Cpath d='M0 0L4.5 5L9 0Z' fill='%237B7F89'/%3E%3C/svg%3E\")",
  backgroundRepeat: "no-repeat",
  backgroundPosition: "right 8px center",
}
