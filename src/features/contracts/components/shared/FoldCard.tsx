import { cn } from "@/lib/utils"
import { ChevronDown } from "lucide-react"
import { useRef, useState, type ReactNode } from "react"

interface FoldCardProps {
  title: string
  /** 제목 바로 옆 회색 글자 */
  note?: string
  children: ReactNode
}

/**
 * 접고 펼치는 카드(시안 08 B1 `.card.fold` · AK-102 · AK-112) — 처음에는 접혀 있고, 제목 줄 전체를 누르면
 * 펼쳐진다. 펼치면 제목이 화면 위쪽으로 올라와 내용이 바로 보인다. 접힘 상태는 저장하지 않는다.
 */
export default function FoldCard(props: FoldCardProps) {
  const { title, note, children } = props
  const [isOpen, setIsOpen] = useState(false)
  const cardRef = useRef<HTMLElement>(null)

  const toggle = () => {
    const next = !isOpen
    setIsOpen(next)
    if (next) {
      // 내용이 그려진 다음에 올려야 카드 높이만큼 스크롤할 자리가 생긴다
      requestAnimationFrame(() =>
        cardRef.current?.scrollIntoView({ behavior: "smooth", block: "start" })
      )
    }
  }

  return (
    <section
      ref={cardRef}
      className="scroll-mt-4 rounded-[8px] border border-sz-n-200 bg-white"
    >
      <h2 className="m-0">
        <button
          type="button"
          aria-expanded={isOpen}
          onClick={toggle}
          className={cn(
            "flex w-full cursor-pointer items-center gap-2 bg-sz-n-50 px-4 py-[11px] text-left hover:bg-sz-n-100 focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-sz-accent-500",
            isOpen
              ? "rounded-t-[8px] border-b border-sz-n-200"
              : "rounded-[8px]"
          )}
        >
          <span className="text-[13px] font-semibold text-sz-n-900">
            {title}
          </span>
          {note && (
            <span className="text-[11px] font-normal text-sz-n-500">
              {note}
            </span>
          )}
          <span className="ml-auto inline-flex items-center gap-[3px] text-[12px] font-medium text-sz-n-700">
            {isOpen ? "접기" : "펼치기"}
            <ChevronDown
              aria-hidden
              className={cn(
                "size-4 transition-transform duration-150",
                isOpen && "rotate-180"
              )}
            />
          </span>
        </button>
      </h2>
      {isOpen && <div className="p-4">{children}</div>}
    </section>
  )
}
