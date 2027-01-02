import {
  DELETE_BLOCKED_GROUP_BUY_STATUSES,
  PRODUCT_HIDE_REASON_LABELS,
} from "@/features/productManagement/constants/params"
import type {
  ProductDisplayStatus,
  ProductGroupBuyStatus,
  ProductHideReasonType,
} from "@/features/productManagement/services/productService"

/**
 * 수정 폼의 동작은 **진열 상태 × 공구 진행 여부** 두 축으로만 결정된다(§11-13).
 * 옵션 그룹 사용 여부는 권한과 무관하며 표 형태만 바꾼다.
 *
 * 세 규칙의 판단 축이 서로 다르다는 점이 이 화면에서 가장 틀리기 쉬운 부분이다:
 *   - 잠금        = 진열 상태 + 공구 진행 여부
 *   - 삭제 차단   = 공구 상태만 (진열 상태 무관)
 *   - 재검토 전환 = 미진열 사유만
 * 조합에 따라 "수정은 되는데 삭제는 안 되는" 경우가 실제로 존재한다.
 */

/**
 * 진행중 공구 잠금 — **"진열 AND 진행중"일 때 단 하나**.
 *
 * ⚠️ "미진열이면 해제"가 아니라 **"진열이 아니면 해제"**로 계산해야 한다.
 * 그래야 재검토 대기·미진열(요청)까지 정확히 잠금 해제된다(§11-9).
 * 소비자에게 노출되지 않는 상태는 공구·계약 내용과 어긋날 위험이 없기 때문이다.
 */
export function isProductLocked(
  displayStatus: ProductDisplayStatus | undefined,
  groupBuyStatus: ProductGroupBuyStatus | undefined
): boolean {
  return displayStatus === "DISPLAY" && groupBuyStatus === "IN_PROGRESS"
}

/**
 * 삭제 차단 여부 — **공구 상태만으로** 판단한다(§11-10).
 * 진열 상태와 무관하다. 재검토 대기 상품이 삭제 안 되는 이유도
 * "재검토 대기라서"가 아니라 "공구가 진행중이라서"다. 서버가 `deletable`을 주면 그 값을 따른다.
 */
export function isDeleteBlocked(
  groupBuyStatus: ProductGroupBuyStatus | undefined,
  deletable?: boolean | null
): boolean {
  if (deletable != null) {
    return !deletable
  }
  if (!groupBuyStatus) {
    return false
  }
  return DELETE_BLOCKED_GROUP_BUY_STATUSES.includes(groupBuyStatus)
}

/**
 * 카테고리 · 고시 양식 잠금 — 공구에 연결된 동안(준비중 · 준비완료 · 진행중), 진열 여부와 관계없이(04 rev.33 ④ · 12.15 P5).
 * 고시 칸에 적은 내용은 옛 잠금 규칙(isProductLocked) 그대로다.
 */
export function isCategoryLocked(
  groupBuyStatus: ProductGroupBuyStatus | undefined
): boolean {
  return isDeleteBlocked(groupBuyStatus)
}

/**
 * 저장 뒤 토스트에 「운영팀이 다시 검토해요」를 붙이는지 — 미진열(운영팀 사유) · 재검토 대기(04 rev.35 1-03)
 */
export function willBeReviewedAgain(
  displayStatus: ProductDisplayStatus | undefined,
  hideReasonType: ProductHideReasonType | undefined
): boolean {
  return (
    displayStatus === "PENDING_REVIEW" ||
    willTransitionToPendingReview(displayStatus, hideReasonType)
  )
}

/**
 * 저장 시 재검토 대기로 전환되는지 — **미진열 사유만으로** 판단한다(§12-5).
 * 브랜드 요청으로 인한 미진열은 정보 오류가 아니므로 운영자 재검수가 불필요하다.
 */
export function willTransitionToPendingReview(
  displayStatus: ProductDisplayStatus | undefined,
  hideReasonType: ProductHideReasonType | undefined
): boolean {
  if (displayStatus !== "HIDDEN" && displayStatus !== "HIDE_REQUEST") {
    return false
  }
  return hideReasonType !== "BRAND_REQUEST"
}

/**
 * 시안이 정의한 7경우(§11-13). 상태 설명·저장 안내가 모두 이 값에서 갈린다.
 *
 * 경우별로 문구가 미묘하게 다르다 — 특히 공구 진행 여부에 따라
 * "진행중 공구에 연결되어 있지만…"이라는 문맥이 붙고 안 붙고가 갈린다.
 * 그래서 상태 조합을 먼저 하나의 경우 번호로 좁힌 뒤 문구를 고른다.
 */
export type ProductEditCase = 1 | 2 | 3 | 4 | 5 | 6 | 7

