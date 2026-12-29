import type { GuideStepKey } from "@/features/home/types"

/*
  첫 공구 가이드(16 홈 rev.11 H3 ~ H3g · 12.13 대표 확정 X) — 단계 판정은 서버(`guide.steps`), 문구는 FE.
  5단계(브랜드 정보 → 상품 등록 → 인플루언서 연결 → 계약 · 서명 → 공구 오픈) · 「주문 처리 · 정산」 단계는 없앴다(X-1).
  상품은 등록하면 바로 진열된다 — 운영팀 검토 · 모두싸인 · 수수료 문구는 두지 않는다(X-3).
  카드 위 색 면 = 「지금 할 일」(파란 면 · 주 버튼) · 「기다리는 중」(회색 면 · 보조 버튼) · 「다시 할 일」(경고 면).
*/

export const GUIDE_STEP_ORDER: Array<GuideStepKey> = [
  "BRAND_INFO",
  "PRODUCT",
  "CONNECTION",
  "CONTRACT",
  "OPEN",
]

export const GUIDE_STEP_COUNT = GUIDE_STEP_ORDER.length

export const GUIDE_STEP_LABEL: Record<GuideStepKey, string> = {
  BRAND_INFO: "브랜드 정보",
  PRODUCT: "상품 등록",
  CONNECTION: "인플루언서 연결",
  CONTRACT: "계약 · 서명",
  OPEN: "공구 오픈",
}

export type GuideAction =
  | "BASIC_INFO"
  | "PRODUCT_REGISTER"
  | "CONNECTION_REQUEST"
  | "SENT_REQUESTS"
  | "CONTRACT_CREATE"
  | "CONTRACT_VIEW"
  | "GROUP_BUY_VIEW"

/** 색 면 — 할 일(파랑) · 기다리는 중(회색) · 다시 할 일(경고) */
export type GuideTone = "todo" | "wait" | "redo"

/**
 * 단계 안 모습(H3 ~ H3g). 단계 키 하나에 여러 모습이 있다 — 계약은 작성 · 검토 · 반려 · 서명 · 상대 서명.
 */
export type GuideScene =
  | "BRAND_INFO"
  | "PRODUCT"
  | "CONNECTION_TODO"
  | "CONNECTION_WAIT"
  | "CONTRACT_TODO"
  | "CONTRACT_REVIEW"
  | "CONTRACT_REJECTED"
  | "CONTRACT_MY_SIGN"
  | "CONTRACT_THEIR_SIGN"
  | "CONTRACT_SIGNING"
  | "CONTRACT_CONCLUDING"
  | "OPEN_WAIT"

export interface GuideSceneCopy {
  step: GuideStepKey
  tone: GuideTone
  /** `{creator}` = 가장 최근 연결된 쇼룸 이름 · `{openAt}` = 첫 공구 오픈 일시 */
  title: string
  /** `{count}` = 보낸 요청 수 · `{signDue}` = 서명 기한 — `**굵게**` */
  description: string
  button: { label: string; action: GuideAction }
}

