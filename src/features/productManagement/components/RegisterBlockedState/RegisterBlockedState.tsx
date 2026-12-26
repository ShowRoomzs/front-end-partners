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
 * 시안 15 S2b — 정지 중 `/product/register` 직접 진입. 등록 폼 대신 제목과 빈 화면 카드만 그린다.
 */
export default function RegisterBlockedState() {
  const navigate = useNavigate()
  const { sanction } = useAccountSuspension()
  return (
    <div>
      <h1 className="mb-4 text-[20px] font-semibold text-sz-n-900">
        상품 등록
      </h1>
      <div className="rounded-[8px] border border-sz-n-200 bg-white px-6 py-[72px] text-center">
        <div className="mb-1 text-[13px] font-semibold text-sz-n-700">
          {REGISTER_BLOCKED_TITLE}
        </div>
        <div className="text-[12px] text-sz-n-500">
          {REGISTER_BLOCKED_DESCRIPTION}
        </div>
        <Btn
          variant="secondary"
          className="mt-4"
          onClick={() => navigate(appealPath(sanction))}
        >
          {SUSPENSION_COPY.appealButton}
        </Btn>
      </div>
    </div>
  )
}
