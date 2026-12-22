import { lazy, Suspense, useCallback, useState } from "react"
import { useGuideMenu } from "../hooks/useGuideMenu"
import type { GuideMenuKey } from "../types"

// 문구 · 사진 주소는 모달 청크에만 있다 — 버튼을 누르기 전에는 내려받지 않는다
const loadGuideModal = () => import("./GuideModal")
const GuideModal = lazy(loadGuideModal)

interface GuideButtonProps {
  /** 생략하면 지금 경로로 정한다(guideMenus.ts) · 대표 화면이 아니면 아무것도 그리지 않는다 */
  menu?: GuideMenuKey
}

/**
 * 화면 제목 줄 오른쪽 끝 [사용 가이드] 보조 버튼(시안 21 U1 `.ug-open`).
 *
 * 제목 줄을 셸이 그리면 셸이, 화면이 직접 그리면 그 화면이 제목 줄 오른쪽에 `<GuideButton />` 하나를 둔다
 * (제목 줄 = `flex items-end justify-between`, 시안 `.page-h.ug-h`).
 * 상세 화면 · 모달 안에는 두지 않는다 — 경로로 정할 때는 대표 화면이 아니면 알아서 빠진다.
 */
export function GuideButton({ menu }: GuideButtonProps) {
  const routeMenu = useGuideMenu()
  const target = menu ?? routeMenu
  const [open, setOpen] = useState(false)
  // 모달의 키보드 · 스크롤 잠금 effect가 부모가 다시 그려질 때마다 풀렸다 걸리지 않게 고정한다
  const close = useCallback(() => setOpen(false), [])

  if (!target) return null

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        // 마우스를 올리면 모달 청크를 미리 받아 첫 클릭에 늦지 않게 한다
        onMouseEnter={() => void loadGuideModal()}
        onFocus={() => void loadGuideModal()}
        className="inline-flex h-8 flex-none cursor-pointer items-center gap-1.5 rounded-[6px] border border-sz-n-300 bg-white px-3 text-[12px] font-medium whitespace-nowrap text-sz-n-900 transition-colors hover:bg-sz-n-100"
      >
        <svg
          viewBox="0 0 24 24"
          width="14"
          height="14"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.8"
          strokeLinecap="round"
          strokeLinejoin="round"
          aria-hidden="true"
        >
          <path d="M4 5h6a2 2 0 0 1 2 2v12a2 2 0 0 0-2-2H4z" />
          <path d="M20 5h-6a2 2 0 0 0-2 2v12a2 2 0 0 1 2-2h6z" />
        </svg>
        사용 가이드
      </button>
      {open && (
        <Suspense fallback={null}>
          <GuideModal menu={target} onClose={close} />
        </Suspense>
      )}
    </>
  )
}
