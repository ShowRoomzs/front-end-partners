import { ModalShell } from "@/common/components/ModalShell/ModalShell"
import { Button } from "@/components/ui/button"
import type {
  ProductNoticeForm,
  ProductNoticeFormField,
  ProductNoticeType,
} from "@/features/productManagement/services/productService"
import {
  compareNoticeFields,
  noticeFormLabel,
  type CategoryNoticeInfo,
} from "@/features/productManagement/utils/noticeForm"
import { cn } from "@/lib/utils"
import { useState } from "react"

const FOOTER_BUTTON = "px-3.5 text-[12px]"

/** 마지막 글자 받침 — 0이면 없음, 8이면 ㄹ, 한글이 아니면 -1 */
function finalConsonant(word: string) {
  const code = word.trim().slice(-1).charCodeAt(0) - 0xac00
  if (code < 0 || code > 11171) return -1
  return code % 28
}

/** 「로 / 으로」 */
const ro = (word: string) => {
  const final = finalConsonant(word)
  return final > 0 && final !== 8 ? "으로" : "로"
}

/** 「…예요 / …이에요」 */
const withIeyo = (word: string) =>
  `${word}${finalConsonant(word) > 0 ? "이에요" : "예요"}`

/**
 * C2 고시 양식 안내(12.15 P3 「질문 카드 없이 모달 하나」).
 * ① 지금 양식과 이유 ② 이 소분류에서 바뀌는 경우 ③ 양식 고르기(바뀔 수 있는 양식 위, 나머지는 [다른 양식 모두 보기]).
 * 사유는 받지 않고 기록만(서버 noticeTypeOverridden) → 공구 전 검토 때 운영팀이 본다.
 * 바뀌는 경우 · 바뀔 수 있는 양식은 서버 소분류 `notice`(guide · alternativeType), 양식 목록은 `notice-forms`.
 */
export function NoticeFormGuideModal(props: {
  current: ProductNoticeType
  category: CategoryNoticeInfo
  forms: Array<ProductNoticeForm>
  onClose: () => void
  onApply: (type: ProductNoticeType) => void
}) {
  const { current, category, forms, onClose, onApply } = props
  const { notice } = category
  const [selected, setSelected] = useState<ProductNoticeType>(current)
  const top: Array<ProductNoticeType> = [
    notice.type,
    ...(notice.alternativeType && notice.alternativeType !== notice.type
      ? [notice.alternativeType]
      : []),
  ]
  const [showAll, setShowAll] = useState(!top.includes(current))
  const rest = forms.map(form => form.type).filter(type => !top.includes(type))
  const label = (type: ProductNoticeType) => noticeFormLabel(forms, type)

  const subLabel = (type: ProductNoticeType) => {
    const tags: Array<string> = []
    if (type === current) tags.push("지금")
    if (type === notice.type) tags.push("기본")
    if (type === notice.alternativeType && type !== notice.type) {
      tags.push("품목에 따라 바뀌는 양식")
    }
    return tags.join(" · ")
  }

  const option = (type: ProductNoticeType) => (
    <button
      key={type}
      type="button"
      role="radio"
      aria-checked={selected === type}
      onClick={() => setSelected(type)}
      className={cn(
        "flex w-full items-center gap-2.5 border-t border-sz-n-100 px-3 py-2.5 text-left first:border-t-0",
        selected === type && "bg-sz-accent-50"
      )}
    >
      <span
        className={cn(
          "size-3.5 shrink-0 rounded-full border-[1.5px] border-sz-n-400",
          selected === type && "border-4 border-sz-accent-500"
        )}
      />
      <span
        className={cn(
          "text-[13px] text-sz-n-700",
          selected === type && "font-semibold text-sz-n-900"
        )}
      >
        {label(type)}
      </span>
      <span className="ml-auto text-[11px] text-sz-n-500">
        {subLabel(type)}
      </span>
    </button>
  )

  return (
    <ModalShell
      isOpen
      title="고시 양식 안내"
      width={560}
      onClose={onClose}
      footer={
        <>
          <Button
            type="button"
            variant="outline"
            size="sm"
            className={FOOTER_BUTTON}
            onClick={onClose}
          >
            닫기
          </Button>
          <Button
            type="button"
            size="sm"
            className={FOOTER_BUTTON}
            onClick={() => onApply(selected)}
          >
            적용
          </Button>
        </>
      }
    >
      <div className="text-[12px] leading-[1.7] text-sz-n-700">
        <div className="rounded-[6px] border border-sz-n-200 bg-sz-n-50 px-3.5 py-3">
          <b className="mb-0.5 block text-[13px] font-semibold text-sz-n-900">
            지금 적용된 양식 · {label(current)}
          </b>
          {current === notice.type
            ? `소분류 「${category.path.join(" › ")}」에 맞춰 자동으로 골랐어요.`
            : `직접 고른 양식이에요 · 소분류 「${category.path.join(" › ")}」의 기본은 ${withIeyo(notice.label)}.`}
        </div>

        <h4 className="mb-1.5 mt-4 text-[12px] font-semibold text-sz-n-900">
          이 소분류에서 양식이 바뀌는 경우
        </h4>
        {notice.guide ? (
          <ul className="m-0 list-none p-0">
            <li>{notice.guide}</li>
          </ul>
        ) : (
          <p>
            보통 {notice.label} 양식을 써요. 품목이 다르면 아래에서 맞는 양식을
            골라 주세요.
          </p>
        )}

        <h4 className="mb-1.5 mt-4 text-[12px] font-semibold text-sz-n-900">
          양식 고르기
        </h4>
        <div
          role="radiogroup"
          className="flex flex-col overflow-hidden rounded-[6px] border border-sz-n-200"
        >
          {top.map(option)}
        </div>
        {showAll ? (
          <div
            role="radiogroup"
            className="mt-2 flex max-h-[240px] flex-col overflow-y-auto rounded-[6px] border border-sz-n-200"
          >
            {rest.map(option)}
          </div>
        ) : (
          <button
            type="button"
            onClick={() => setShowAll(true)}
            className="mt-2 text-[12px] font-medium text-sz-accent-600"
          >
            다른 양식 모두 보기 ({forms.length}개)
          </button>
        )}

        <p className="mt-3 text-[11px] text-sz-n-500">
          양식을 바꾸면 고시 칸이 바뀌어요. 두 양식에 같이 있는 칸은 적은 내용이
          남아요. 바꾼 기록은 공구 전 검토 때 운영팀이 확인해요.
        </p>
      </div>
    </ModalShell>
  )
}

