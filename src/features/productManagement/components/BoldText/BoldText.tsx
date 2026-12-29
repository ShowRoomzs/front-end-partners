import { Link } from "react-router-dom"

/** 「**굵게**」로 표시한 부분만 굵은 글씨로 그린다 · `links`에 있는 글은 그 주소로 가는 링크 */
export default function BoldText(props: {
  text: string
  links?: Record<string, string>
}) {
  const { text, links } = props
  return text.split("**").map((part, index) =>
    index % 2 && links?.[part] ? (
      <Link
        key={index}
        to={links[part]}
        className="font-semibold text-sz-n-900 underline-offset-2 hover:underline"
      >
        {part}
      </Link>
    ) : index % 2 ? (
      <b key={index} className="font-semibold text-sz-n-900">
        {part}
      </b>
    ) : (
      part
    )
  )
}
