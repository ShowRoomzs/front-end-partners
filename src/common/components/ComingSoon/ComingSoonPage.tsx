interface ComingSoonPageProps {
  title: string
  description?: string
}

/**
 * 아직 기능이 없는 GNB 항목의 자리표시 화면.
 *
 * GNB 12항목은 순서가 확정값이라 화면이 아직 없는 메뉴(03a 제안)도 항목은 두고,
 * 눌렀을 때 빈 화면 대신 「준비 중」임을 알려준다.
 */
export default function ComingSoonPage(props: ComingSoonPageProps) {
  const { title, description } = props

  return (
    <div>
      <div className="mb-4">
        <h1 className="text-[20px] font-semibold text-sz-n-900">{title}</h1>
      </div>

      <div className="rounded-[8px] border border-sz-n-200 bg-white px-5 py-10 text-center">
        <p className="text-[13px] font-medium text-sz-n-700">
          준비 중인 기능이에요
        </p>
        {description && (
          <p className="mt-1.5 text-[12px] text-sz-n-500">{description}</p>
        )}
      </div>
    </div>
  )
}