export const GUIDE_SCENES: Record<GuideScene, GuideSceneCopy> = {
  BRAND_INFO: {
    step: "BRAND_INFO",
    tone: "todo",
    title: "브랜드 정보를 확인하세요",
    description:
      "사업자 정보 · 배송·반품 정책 · 정산 계좌가 주문과 정산에 쓰여요.",
    button: { label: "기본정보 관리", action: "BASIC_INFO" },
  },
  PRODUCT: {
    step: "PRODUCT",
    tone: "todo",
    title: "공구에 올릴 상품을 등록하세요",
    description: "등록하면 바로 진열되고 계약에 넣을 수 있어요.",
    button: { label: "상품 등록", action: "PRODUCT_REGISTER" },
  },
  CONNECTION_TODO: {
    step: "CONNECTION",
    tone: "todo",
    title: "인플루언서에게 연결을 요청하세요",
    description: "수락하면 계약을 작성할 수 있어요.",
    button: { label: "연결 요청", action: "CONNECTION_REQUEST" },
  },
  CONNECTION_WAIT: {
    step: "CONNECTION",
    tone: "wait",
    title: "인플루언서의 수락을 기다리고 있어요",
    description: "보낸 요청 **{count}건**",
    button: { label: "보낸 요청 보기", action: "SENT_REQUESTS" },
  },
  CONTRACT_TODO: {
    step: "CONTRACT",
    tone: "todo",
    title: "{creator}와 계약을 작성하세요",
    description: "작성하면 운영팀 검토 뒤 서명으로 넘어가요.",
    button: { label: "계약 작성", action: "CONTRACT_CREATE" },
  },
  CONTRACT_REVIEW: {
    step: "CONTRACT",
    tone: "wait",
    title: "운영팀이 계약을 검토하고 있어요",
    description: "통과하면 서명 안내가 메일 · 문자로 가요.",
    button: { label: "계약 보기", action: "CONTRACT_VIEW" },
  },
  CONTRACT_REJECTED: {
    step: "CONTRACT",
    tone: "redo",
    title: "계약이 반려됐어요",
    description: "반려 사유를 확인하고 고쳐서 다시 검토를 요청해 주세요.",
    button: { label: "반려 사유 보기", action: "CONTRACT_VIEW" },
  },
  CONTRACT_MY_SIGN: {
    step: "CONTRACT",
    tone: "todo",
    title: "계약서에 서명하세요",
    description: "서명 기한 **{signDue}**",
    button: { label: "계약 보기", action: "CONTRACT_VIEW" },
  },
  CONTRACT_THEIR_SIGN: {
    step: "CONTRACT",
    tone: "wait",
    title: "인플루언서 서명을 기다리고 있어요",
    description: "서명이 완료되면 공구가 만들어져요.",
    button: { label: "계약 보기", action: "CONTRACT_VIEW" },
  },
  /** 서명 대기인데 브랜드가 서명했는지 모를 때(서버 X-2 전) — 시안에 없는 모습이라 H3e 틀에 문구만 맞췄다 */
  CONTRACT_SIGNING: {
    step: "CONTRACT",
    tone: "todo",
    title: "계약서에 서명하세요",
    description: "브랜드와 인플루언서가 모두 서명하면 공구가 만들어져요.",
    button: { label: "계약 보기", action: "CONTRACT_VIEW" },
  },
  CONTRACT_CONCLUDING: {
    step: "CONTRACT",
    tone: "wait",
    title: "공구가 만들어지기를 기다리고 있어요",
    description:
      "서명이 모두 완료됐어요. 운영팀이 계약 확인을 마치면 공구가 만들어져요.",
    button: { label: "계약 보기", action: "CONTRACT_VIEW" },
  },
  OPEN_WAIT: {
    step: "OPEN",
    tone: "wait",
    title: "{openAt}에 첫 공구가 열려요",
    description: "인플루언서 게시물이 승인되면 이 시각에 자동으로 열려요.",
    button: { label: "공구 보기", action: "GROUP_BUY_VIEW" },
  },
}

/** 머리말 — 「지금 할 일 · N단계」 · 「기다리는 중 · N단계」 · 「다시 할 일 · N단계」 */
export const GUIDE_TONE_TAG: Record<GuideTone, string> = {
  todo: "지금 할 일",
  wait: "기다리는 중",
  redo: "다시 할 일",
}

/** 오픈 일시를 모를 때(서버 X-2 전 · 오픈 예정 목록에 없음) 5단계 제목 */
export const GUIDE_OPEN_FALLBACK_TITLE = "첫 공구가 열리기를 기다리고 있어요"
/** 서명 기한을 모를 때 4단계 내 서명 설명 */
export const GUIDE_SIGN_DUE_FALLBACK = "서명 기한 안에 서명해 주세요."
