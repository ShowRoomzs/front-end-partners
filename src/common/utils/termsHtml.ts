import DOMPurify from "dompurify"

/**
 * 약관 · 방침 본문 HTML 처리(요청서 2026-12-03 §D-5 — 세 앱 공통 규칙).
 * 개인정보처리방침의 표를 살리려고 본문을 HTML로 저장하게 된다. 서버가 바뀌기 전엔 평문이 오므로
 * 평문은 기존처럼 줄바꿈만 살려 보여 주고, HTML일 때만 정화해서 그린다.
 */

/** 허용 태그 — 링크 · 이미지 · style/class · 이벤트 속성 · script/style은 모두 버린다 */
const ALLOWED_TAGS = [
  "h1",
  "h2",
  "h3",
  "h4",
  "p",
  "ul",
  "li",
  "table",
  "thead",
  "tbody",
  "tr",
  "th",
  "td",
  "br",
  "strong",
]

/** 허용 속성 — 표 병합만 */
const ALLOWED_ATTR = ["colspan", "rowspan"]

const HTML_BLOCK_TAG = /<(p|h[1-4]|ul|table|br|strong)[\s>/]/i

/**
 * 본문이 HTML인지 — 서버 형식 필드(`contentFormat` · TEXT/HTML)가 있으면 그 값이 정본이다.
 * 필드가 없던 서버 응답만 모양으로 추측한다 — 앞뒤 공백을 뺀 첫 글자가 `<`이고 허용 블록 태그가 하나라도 있으면 HTML.
 * (TEXT 본문이 우연히 `<p>`로 시작해도 TEXT면 글자 그대로 보여야 한다.)
 */
export function isTermsHtml(content: string, format?: "TEXT" | "HTML" | null) {
  if (format === "HTML") return true
  if (format === "TEXT") return false
  const trimmed = content.trim()
  return trimmed.startsWith("<") && HTML_BLOCK_TAG.test(trimmed)
}

/**
 * 허용 태그 · 속성만 남기고, 표마다 가로 스크롤 상자(`.sz-terms-table-scroll`)로 감싼다.
 * 스타일은 감싸는 `.sz-terms-html`(index.css)에서만 준다 — 본문 HTML엔 인라인 스타일을 넣지 않는다.
 */
export function sanitizeTermsHtml(html: string) {
  const clean = DOMPurify.sanitize(html, {
    ALLOWED_TAGS,
    ALLOWED_ATTR,
    ALLOW_DATA_ATTR: false,
    ALLOW_ARIA_ATTR: false,
  })
  const doc = new DOMParser().parseFromString(clean, "text/html")
  for (const table of Array.from(doc.body.querySelectorAll("table"))) {
    const wrapper = doc.createElement("div")
    wrapper.className = "sz-terms-table-scroll"
    table.replaceWith(wrapper)
    wrapper.appendChild(table)
  }
  return doc.body.innerHTML
}
