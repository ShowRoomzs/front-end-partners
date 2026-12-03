import { useMemo } from "react"
import { isTermsHtml, sanitizeTermsHtml } from "@/common/utils/termsHtml"

type TermsContentProps = {
  /** 서버 약관 원문 — 평문 또는 HTML */
  content: string
}

/**
 * 약관 · 방침 본문 — HTML이면 정화해서 문서 서식(`.sz-terms-html`)으로, 평문이면 줄바꿈만 살려 그린다.
 * 서버가 형식 필드(TEXT/HTML)를 주게 되면 isTermsHtml 추측 대신 그 값을 쓴다.
 */
export function TermsContent({ content }: TermsContentProps) {
  const html = useMemo(
    () => (isTermsHtml(content) ? sanitizeTermsHtml(content) : null),
    [content]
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