/**
 * C3 소분류 바꾸기 확인 — 고시 양식이 달라질 때만 뜬다(같은 양식이면 창 없이 바로 바뀌고 적은 내용도 그대로).
 * 남는 칸 / 지워지는 칸을 보여 주고, [취소]면 셀렉트가 원래 값으로 돌아간다.
 */
export function CategoryChangeModal(props: {
  fromName: string
  toName: string
  fromForm: string
  toForm: string
  fromFields: Array<ProductNoticeFormField>
  toFields: Array<ProductNoticeFormField>
  onCancel: () => void
  onConfirm: () => void
}) {
  const {
    fromName,
    toName,
    fromForm,
    toForm,
    fromFields,
    toFields,
    onCancel,
    onConfirm,
  } = props
  const { kept, removed } = compareNoticeFields(fromFields, toFields)
  const labels = (fields: typeof kept) =>
    fields.length > 0 ? fields.map(field => field.label).join(" · ") : "없음"

  return (
    <ModalShell
      isOpen
      title="소분류를 바꿀까요?"
      width={460}
      onClose={onCancel}
      footer={
        <>
          <Button
            type="button"
            variant="outline"
            size="sm"
            className={FOOTER_BUTTON}
            onClick={onCancel}
          >
            닫기
          </Button>
          <Button
            type="button"
            size="sm"
            className={FOOTER_BUTTON}
            onClick={onConfirm}
          >
            바꾸기
          </Button>
        </>
      }
    >
      <div className="text-[12px] leading-[1.7] text-sz-n-700">
        <p>
          <b className="font-semibold text-sz-n-900">{fromName}</b>에서{" "}
          <b className="font-semibold text-sz-n-900">{toName}</b>
          {ro(toName)} 바꾸면 고시 양식이{" "}
          <b className="font-semibold text-sz-n-900">{fromForm}</b>
          에서 <b className="font-semibold text-sz-n-900">{toForm}</b>
          {ro(toForm)} 바뀌어요.
        </p>
        <div className="my-2.5 rounded-[6px] bg-sz-n-50 px-3 py-2.5">
          <div className="flex gap-2.5 py-0.5">
            <span className="w-[72px] shrink-0 text-sz-n-500">남는 칸</span>
            <span className="font-medium text-sz-n-900">{labels(kept)}</span>
          </div>
          <div className="flex gap-2.5 py-0.5">
            <span className="w-[72px] shrink-0 text-sz-n-500">지워지는 칸</span>
            <span className="font-medium text-sz-n-900">{labels(removed)}</span>
          </div>
        </div>
      </div>
    </ModalShell>
  )
}
