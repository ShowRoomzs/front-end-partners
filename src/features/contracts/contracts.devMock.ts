import type {
  FixedFeeTrigger,
  PostRetentionDays,
} from "@/features/contracts/types"

/**
 * 1220 계약 새 칸 DEV 목업 — 서버가 아직 받지 않는 값(`constants/serverGaps.ts`)을 계약별로 들고 있는다.
 * 모듈 수준 저장소라 새로고침 전까지만 남는다. 부르는 곳이 전부 `import.meta.env.DEV` 분기 안이라
 * 배포 번들에서는 빠진다.
 */
export interface DevContractExtras {
  postRetentionDays: PostRetentionDays
  sampleProvided: boolean
  sampleComposition: string
  /** 「계약 체결 후」 — 서버 enum에 없어 요청에는 null로 나간다 */
  fixedFeeTrigger: FixedFeeTrigger | null
}

const store = new Map<number, DevContractExtras>()

export function getDevContractExtras(
  contractId: number
): DevContractExtras | null {
  const value = store.get(contractId)
  return value ? { ...value } : null
}

export function saveDevContractExtras(
  contractId: number,
  extras: DevContractExtras
): void {
  store.set(contractId, { ...extras })
}
