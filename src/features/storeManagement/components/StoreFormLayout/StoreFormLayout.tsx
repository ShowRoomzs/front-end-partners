import { cn } from "@/lib/utils"
import type { ReactNode } from "react"

/**
 * 기본정보 관리 전용 레이아웃 프리미티브.
 *
 * `ProductFormLayout.tsx`(상품 관리)가 자기 파일 상단 주석에서 "다른 화면 재사용 금지"를
 * 명시해 뒀으므로 그대로 가져다 쓰지 않고 포크한다. 마크업 구조(.card/.sec/.frow/.flab/.hint)는
 * 같은 디자인시스템 원형에서 나왔지만, 이 화면(ui-partner-06 rev.8)은 라벨 폭(150px)과
 * 인풋 높이(32px, rev.8에서 36→32px로 컴팩트화)가 상품 관리(118px/36px)와 다르다.
 */

/** 시안 `.inp`/`.sel` — rev.8 컴팩트 규격(높이 32px, 패딩 6px 10px · 플레이스홀더 n-400). 모든 필드 컨트롤에 붙인다 */
export const STORE_INPUT_CLASS =
  "h-8 rounded-[6px] px-2.5 py-1.5 text-[13px] placeholder:text-sz-n-400"

/**
 * 시안 `.btn` — 12px(--fs-caption) / 500 / 높이 32px / 패딩 0 14px.
 * 공용 `Button`이 디자인시스템 값으로 바뀌어(11-20) 같은 값이다 — 이 화면의 호출부를 건드리지 않으려고 남겨 둔다.
 */
export const STORE_BUTTON_CLASS = "px-3.5 text-[12px]"

/** 시안 `.card` — 폼 전체를 감싸는 흰 카드(최대 820px). `title`을 주면 시안 `.card-h` 머리를 얹는다 */
export function StoreFormCard(props: {
  title?: string
  /** 머리 제목 옆 작은 회색 글 */
  note?: ReactNode
  children: ReactNode
}) {
  const { title, note, children } = props

  return (
    <div className="max-w-[820px] overflow-hidden rounded-[8px] border border-sz-n-200 bg-white">
      {title && (
        <h2 className="border-b border-sz-n-200 px-5 py-4 text-[16px] font-semibold text-sz-n-900">
          {title}
          {note && (
            <span className="ml-2 text-[11px] font-normal text-sz-n-500">
              {note}
            </span>
          )}
        </h2>
      )}
      {children}
    </div>
  )
}

interface StoreSectionProps {
  title?: string
  /** 제목 없이 배너·본문만 있는 섹션에 쓴다(예: 변경요청 배너 바로 아래 섹션) */
  children: ReactNode
}

/** 시안 `.sec` — 20px 패딩 + 하단 구분선. 마지막 섹션도 버튼 행 앞에 선을 둔다 */
export function StoreSection(props: StoreSectionProps) {
  const { title, children } = props

  return (
    <section className="border-b border-sz-n-100 p-5">
      {title && (
        <h3 className="mb-4 text-[13px] font-semibold text-sz-n-900">
          {title}
        </h3>
      )}
      {children}
    </section>
  )
}

interface StoreFieldProps {
  /** 「(선택)」 같은 보조 표기를 라벨 옆에 붙일 때는 노드로 넘긴다 */
  label: ReactNode
  required?: boolean
  hint?: ReactNode
  error?: string
  children: ReactNode
}

/** 시안 `.frow` — 150px 라벨 + 컨트롤. 필수 표시(*)는 시안 `.flab .req`대로 라벨 **뒤**에 붙는다 */
export function StoreField(props: StoreFieldProps) {
  const { label, required = false, hint, error, children } = props

  return (
    <div className="mb-3 flex items-start gap-3 last:mb-0">
      <div className="w-[150px] shrink-0 pt-[7px] text-[12px] text-sz-n-600">
        {label}
        {required && <span className="ml-0.5 text-sz-danger-text">*</span>}
      </div>
      <div className="min-w-0 flex-1">
        {children}
        {error && (
          <p className="mt-1.5 text-[12px] text-sz-danger-text">{error}</p>
        )}
        {hint && <StoreHint>{hint}</StoreHint>}
      </div>
    </div>
  )
}

/** 시안 `.hint` — 11px 회색 보조 설명 */
export function StoreHint({
  children,
  className,
}: {
  children: ReactNode
  className?: string
}) {
  return (
    <p
      className={cn(
        "mt-1.5 text-[11px] leading-[1.55] text-sz-n-500",
        className
      )}
    >
      {children}
    </p>
  )
}

/** 시안 `.btn-row` — 카드 하단 액션 행(오른쪽 정렬) */
export function StoreButtonRow({ children }: { children: ReactNode }) {
  return (
    <div className="flex items-center justify-end gap-2.5 p-5">{children}</div>
  )
}
