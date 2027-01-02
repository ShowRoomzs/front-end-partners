import type { ProposalBrand } from "@/features/proposals/types"

/** 공식 채널 — 누르면 새 창에서 연다. 열 수 없는 값이면 글자만 */
export default function ChannelLink(props: { brand: ProposalBrand }) {
  const { siteUrl, siteHref } = props.brand
  if (!siteHref) return <>{siteUrl}</>
  return (
    <a
      href={siteHref}
      target="_blank"
      rel="noopener noreferrer"
      className="break-all text-sz-accent-600 underline underline-offset-2"
    >
      {siteUrl}
    </a>
  )
}
