import {
  isNetworkFailure,
  NETWORK_FAILURE_DESCRIPTION,
  NETWORK_FAILURE_TITLE,
} from "@/common/lib/networkFailureToast"
import toast from "@/common/lib/toast"
import axios from "axios"

interface ErrorBody {
  code?: string
  message?: string
}

/** 공구에 연결됐거나, 검토 · 서명 · 공구 생성을 기다리는 계약에 담긴 상품 — 서버 409 */
export const PRODUCT_DELETE_NOT_ALLOWED = "PRODUCT_DELETE_NOT_ALLOWED"

const DELETE_BLOCKED_TITLE = "상품을 삭제할 수 없어요"
const DELETE_BLOCKED_DESCRIPTION =
  "공구에 연결됐거나 운영팀 검토 · 서명 · 공구 생성을 기다리는 계약에 담긴 상품이에요"

/**
 * 일괄 삭제 409 메시지 끝의 「(productId: 1, 2)」에서 막힌 상품 id를 꺼낸다.
 * 서버 ProductService.batchDeleteProducts — 개별 삭제 메시지에는 id가 없다.
 */
export function parseBlockedProductIds(message: string | undefined) {
  const match = /\(productId:\s*([\d,\s]+)\)/.exec(message ?? "")
  if (!match) return []
  return match[1]
    .split(",")
    .map(id => Number(id.trim()))
    .filter(id => Number.isFinite(id) && id > 0)
}

/**
 * 삭제 실패 토스트 — 요청은 `suppressErrorToast`로 보내고 여기서 한 번만 띄운다.
 * - 409 PRODUCT_DELETE_NOT_ALLOWED: 막힌 이유 + (일괄이면) 막힌 상품. 일괄은 아무것도 지워지지 않았다.
 * - 네트워크 끊김 · 그 밖의 오류: 전역 토스트와 같은 문구.
 */
export function notifyProductDeleteError(
  error: unknown,
  names?: Map<number, string>
) {
  if (!axios.isAxiosError<ErrorBody>(error)) {
    toast.error(null)
    return
  }
  if (isNetworkFailure(error)) {
    toast.error(NETWORK_FAILURE_TITLE, {
      description: NETWORK_FAILURE_DESCRIPTION,
    })
    return
  }
  const body = error.response?.data
  if (body?.code !== PRODUCT_DELETE_NOT_ALLOWED) {
    toast.error(body?.message)
    return
  }
  const blockedIds = parseBlockedProductIds(body.message)
  if (blockedIds.length === 0) {
    toast.error(DELETE_BLOCKED_TITLE, {
      description: DELETE_BLOCKED_DESCRIPTION,
    })
    return
  }
  const blockedNames = blockedIds.map(id => {
    const name = names?.get(id)
    return name ? `「${name}」` : `상품 ID ${id}`
  })
  toast.error(
    `${blockedIds.length}건은 삭제할 수 없어 아무것도 삭제하지 않았어요`,
    {
      description: `${blockedNames.join(" · ")} — ${DELETE_BLOCKED_DESCRIPTION}`,
    }
  )
}
