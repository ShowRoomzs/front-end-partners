import type { HomeGuideStepState } from "@/features/home/types"

/**
 * DEV 전용 — 서버가 X-2 단계 안 상태를 내리기 전, 「기다리는 중 · 3단계」(H3b)를 볼 수 있게 채우는 값.
 * `import.meta.env.DEV` 분기 안에서만 읽어 배포본 번들에는 들어가지 않는다.
 */
export const DEV_GUIDE_STEP_STATE: HomeGuideStepState = {
  connection: { pendingRequestCount: 1 },
}
