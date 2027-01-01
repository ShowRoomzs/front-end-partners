import { cn } from "@/lib/utils"
import {
  productSectionDomId,
  type ProductSectionId,
} from "@/features/productManagement/utils/requiredFields"
import type { ReactNode } from "react"

/**
 * 상품 등록·수정 폼 전용 레이아웃 프리미티브.
 *
 * 공용 `Section`/`FormItem`은 14px 라벨·24px 패딩의 예전 규격이라 디자인시스템 v1.2의
 * Compact 스케일(13px 제목·12px 라벨·11px 힌트·4px 그리드)과 어긋난다. 그 두 컴포넌트는
 * 쿠폰·문의·기본정보 등 다른 화면이 이미 물고 있어 손대면 범위가 번지므로,
 * 상품 관리 화면에서만 쓰는 프리미티브를 따로 둔다.
 *
 * 마크업은 시안 ui-partner-04의 `.sec` / `.frow` / `.flab` / `.hint` 구조를 그대로 옮겼다.
 */

interface ProductSectionProps {
  /** 바로가기에서 찾아오는 섹션 이름 */
  id: ProductSectionId
  title: string
  /** 제목 앞에 * 를 붙인다(섹션 단위 필수) */
  required?: boolean
  /** 제목 오른쪽 회색 보조 문구 (시안 `.sec-note`) */
  note?: string
  /** 제목 바로 아래에 오는 안내 문구 — 개별 필드가 아니라 섹션 전체에 걸릴 때 */
  description?: ReactNode
  children: ReactNode
}

/** 시안 `.sec` — 섹션마다 흰 카드 하나(20px 패딩 · 카드 사이 12px) */
export function ProductSection(props: ProductSectionProps) {
  const { id, title, required = false, note, description, children } = props

  return (
    <section
      id={productSectionDomId(id)}
      className="rounded-[8px] border border-sz-n-200 bg-white p-5"
    >
      <div className="mb-4 flex items-baseline gap-2">
        <h2 className="text-[13px] font-semibold text-sz-n-900">
          {required && <span className="mr-0.5 text-sz-danger-text">*</span>}
          {title}
        </h2>
        {note && (
          <span className="text-[11px] font-medium text-sz-n-500">{note}</span>
        )}
      </div>
      {description && (
        <p className="-mt-2 mb-3 text-[11px] leading-[1.55] text-sz-n-500">
          {description}
        </p>
      )}
      {/*
        필드 사이 간격(시안 `.frow{margin-bottom:12px}`)을 **컨테이너**가 잡는다.

        필드 자신에게 `mb-3 last:mb-0`을 걸면 안 된다 — `FormController`가 필드마다
        `<div>`로 한 겹 감싸기 때문에, 감싼 div의 유일한 자식인 **모든** 필드가
        `:last-child`가 되어 여백이 전부 0으로 지워진다(칸이 서로 붙어 버린다).
        `space-y-*`는 `> * + *`라 래퍼가 있든 없든 같은 간격이 나오고, 마지막 칸
        아래에 군더더기 여백도 남기지 않는다.
      */}
      <div className="space-y-3">{children}</div>
    </section>
  )
}

interface ProductFieldProps {
  label: string
  required?: boolean
  /** 라벨 아래 작은 보조 문구 (시안 `.flab .sub`) — 예: "(선택)", "(최대 3)" */
  sub?: string
  hint?: ReactNode
  error?: string
  /** 상품 정보 제공 고시 칸(시안 `.pn-nt .flab`) — 라벨 200px · 필수 표시는 이름 뒤 */
  notice?: boolean
  children: ReactNode
}

/** 시안 `.frow` — 118px 라벨 + 컨트롤. 라벨은 컨트롤 첫 줄에 맞춰 위쪽 정렬 */
export function ProductField(props: ProductFieldProps) {
  const {
    label,
    required = false,
    sub,
    hint,
    error,
    notice = false,
    children,
  } = props

  return (
    <div className="flex items-start gap-3">
      {/* 필수 표시(*)는 이름 앞(시안 B1 `* 상품명`) · 고시 칸만 이름 뒤(시안 B1a `용량 · 중량*`) */}
      <div
        className={cn(
          "shrink-0 pt-[9px] text-[12px] text-sz-n-600",
          notice ? "w-[200px]" : "w-[118px]"
        )}
      >
        {required && !notice && (
          <span className="mr-0.5 text-sz-danger-text">*</span>
        )}
        {label}
        {required && notice && (
          <span className="ml-0.5 text-sz-danger-text">*</span>
        )}
        {sub && (
          <span className="mt-0.5 block text-[11px] text-sz-n-500">{sub}</span>
        )}
      </div>
      <div className="min-w-0 flex-1">
        {children}
        {error && (
          <p className="mt-1.5 text-[11px] font-medium text-sz-danger-text">
            {error}
          </p>
        )}
        {hint && <FormHint>{hint}</FormHint>}
      </div>
    </div>
  )
}

/** 시안 `.hint` — 11px 회색 보조 설명 */
export function FormHint({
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

/** 시안 `.img-sub-lab` — 이미지 섹션 안의 소제목 */
export function ImageSubLabel({
  children,
  required = false,
  note,
  className,
}: {
  children: ReactNode
  required?: boolean
  note?: string
  className?: string
}) {
  return (
    <div className={cn("mb-1.5 text-[11px] text-sz-n-500", className)}>
      {children}
      {required && <span className="ml-0.5 text-sz-danger-text">*</span>}
      {note && <span className="text-sz-n-400">{note}</span>}
    </div>
  )
}
