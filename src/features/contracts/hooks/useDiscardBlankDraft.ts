import { useDeleteContract } from "@/features/contracts/hooks/useContractMutations"
import { contractService } from "@/features/contracts/services/contractService"
import { isBlankDraft } from "@/features/contracts/utils/contractForm"
import { useCallback, useEffect, useRef } from "react"

/**
 * 빈 초안 정리(결정 7-62 · AK-54 ④) — [+ 계약 작성]은 빈 초안을 먼저 만들기 때문에, 한 번도 저장하지 않고
 * 나가면 그 초안을 지운다. 다른 탭에서 저장했을 수 있어 지우기 직전에 서버 값을 다시 확인한다.
 *
 * 화면이 사라질 때 한 번 돈다. 같은 화면이 곧바로 다시 붙으면(개발 모드 StrictMode) 예약을 거둔다.
 */
export function useDiscardBlankDraft(contractId: number, isBlank: boolean) {
  const { mutateAsync: deleteContract } = useDeleteContract()
  const isBlankRef = useRef(isBlank)
  const keptRef = useRef(false)
  const timerRef = useRef<number | undefined>(undefined)

  useEffect(() => {
    isBlankRef.current = isBlank
  }, [isBlank])

  useEffect(() => {
    window.clearTimeout(timerRef.current)
    return () => {
      if (!isBlankRef.current || keptRef.current) {
        return
      }
      timerRef.current = window.setTimeout(async () => {
        try {
          const latest = await contractService.getDetail(contractId)
          if (isBlankDraft(latest)) {
            await deleteContract(contractId)
          }
        } catch {
          // 정리하지 못해도 빈 초안이 남을 뿐이라 알리지 않는다
        }
      }, 0)
    }
  }, [contractId, deleteContract])

  /** 사용자가 직접 지웠을 때 — 다시 지우지 않는다 */
  const keep = useCallback(() => {
    keptRef.current = true
  }, [])

  return { keep }
}
