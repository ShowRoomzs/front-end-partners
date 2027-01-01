import { useGetProductDetail } from "@/features/productManagement/hooks/useGetProductDetail"
import { useNoticeForms } from "@/features/productManagement/hooks/useNoticeForms"
import { sanitizeRichHtml } from "@/common/utils/sanitizeRichHtml"
import {
  findNoticeForm,
  parseNotice,
} from "@/features/productManagement/utils/noticeForm"
import {
  formatWon,
  itemRewardLabel,
  namedOptions,
  optionPrice,
} from "@/features/proposals/utils/calc"
import type { ProposalItem } from "@/features/proposals/types"
import { cn } from "@/lib/utils"
import { ChevronDown, ChevronLeft } from "lucide-react"

/** 에디터가 남긴 높이 없는 빈 문단 — 사진 사이에 끼면 틈이 생긴다 */
const EMPTY_PARAGRAPH = /<p(?:\s[^>]*)?>\s*<\/p>/g
/** 상품 설명 사진 — 좌우 여백(20px)을 넘어 화면 끝까지, 이어진 사진은 붙인다. 표 · 목록 · 인용 안의 사진은 그 칸에 맞춘다 */
const PHOTO_CLASS =
  "[&_:is(li,td,th,blockquote)_img]:mx-0 [&_:is(li,td,th,blockquote)_img]:w-full [&_img]:-mx-5 [&_img]:block [&_img]:h-auto [&_img]:w-[calc(100%+40px)] [&_img]:max-w-none [&_img+br]:hidden [&_p:has(img)]:mb-0 [&_p:has(img)+:not(:has(img))]:mt-3.5"

/**
 * P3m 상품 상세(스튜디오 01m I1c와 같음) — 공구가 · 리워드 · 소개는 제안서에 적은 값,
 * 사진 · 설명 · 상품 정보 제공 고시는 상품 관리에 등록된 값. 옵션이 1개면 옵션 표가 없다.
 */
