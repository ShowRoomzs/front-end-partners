import createDOMPurify from "dompurify"

/*
  브랜드가 에디터로 쓴 본문(상품 설명)을 그리기 전에 거르는 규칙 — 요청서 12-03 AF-57.

  본문은 다른 회원이 쓴 HTML이라 스크립트가 섞이면 로그인한 브랜드 권한으로 실행된다. 상품 에디터가
  만드는 태그(글 · 제목 · 목록 · 링크 · 이미지)와 붙여 넣은 표까지만 남기고 나머지는 지운다.
  서버도 저장할 때 거른다 — 여기는 두 번째 확인. 어드민 sanitizeRichHtml.ts와 같은 규칙.
*/

const ALLOWED_TAGS = [
  "p",
  "br",
  "hr",
  "div",
  "span",
  "h1",
  "h2",
  "h3",
  "h4",
  "h5",
  "h6",
  "ul",
  "ol",
  "li",
  "blockquote",
  "strong",
  "b",
  "em",
  "i",
  "u",
  "s",
  "code",
  "pre",
  "a",
  "img",
  "table",
  "thead",
  "tbody",
  "tr",
  "th",
  "td",
]

const ALLOWED_ATTR = ["href", "src", "alt", "style", "colspan", "rowspan"]

/** 남기는 style — 에디터의 정렬 · 글자색뿐. 위치 지정(화면 덮기) · 배경 이미지는 지운다 */
const ALLOWED_STYLE_PROPERTIES = ["text-align", "color"]

/** 약관(termsHtml.ts)이 쓰는 기본 인스턴스에 훅이 걸리지 않게 따로 만든다 */
const purifier = createDOMPurify(window)

purifier.addHook("afterSanitizeAttributes", node => {
  if (node instanceof HTMLElement && node.hasAttribute("style")) {
    const kept = ALLOWED_STYLE_PROPERTIES.map(property => ({
      property,
      value: node.style.getPropertyValue(property),
    })).filter(item => item.value !== "")

    node.removeAttribute("style")
    kept.forEach(item => node.style.setProperty(item.property, item.value))
  }

  // 링크를 누르면 파트너센터가 그 주소로 바뀌지 않게 새 창으로 연다
  if (node.nodeName === "A") {
    node.setAttribute("target", "_blank")
    node.setAttribute("rel", "noopener noreferrer")
  }
})

/** 허용한 태그 · 속성만 남긴 HTML — `dangerouslySetInnerHTML`에는 이 결과만 넣는다 */
export function sanitizeRichHtml(html: string): string {
  return purifier.sanitize(html, {
    ALLOWED_TAGS,
    ALLOWED_ATTR,
    ALLOW_DATA_ATTR: false,
    ALLOW_ARIA_ATTR: false,
  })
}