export function getProductEditCase(
  displayStatus: ProductDisplayStatus | undefined,
  groupBuyStatus: ProductGroupBuyStatus | undefined,
  hideReasonType: ProductHideReasonType | undefined
): ProductEditCase | null {
  if (!displayStatus) {
    return null
  }

  const isGroupBuyRunning = groupBuyStatus === "IN_PROGRESS"

  // 경우 7 — 재검토 대기는 공구 상태와 무관하게 하나로 묶인다
  if (displayStatus === "PENDING_REVIEW") {
    return 7
  }

  /*
    진열 여부를 사유보다 **먼저** 본다.
    다시 진열된 뒤에도 hideReasonType이 남아 있으면(서버가 지우지 못한 경우 등)
    사유부터 검사할 때 진열 중인 상품이 "미진열(요청)"로 잘못 분류된다.
  */
  if (displayStatus === "DISPLAY") {
    return isGroupBuyRunning ? 2 : 1
  }

  /*
    "미진열"과 "미진열(요청)"은 진열 상태값으로는 같은 미진열이고
    차이는 사유뿐이다(rev.31). HIDDEN + 브랜드요청도 요청 계열로 본다.
  */
  const isBrandRequested =
    displayStatus === "HIDE_REQUEST" || hideReasonType === "BRAND_REQUEST"

  if (isBrandRequested) {
    return isGroupBuyRunning ? 6 : 5
  }

  // 남은 건 미진열(그 외 사유)
  return isGroupBuyRunning ? 4 : 3
}

/**
 * 오른쪽 「상태」 카드 설명(§11-13 표 · 시안 04 `.st-desc`). `**` 안은 굵게.
 * 진열 중(경우 1 · 2)에는 판매를 멈추고 싶을 때 가는 곳을 적는다(AK-49 ④).
 */
export const CASE_DESCRIPTIONS: Record<ProductEditCase, string> = {
  1: "판매를 멈추려면 **연결·소통의 SHOWROOMZ 운영팀 스레드**에서 요청해 주세요.",
  2: "**판매 중인 공구에 연결된 진열 상품이에요.** 정보를 바꾸면 진행 중인 공구·계약 내용과 어긋날 수 있어 **재고 수량을 뺀 모든 항목이 잠겨요.** 옵션 그룹·항목·옵션가·대표 옵션도 바꿀 수 없어요. 판매를 멈추려면 **연결·소통의 SHOWROOMZ 운영팀 스레드**에서 요청해 주세요.",
  3: "**미진열 상태예요.** 소비자에게 보이지 않아 전체 항목을 수정할 수 있어요. 저장하면 **재검토 대기** 상태로 바뀌고, 운영팀 검토 후 다시 진열돼요.",
  4: "판매 중인 공구에 연결되어 있지만 **미진열 상태라** 소비자에게 보이지 않아 **카테고리 · 고시 양식을 뺀 전체 항목을 수정**할 수 있어요. 저장하면 **재검토 대기** 상태로 바뀌어요.",
  5: "**브랜드 요청으로 미진열 처리된 상품이에요.** 전체 항목을 수정할 수 있고, 저장해도 **재검토 대기로 바뀌지 않아요.** 다시 진열하려면 **연결·소통의 SHOWROOMZ 운영팀 스레드**에서 진열을 요청해 주세요.",
  6: "판매 중인 공구에 연결되어 있지만 **브랜드 요청으로 미진열 처리**돼 소비자에게 보이지 않아요. 카테고리 · 고시 양식을 뺀 전체 항목을 수정할 수 있고, 저장해도 재검토 대기로 바뀌지 않아요. 다시 진열하려면 **연결·소통의 SHOWROOMZ 운영팀 스레드**에서 진열을 요청해 주세요.",
  7: "상품 정보 수정 내용이 **운영팀 재검토 대기** 중이에요. 검토가 완료될 때까지 소비자에게 보이지 않고, **검토 중에도 계속 수정**할 수 있어요.",
}

/** 아래 고정 줄의 한 줄 안내 — 저장을 누르면 무슨 일이 생기는지. `**` 안은 굵게. */
export const CASE_SAVE_HINTS: Record<ProductEditCase, string> = {
  1: "수정한 내용은 **[저장]**을 눌러야 반영돼요",
  2: "저장해도 **재고 수량만** 반영돼요",
  3: "저장하면 **재검토 대기** 상태로 바뀌어요 · 운영팀 검토 후 다시 진열",
  4: "저장하면 **재검토 대기** 상태로 바뀌어요 · 운영팀 검토 후 다시 진열",
  5: "저장해도 **재검토 대기로 바뀌지 않아요** · 다시 진열은 연결·소통 운영팀 스레드에서 요청",
  6: "저장해도 **재검토 대기로 바뀌지 않아요** · 다시 진열은 연결·소통 운영팀 스레드에서 요청",
  7: "이미 재검토 대기 상태예요 · 저장하면 운영팀이 새로 저장한 내용으로 검토해요",
}

/** 미진열 사유 패널에 쓸 라벨. 알 수 없는 코드는 코드 그대로 보여준다. */
export function getHideReasonLabel(reasonType: string): string {
  return PRODUCT_HIDE_REASON_LABELS[reasonType] ?? reasonType
}
