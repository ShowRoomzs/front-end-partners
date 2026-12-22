import { ModalShell } from "@/common/components/ModalShell/ModalShell"
import { Button } from "@/components/ui/button"
import {
  NOTICE_FORM_NAMES,
  NOTICE_FORM_SWITCH_GUIDES,
  type NoticeFormName,
} from "@/features/productManagement/constants/noticeForms"
import {
  compareNoticeForms,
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

/** 「…로 / …으로」 */
const withRo = (word: string) => {
  const final = finalConsonant(word)
  return `${word}${final > 0 && final !== 8 ? "으로" : "로"}`
}

/** 「…예요 / …이에요」 */
const withIeyo = (word: string) =>
  `${word}${finalConsonant(word) > 0 ? "이에요" : "예요"}`

/**
 * C2 고시 양식 안내(12.15 P3 「질문 카드 없이 모달 하나」).
 * ① 지금 양식과 이유 ② 이 소분류에서 바뀌는 경우 ③ 양식 고르기(바뀔 수 있는 양식 위, 나머지는 [다른 양식 모두 보기]).
 * 사유는 받지 않고 기록만(noticeTypeChanged) → 공구 전 검토 때 운영팀이 본다.
 */
export function NoticeFormGuideModal(props: {
  current: NoticeFormName
  category: CategoryNoticeInfo
  onClose: () => void
  onApply: (form: NoticeFormName) => void
}) {
  const { current, category, onClose, onApply } = props
  const [selected, setSelected] = useState<NoticeFormName>(current)
  const top: Array<NoticeFormName> = [
    category.defaultForm,
    ...category.alternatives,
  ]
  const [showAll, setShowAll] = useState(!top.includes(current))
  const rest = NOTICE_FORM_NAMES.filter(name => !top.includes(name))
  const switchGuides = category.alternatives
    .map(alt => NOTICE_FORM_SWITCH_GUIDES[`${category.defaultForm}>${alt}`])
    .filter(guide => !!guide)

  const subLabel = (name: NoticeFormName) => {
    const tags: Array<string> = []
    if (name === current) tags.push("지금")
    if (name === category.defaultForm) tags.push("기본")
    const short =
      name !== category.defaultForm
        ? NOTICE_FORM_SWITCH_GUIDES[`${category.defaultForm}>${name}`]?.short
        : undefined
    if (short) tags.push(short)
    return tags.join(" · ")
  }

  const option = (name: NoticeFormName) => (
    <button
      key={name}
      type="button"
      role="radio"
      aria-checked={selected === name}
      onClick={() => setSelected(name)}
      className={cn(
        "flex w-full items-center gap-2.5 border-t border-sz-n-100 px-3 py-2.5 text-left first:border-t-0",
        selected === name && "bg-sz-accent-50"
      )}
    >
      <span
        className={cn(
          "size-3.5 shrink-0 rounded-full border-[1.5px] border-sz-n-400",
          selected === name && "border-4 border-sz-accent-500"
        )}
      />
      <b className="text-[13px] font-semibold text-sz-n-900">{name}</b>
      <span className="ml-auto text-[11px] text-sz-n-500">
        {subLabel(name)}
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
            취소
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
            지금 적용된 양식 · {current}
          </b>
          {current === category.defaultForm
            ? `소분류 「${category.path.join(" › ")}」에 맞춰 자동으로 골랐어요.`
            : `직접 고른 양식이에요 · 소분류 「${category.path.join(" › ")}」의 기본은 ${withIeyo(category.defaultForm)}.`}
        </div>

        <h4 className="mb-1.5 mt-4 text-[12px] font-semibold text-sz-n-900">
          이 소분류에서 양식이 바뀌는 경우
        </h4>
        {switchGuides.length > 0 ? (
          <ul className="m-0 list-none p-0">
            {switchGuides.map(guide => (
              <li key={guide.when}>{guide.when}</li>
            ))}
          </ul>
        ) : (
          <p>
            보통 {category.defaultForm} 양식을 써요. 품목이 다르면 아래에서 맞는
            양식을 골라 주세요.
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
            다른 양식 모두 보기 ({NOTICE_FORM_NAMES.length}개)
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
  fromForm: NoticeFormName
  toForm: NoticeFormName
  onCancel: () => void
  onConfirm: () => void
}) {
  const { fromName, toName, fromForm, toForm, onCancel, onConfirm } = props
  const { kept, removed } = compareNoticeForms(fromForm, toForm)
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
            취소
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
          <b className="font-semibold text-sz-n-900">{withRo(toName)}</b> 바꾸면
          고시 양식이 <b className="font-semibold text-sz-n-900">{fromForm}</b>
          에서 <b className="font-semibold text-sz-n-900">
            {withRo(toForm)}
          </b>{" "}
          바뀌어요.
        </p>
        <div className="my-2.5 rounded-[6px] bg-sz-n-50 px-3 py-2.5">
          <div className="flex gap-2.5 py-0.5">
            <span className="w-[72px] shrink-0 text-sz-n-500">남는 칸</span>
            <span>{labels(kept)}</span>
          </div>
          <div className="flex gap-2.5 py-0.5">
            <span className="w-[72px] shrink-0 text-sz-n-500">지워지는 칸</span>
            <span>{labels(removed)}</span>
          </div>
        </div>
      </div>
    </ModalShell>
  )
}
