import Btn from "@/features/contracts/components/shared/Btn"
import {
  REGISTER_BLOCKED_DESCRIPTION,
  REGISTER_BLOCKED_TITLE,
} from "@/features/productManagement/constants/suspension"
import {
  appealPath,
  SUSPENSION_COPY,
  useAccountSuspension,
} from "@/features/suspension"
import { useNavigate } from "react-router-dom"

/**
 * 시안 15 rev.7 S2b — 정지 중 `/product/register` 직접 진입. 상품 목록 표 본문 자리에 놓인다.
 * 「계정 이용 정지 중에는 상품을 등록할 수 없어요 / 정지가 풀리면 다시 등록할 수 있어요」 + [운영팀에 소명하기].
 */
export default function RegisterBlockedState() {
  const navigate = useNavigate()
  const { sanction } = useAccountSuspension()
  return (
    <div className="px-6 py-[72px] text-center">
      <div className="mb-2.5 text-[28px] leading-none text-sz-n-300">⌀</div>
      <div className="mb-1 text-[13px] font-semibold text-sz-n-700">
        {REGISTER_BLOCKED_TITLE}
      </div>
      <div className="text-[12px] text-sz-n-500">
        {REGISTER_BLOCKED_DESCRIPTION}
      </div>
      <div className="mt-[14px] flex justify-center gap-2">
        <Btn variant="primary" onClick={() => navigate(appealPath(sanction))}>
          {SUSPENSION_COPY.appealButton}
        </Btn>
      </div>
    </div>
  )
}
