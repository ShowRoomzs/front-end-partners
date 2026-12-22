import { PROPOSAL_DOCUMENT_CSS } from "@/features/proposals/components/document/documentCss"
import type { ProposalContent } from "@/features/proposals/types"
import { createElement } from "react"

const escapeHtml = (text: string) =>
  text.replace(/[&<>"]/g, char =>
    char === "&"
      ? "&amp;"
      : char === "<"
        ? "&lt;"
        : char === ">"
          ? "&gt;"
          : "&quot;"
  )

/**
 * 제안서 PDF 내려받기(P3b · A15).
 *
 * 방식 = **브라우저 인쇄 창**: 문서(ProposalDocument)를 A4 인쇄용 HTML로 새 창에 그려 인쇄 대화상자를 띄우고,
 * 사용자가 「PDF로 저장」을 고른다. 고른 이유 —
 * - 새 라이브러리 없이 견본(`SHOWROOMZ_공구제안서_PDF샘플_v0_7.html`)과 같은 HTML · CSS를 그대로 쓴다
 * - 쪽 나눔 · 표 머리 반복 · 줄 단위로 다음 쪽 잇기(`break-inside:avoid` · `thead{display:table-header-group}`)를
 *   브라우저 인쇄 엔진이 맡아 견본 규칙과 같게 나온다(캔버스 캡처 방식은 글자가 그림이 되고 쪽 나눔을 직접 짜야 함)
 * - 한글 글꼴이 사용자 컴퓨터 글꼴로 그대로 들어간다
 * 한계: 파일이 바로 내려받아지지 않고 인쇄 창을 한 번 거친다. 서버가 PDF를 만들게 되면(요청서 AB절
 * 「제안서 PDF」) 그 파일을 내려받는 것으로 바꾼다.
 *
 * 팝업이 막히면 false를 돌려준다.
 */
export async function downloadProposalPdf(
  content: ProposalContent,
  options: {
    sentAt?: string
    recipientName?: string | null
    message?: string | null
    linkCode?: string
  } = {}
): Promise<boolean> {
  const popup = window.open("", "_blank", "width=820,height=1000")
  if (!popup) return false

  const [{ renderToStaticMarkup }, { default: ProposalDocument }] =
    await Promise.all([
      import("react-dom/server"),
      import("@/features/proposals/components/document/ProposalDocument"),
    ])
  const markup = renderToStaticMarkup(
    createElement(ProposalDocument, { content, forPrint: true, ...options })
  )
  const title = `${content.title} · ${content.brand.brandName}`

  popup.document.open()
  popup.document.write(
    `<!DOCTYPE html><html lang="ko"><head><meta charset="utf-8"><title>${escapeHtml(
      title
    )}</title><style>html,body{margin:0;background:#D6D8DD}@media screen{.pzd .sheet{margin:24px auto}}${PROPOSAL_DOCUMENT_CSS}</style></head><body>${markup}</body></html>`
  )
  popup.document.close()
  popup.focus()
  // 글꼴 · 이미지가 그려진 뒤 인쇄 창을 연다
  popup.setTimeout(() => popup.print(), 300)
  return true
}
