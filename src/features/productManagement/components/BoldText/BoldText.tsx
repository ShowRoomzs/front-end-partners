/** 「**굵게**」로 표시한 부분만 굵은 글씨로 그린다 */
export default function BoldText({ text }: { text: string }) {
  return text.split("**").map((part, index) =>
    index % 2 ? (
      <b key={index} className="font-semibold text-sz-n-900">
        {part}
      </b>
    ) : (
      part
    )
  )
}