export default function LinkProductDetail(props: {
  item: ProposalItem
  brandName: string
  onBack: () => void
}) {
  const { item, brandName, onBack } = props
  const {
    data: product,
    isLoading,
    isError,
  } = useGetProductDetail(item.productId ?? 0)
  const { data: forms } = useNoticeForms()

  const images = [
    product?.representativeImageUrl ?? item.imageUrl,
    ...(product?.coverImageUrls ?? []),
  ].filter((url): url is string => !!url)
  const options = namedOptions(item)
  const reward = itemRewardLabel(item)

  // 고시 — 서버가 이름까지 풀어 준 목록 우선, 없으면 양식 칸 이름으로 푼다
  const notice = (() => {
    if (!product) return []
    if (product.productNoticeItems?.length)
      return product.productNoticeItems.filter(row => row.value.trim())
    const values = parseNotice(product.productNotice)
    const form = findNoticeForm(forms, product.noticeType)
    const fields = [
      ...(form?.fields ?? []),
      ...(form?.ruleFields ?? []).flatMap(rule => rule.fields),
    ]
    const labels = new Map(fields.map(field => [field.key, field.label]))
    return [...labels]
      .filter(([key]) => values[key]?.trim())
      .map(([key, label]) => ({ key, label, value: values[key] }))
  })()

  return (
    <div className="flex h-full flex-col text-[13px] leading-[1.2] text-sz-n-900">
      <div className="flex h-12 shrink-0 items-center border-b border-sz-n-100 pr-5 pl-2">
        <button
          type="button"
          aria-label="제안으로 돌아가기"
          className="flex size-10 items-center justify-center"
          onClick={onBack}
        >
          <ChevronLeft className="size-[22px]" aria-hidden />
        </button>
        <b className="text-[15px] font-semibold">상품 상세</b>
      </div>
      <div className="min-h-0 flex-1 overflow-y-auto">
        <div className="relative aspect-square bg-sz-n-200">
          {images.length > 0 && (
            <div className="flex size-full snap-x snap-mandatory overflow-x-auto [scrollbar-width:none]">
              {images.map((url, index) => (
                <div
                  key={`${url}-${index}`}
                  className="relative size-full shrink-0 snap-start"
                >
                  <img src={url} alt="" className="size-full object-cover" />
                  <span className="absolute right-3.5 bottom-3.5 rounded-[11px] bg-[rgba(26,27,31,.6)] px-2.5 text-[12px] leading-[22px] font-medium tabular-nums text-white">
                    {index + 1} / {images.length}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>
        <div className="px-5 pt-[18px] pb-[22px]">
          <div className="text-[13px] leading-[1.2] text-sz-n-600">
            {brandName}
          </div>
          <h4 className="m-0 mt-1 mb-3 text-[18px] leading-[1.4] font-bold">
            {item.productName}
          </h4>
          <div className="text-[13.5px] leading-[1.2] tabular-nums">
            정가 {formatWon(item.regularPrice)}
          </div>
          <div className="text-[20px] leading-[1.5] font-bold tabular-nums">
            공구가{" "}
            {item.groupBuyPrice !== null ? formatWon(item.groupBuyPrice) : "—"}
          </div>
          <div className="mt-1 text-[14px] leading-[1.2] font-semibold tabular-nums text-sz-accent-500">
            리워드 1개당 {reward ?? "—"}
          </div>
          {item.introduction.trim() && (
            <p className="m-0 mt-3.5 text-[13.5px] leading-[1.75] whitespace-pre-line">
              {item.introduction}
            </p>
          )}
        </div>
        {options.length > 1 && (
          <section className="border-t-8 border-sz-n-100 px-5 pt-5 pb-6">
            <h5 className="m-0 mb-3.5 text-[14px] font-semibold">옵션</h5>
            <table className="w-full table-fixed border-collapse text-[13.5px]">
              <thead>
                <tr className="border-b border-sz-n-200 text-[12.5px] text-sz-n-600">
                  <th className="pb-2 text-left font-medium">이름</th>
                  <th className="pb-2 text-right font-medium">공구가</th>
                  <th className="pb-2 text-right font-medium">리워드</th>
                </tr>
              </thead>
              <tbody>
                {options.map((option, index) => {
                  const price = optionPrice(item, option.extraPrice)
                  const unit = option.unitReward
                  return (
                    <tr
                      key={option.variantId ?? index}
                      className="h-11 border-b border-sz-n-100 tabular-nums last:border-b-0"
                    >
                      <td className="pr-2">{option.optionName}</td>
                      <td className="text-right font-semibold">
                        {price !== null ? formatWon(price) : "—"}
                      </td>
                      <td className="text-right font-semibold text-sz-accent-500">
                        {unit !== null ? formatWon(unit) : "—"}
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </section>
        )}
        {(product?.description || isLoading || isError) && (
          <section className="border-t-8 border-sz-n-100 px-5 pt-5 pb-6">
            <h5 className="m-0 mb-2 text-[14px] font-semibold">상품 설명</h5>
            {product?.description ? (
              <div
                className={cn(
                  "text-[13.5px] leading-[1.75] [overflow-wrap:anywhere] text-sz-n-700 [&_a]:underline [&_li]:ml-4 [&_ol]:list-decimal [&_p]:mb-3.5 [&_ul]:list-disc",
                  PHOTO_CLASS,
                  // 태그 없이 저장된 옛 글은 줄바꿈을 살린다
                  !/<[a-z]/i.test(product.description) && "whitespace-pre-line"
                )}
                dangerouslySetInnerHTML={{
                  __html: sanitizeRichHtml(product.description).replace(
                    EMPTY_PARAGRAPH,
                    ""
                  ),
                }}
              />
            ) : (
              <p className="m-0 text-[13px] text-sz-n-500">
                {isLoading ? "불러오는 중…" : "상품 정보를 불러오지 못했어요"}
              </p>
            )}
          </section>
        )}
        {notice.length > 0 && (
          <details className="group border-t-8 border-sz-n-100 px-5">
            <summary className="flex h-14 cursor-pointer list-none items-center justify-between text-[14px] font-semibold [&::-webkit-details-marker]:hidden">
              상품 정보 제공 고시
              <ChevronDown
                className="size-[18px] text-sz-n-500 group-open:rotate-180"
                aria-hidden
              />
            </summary>
            <dl className="m-0 pb-6 text-[13px] leading-[1.6]">
              {notice.map(row => (
                <div
                  key={row.key}
                  className="grid grid-cols-[116px_minmax(0,1fr)] gap-3 border-t border-sz-n-200 py-2.5"
                >
                  <dt className="text-sz-n-600">{row.label}</dt>
                  <dd className="m-0 break-words">{row.value}</dd>
                </div>
              ))}
            </dl>
          </details>
        )}
      </div>
    </div>
  )
}
