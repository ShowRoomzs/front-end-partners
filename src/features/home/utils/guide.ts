import {
  GUIDE_OPEN_FALLBACK_TITLE,
  GUIDE_SCENES,
  GUIDE_SIGN_DUE_FALLBACK,
  GUIDE_STEP_ORDER,
  type GuideScene,
  type GuideSceneCopy,
} from "@/features/home/constants/guide"
import { DEV_GUIDE_STEP_STATE } from "@/features/home/constants/guide.devMock"
import type {
  GuideStepKey,
  HomeCalendarDeadline,
  HomeGuideStepState,
  SellerHome,
} from "@/features/home/types"
import {
  formatMonthDayWeekday,
  formatMonthDayWeekdayTime,
} from "@/features/home/utils/format"

export interface ResolvedGuide {
  steps: Array<{ key: GuideStepKey; done: boolean }>
  /** 다섯 단계 중 끝난 수 */
  completed: number
  /** 지금 단계(0부터) */
  currentIndex: number
  scene: GuideScene
  copy: GuideSceneCopy
  /** 자리표시를 채운 제목 · 설명(`**굵게**`는 남김) */
  title: string
  description: string
  /** [계약 보기] · [공구 보기] 대상 — 모르면 목록으로 */
  contractId: number | null
  groupBuyId: number | null
}

/** 「가장 앞선」 계약 — 체결에 가까운 순 */
const CONTRACT_RANK: Record<string, number> = {
  CONCLUSION_PENDING: 4,
  SIGNING: 3,
  REVIEW_PENDING: 2,
  REVIEW_REJECTED: 1,
}

/**
 * X-2 단계 안 상태 — 서버 값이 오면 그대로, 없으면 DEV에서만 목업(배포본은 null → 「할 일」 모습).
 * `import.meta.env.DEV`가 false로 접히면 목업 import는 번들에서 빠진다.
 */
function stepStateOf(home: SellerHome): HomeGuideStepState | null {
  if (home.guide.stepState) return home.guide.stepState
  return import.meta.env.DEV ? DEV_GUIDE_STEP_STATE : null
}

/**
 * 첫 공구 가이드의 지금 모습(H3 ~ H3g)을 정한다.
 * 단계 완료는 서버 `guide.steps`(6단계면 ORDERS는 버림). 단계 안 상태는 X-2가 오면 그것을,
 * 없으면 홈 응답의 계약 진행 · 오픈 예정 · 처리 대기 · 달력 기한에서 읽을 수 있는 만큼만 쓴다(가짜 값 없음).
 *
 * @param deadlines 공구 일정 달력(이번 달)의 기한 — 서명 기한(SIGN_DUE · 날짜만)을 여기서 읽는다
 */
export function resolveGuide(
  home: SellerHome,
  deadlines: Array<HomeCalendarDeadline> = []
): ResolvedGuide {
  const { guide } = home
  const steps = GUIDE_STEP_ORDER.map(key => ({
    key,
    done: guide.steps.find(step => step.key === key)?.done ?? false,
  }))
  const completed = steps.filter(step => step.done).length
  const firstOpen = steps.findIndex(step => !step.done)
  const currentIndex = firstOpen < 0 ? steps.length - 1 : firstOpen
  const current = steps[currentIndex].key
  const state = stepStateOf(home)

  let scene: GuideScene = "PRODUCT"
  let contractId: number | null = null
  let groupBuyId: number | null = null
  let count = 0
  let signDue: string | null = null
  let openAt: string | null = null

  switch (current) {
    case "BRAND_INFO":
      scene = "BRAND_INFO"
      break
    case "PRODUCT":
      scene = "PRODUCT"
      break
    case "CONNECTION": {
      count = state?.connection?.pendingRequestCount ?? 0
      scene = count > 0 ? "CONNECTION_WAIT" : "CONNECTION_TODO"
      break
    }
    case "CONTRACT": {
      const fromServer = state?.contract
      if (fromServer) {
        contractId = fromServer.contractId
        signDue = fromServer.signDueAt
          ? formatMonthDayWeekdayTime(fromServer.signDueAt)
          : null
        scene = contractScene(fromServer.status, fromServer.brandSigned)
        break
      }
      // X-2 전 — 체결 전 계약 목록에서 가장 앞선 것
      const row = [...home.contractsInProgress.items].sort(
        (a, b) =>
          (CONTRACT_RANK[b.status] ?? 0) - (CONTRACT_RANK[a.status] ?? 0)
      )[0]
      if (!row) {
        scene = "CONTRACT_TODO"
        break
      }
      contractId = row.contractId
      // 서명 기한은 달력 기한(날짜만 · KST)에 있다
      const due = deadlines.find(
        d => d.kind === "SIGN_DUE" && d.targetId === row.contractId
      )
      if (due) signDue = formatMonthDayWeekday(due.date)
      scene =
        row.status === "SIGNING"
          ? // 「상대만 서명」 건이 있으면 내 차례가 확실하다 · 아니면 누가 남았는지 모른다
            home.pendingTasks.contract.mySignatureNeeded > 0
            ? "CONTRACT_MY_SIGN"
            : "CONTRACT_SIGNING"
          : contractScene(row.status, false)
      break
    }
    case "OPEN": {
      const open = state?.open ?? home.upcomingGroupBuys.items[0] ?? null
      if (open) {
        groupBuyId = open.groupBuyId
        openAt = open.startAt
      }
      scene = "OPEN_WAIT"
      break
    }
  }

  const copy = GUIDE_SCENES[scene]
  const title = copy.title
    .replace("{creator}", guide.connectedCreatorName ?? "인플루언서")
    .replace(
      "{openAt}",
      openAt ? formatMonthDayWeekdayTime(openAt) : "{openAt}"
    )
  const description = copy.description
    .replace("{count}", String(count))
    .replace("{signDue}", signDue ?? "{signDue}")

  return {
    steps,
    completed,
    currentIndex,
    scene,
    copy,
    // 오픈 일시 · 서명 기한을 모르면 자리표시 대신 일반 문장
    title: title.includes("{openAt}") ? GUIDE_OPEN_FALLBACK_TITLE : title,
    description: description.includes("{signDue}")
      ? GUIDE_SIGN_DUE_FALLBACK
      : description,
    contractId,
    groupBuyId,
  }
}

function contractScene(status: string, brandSigned: boolean): GuideScene {
  switch (status) {
    case "REVIEW_PENDING":
      return "CONTRACT_REVIEW"
    case "REVIEW_REJECTED":
      return "CONTRACT_REJECTED"
    case "SIGNING":
      return brandSigned ? "CONTRACT_THEIR_SIGN" : "CONTRACT_MY_SIGN"
    case "CONCLUSION_PENDING":
      return "CONTRACT_CONCLUDING"
    default:
      return "CONTRACT_TODO"
  }
}
