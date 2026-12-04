import { useMemo } from "react"
import type { TermsContentFormat } from "@/common/services/termsService"
import { isTermsHtml, sanitizeTermsHtml } from "@/common/utils/termsHtml"

type TermsContentProps = {
  /** 서버 약관 원문 — 평문 또는 HTML */
  content: string
  /** 서버 본문 형식(`contentFormat`) — 있으면 이 값을 따르고, 없던 서버면 본문 모양으로 추측한다 */
  format?: TermsContentFormat | null
}

/**
 * 약관 · 방침 본문 — HTML이면 정화해서 문서 서식(`.sz-terms-html`)으로, 평문이면 줄바꿈만 살려 그린다.
 * HTML 여부는 서버 `contentFormat`이 정본이다(bbdaec6a) — 추측(isTermsHtml)은 필드가 없을 때만.
 */
export function TermsContent({ content, format }: TermsContentProps) {
  const html = useMemo(
    () => (isTermsHtml(content, format) ? sanitizeTermsHtml(content) : null),
    [content, format]
  )

  if (html === null) {
    return <div className="whitespace-pre-line">{content}</div>
  }
  return (
    <div
      className="sz-terms-html"
      // 허용 태그 · 속성만 남긴 결과다(sanitizeTermsHtml)
      dangerouslySetInnerHTML={{ __html: html }}
    />
  )
}
