import { ModalShell } from "@/common/components/ModalShell/ModalShell"
import { TermsContent } from "@/common/components/TermsContent/TermsContent"
import { useTermsDetail, useUpcomingTerms } from "@/common/hooks/useTerms"
import {
  formatTermsDate,
  type TermsChanges,
  type UpcomingTerms,
} from "@/common/services/termsService"
import Btn from "@/features/contracts/components/shared/Btn"
import { cn } from "@/lib/utils"
import dayjs from "dayjs"
import { Fragment, useState } from "react"

/**
 * 약관 개정 알림을 누르면 여는 창(시안 어드민 10 E1) — 시행 예정 버전의 「바뀐 곳 · 전체 본문」.
 * 시행 예정이 없으면(등록 취소 · 시행일이 지남) 지금 시행 중인 본문을 보여 준다.
 */
export default function TermsChangeModal(props: {
  documentId: number
  onClose: () => void
}) {
  const { documentId, onClose } = props
  const upcoming = useUpcomingTerms(documentId)
  // 시행 예정 응답에는 문서 종류가 없어 바닥 안내를 가르는 데도 쓴다
  const current = useTermsDetail(documentId)

  const next = upcoming.data
  const isLoading = upcoming.isLoading || (!next && current.isLoading)
  const canRefuse =
    current.data?.type === "TERMS_OF_SERVICE" ||
    current.data?.type === "OPERATION_POLICY"

  return (
    <ModalShell
      isOpen
      title={next?.name ?? current.data?.name ?? "약관"}
      width={760}
      onClose={onClose}
      bodyClassName="flex h-[min(772px,calc(90vh-128px))] flex-col"
      footer={
        <>
          {next && canRefuse && (
            <p className="mr-auto max-w-[560px] self-center text-[13px] leading-5 text-sz-n-700">
              동의하지 않으면{" "}
              {dayjs(next.effectiveDate)
                .subtract(1, "day")
                .format("YYYY.MM.DD")}
              까지 탈퇴할 수 있어요. 그때까지 거부하지 않으면 동의한 것으로
              봐요.
            </p>
          )}
          <Btn variant="secondary" onClick={onClose}>
            닫기
          </Btn>
        </>
      }
    >
      {isLoading ? (
        <Notice>불러오는 중이에요</Notice>
      ) : next ? (
        <UpcomingBody terms={next} />
      ) : upcoming.isError || !current.data ? (
        <Notice>불러오지 못했어요. 잠시 뒤에 다시 열어 주세요</Notice>
      ) : (
        <>
          <h3 className={TITLE_CLASS}>
            {formatTermsDate(current.data.effectiveDate)}부터 시행 중이에요
          </h3>
          <div className={cn(SCROLL_CLASS, "border-t border-sz-n-200")}>
            <TermsContent
              content={current.data.content}
              format={current.data.contentFormat}
            />
          </div>
        </>
      )}
    </ModalShell>
  )
}

const TITLE_CLASS =
  "shrink-0 px-7 pt-5 pb-2.5 text-[19px] leading-7 font-semibold text-sz-n-900"
const SCROLL_CLASS =
  "min-h-0 flex-1 overflow-y-auto px-7 pt-5 pb-[30px] text-[14px] leading-[23px] break-keep text-sz-n-900 [overflow-wrap:anywhere]"

function Notice(props: { children: string }) {
  return <p className="m-auto text-[13px] text-sz-n-600">{props.children}</p>
}

function UpcomingBody(props: { terms: UpcomingTerms }) {
  const { terms } = props
  const { changes } = terms
  const [tab, setTab] = useState<"changes" | "body">(
    changes ? "changes" : "body"
  )
  const tabs = [
    ...(changes
      ? [{ key: "changes" as const, label: `바뀐 곳 ${changes.count}` }]
      : []),
    { key: "body" as const, label: "전체 본문" },
  ]

  return (
    <>
      <h3 className={TITLE_CLASS}>
        {formatTermsDate(terms.effectiveDate)}부터 바뀌어요
      </h3>
      <div className="mx-7 flex h-11 shrink-0 items-center gap-[18px] border-b border-sz-n-200">
        {tabs.map(({ key, label }) => (
          <button
            key={key}
            type="button"
            aria-pressed={tab === key}
            onClick={() => setTab(key)}
            className={cn(
              "text-[14px] leading-6",
              tab === key
                ? "font-semibold text-sz-accent-600"
                : "text-sz-n-600 hover:text-sz-n-900"
            )}
          >
            {label}
          </button>
        ))}
      </div>
      <div className={SCROLL_CLASS}>
        {tab === "changes" && changes ? (
          <ChangeList changes={changes} />
        ) : (
          <TermsContent content={terms.content} format={terms.contentFormat} />
        )}
      </div>
    </>
  )
}

function ChangeList(props: { changes: TermsChanges }) {
  if (props.changes.count === 0) return <p>앞 버전과 같아요</p>
  return props.changes.sections.map((section, sectionIndex) => (
    <section
      key={sectionIndex}
      className="mb-5 border-b border-sz-n-200 pb-2.5 last:mb-0 last:border-b-0"
    >
      <h4 className="mb-2 font-semibold">{section.heading ?? "머리말"}</h4>
      {section.sentences.map((sentence, sentenceIndex) => (
        <p key={sentenceIndex} className="mb-[9px]">
          {sentence.parts.map((part, partIndex) => (
            <Fragment key={partIndex}>
              {partIndex > 0 && " "}
              {part.type === "SAME" && part.text}
              {part.type === "REMOVED" && (
                <del className="text-sz-n-500 decoration-sz-n-400">
                  {part.text}
                </del>
              )}
              {part.type === "ADDED" && (
                <ins className="bg-[#DDE5FF] py-px no-underline">
                  {part.text}
                </ins>
              )}
            </Fragment>
          ))}
        </p>
      ))}
    </section>
  ))
}
