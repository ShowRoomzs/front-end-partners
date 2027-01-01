import type { BaseParams } from "@/common/types/page"
import type { GroupBuyStatus, GroupBuyTone } from "@/features/groupBuy/types"
import type { SanctionHoldView } from "@/features/suspension"

/*
  계약 관리(§25·§26) 타입 — 백엔드 `api/seller/contract/dto/*.java`·`domain/contract/type/*.java`와 1:1.
  서버가 내려주는 값을 그대로 쓰고, 화면 문구·색은 서버 `statusLabel`·`statusTone`을 따른다.
*/

/**
 * 상태 10종 — 3서피스 공통(§25-2). 「서명 진행중」을 쪼개지 않는다.
 * `TERMINATED`(해지)는 1021 기-05로 생겼다.
 */
export type ContractStatus =
  | "DRAFT"
  | "REVIEW_PENDING"
  | "REVIEW_REJECTED"
  | "SIGNING"
  | "CONCLUSION_PENDING"
  | "CONCLUDED"
  | "DECLINED"
  | "EXPIRED"
  | "CANCELED"
  | "TERMINATED"

/** 배지 색 — 서버가 상태별로 하나만 내린다(원칙 ③ 같은 상태는 같은 색) */
export type ContractStatusTone =
  | "NEUTRAL"
  | "INFO"
  | "WARNING"
  | "SUCCESS"
  | "DANGER"

/** 목록 탭 — 서버 `ContractTab`. 탭은 필터일 뿐, 응답 `status`는 9종 개별 값이다 */
export type ContractTab =
  | "ALL"
  | "DRAFT"
  | "REVIEW"
  | "SIGNING"
  | "CONCLUDED"
  | "CLOSED"

/**
 * `DEADLINE_ASC`(기한순)는 요청서 AK-21 — 아직 서버 `ContractSortType`에 없다. 요약의 `signatureRequiredCount`가
 * 내려올 때만 정렬 목록에 보인다(모르는 값을 보내면 400).
 */
export type ContractSortType = "CREATED_DESC" | "DEADLINE_ASC" | "START_AT_ASC"

/**
 * 지급 시점 — `CONTRACT_SIGNED`(계약 체결 후)는 12.10 결정(요청서 J-1)으로 생긴 4번째 값이다.
 * 서버 `FixedFeeTrigger`(main 5fe54620)에 있다.
 */
export type FixedFeeTrigger =
  | "CONTRACT_SIGNED"
  | "POST_REGISTERED"
  | "GROUP_BUY_ENDED"
  | "SETTLEMENT_COMPLETED"

export type SecondaryUsePeriodType = "FIXED" | "UNLIMITED"

export type WithholdingType = "WITHHOLDING_3_3" | "TAX_INVOICE"

export type ContractDocumentType =
  | "GENERATED_DRAFT"
  | "SIGNED_PDF"
  | "AUDIT_TRAIL"

export type ContractActorType = "SELLER" | "CREATOR" | "ADMIN" | "SYSTEM"

/** 이력 이벤트 — append-only. 서버가 값을 늘려도 화면이 죽지 않게 라벨 표는 기본값을 둔다 */
export type ContractEventType =
  | "CREATED"
  | "REVIEW_REQUESTED"
  | "REVIEW_REQUEST_CANCELED"
  | "REVIEW_APPROVED"
  | "REVIEW_REJECTED"
  | "SIGNATURE_SENT"
  | "BRAND_SIGNED"
  | "CREATOR_SIGNED"
  | "SIGNATURE_UPDATED"
  | "BOTH_SIGNED_CONFIRMED"
  | "ESTABLISHED"
  | "RESEND_REQUESTED"
  | "RESEND_HANDLED"
  | "CONTRACT_PDF_GENERATED"
  | "DOCUMENT_UPLOADED"
  | "DOCUMENT_DELETED"
  | "CONCLUDED"
  | "DECLINED"
  | "EXPIRED"
  | "CANCELED"
  | "FIXED_FEE_PAID"
  | "GROUP_BUY_CREATED"
  | "TERMINATION_REQUESTED"
  | "TERMINATION_REQUEST_WITHDRAWN"
  | "TERMINATION_REQUEST_REJECTED"
  | "TERMINATED"
  | "DRAFT_APPROVAL_RECORDED"
  | "DRAFT_SUBMITTED"
  | "DRAFT_REVISION_REQUESTED"
  | "DRAFT_DEEMED_APPROVED"
  | "DELETED"

/**
 * 하드 검증 위반의 종류(§25-6 절대 규칙).
 * REQUIRED = 미입력 → 문구 없이 [검토 요청]만 비활성 / RULE = 규칙 위반 → 해당 필드에 에러 문구
 */
export type ContractViolationKind = "REQUIRED" | "RULE"

export interface ContractViolation {
  code: string
  kind: ContractViolationKind
  /** 화면 필드 경로 — 항목 위반은 index를 포함한다(예: `items[0].groupBuyPrice`) */
  field: string | null
  message: string
}

/** 경고 W1~W6 — 막지 않고 검토 요청 확인 모달(C3)에 열거된다 */
export interface ContractWarning {
  code: string
  message: string
}

/** 행 클릭 시 진입 모드 — 서버가 판정한다(§26-1) */
export type ContractEntryMode = "EDIT" | "VIEW"

export interface ContractListItem {
  contractId: number
  /** 검토 요청 전에는 null */
  contractNumber: string | null
  /** 작성중이면 null — 서버는 (공구명 미입력) 같은 표시 문구를 지어내지 않는다 */
  title: string | null
  counterpartyName: string | null
  itemCount: number
  startAt: string | null
  endAt: string | null
  createdAt: string
  status: ContractStatus
  statusLabel: string
  statusTone: ContractStatusTone
  entryMode: ContractEntryMode
  /**
   * 정지 보류 보조 배지(1017 설계서 8-4 · 8-5) — 내 정지 경고 · 상대 사정 / 편집 불가 중립.
   * 없으면(undefined) 배지 없음.
   */
  sanctionHold?: SanctionHoldView | null
  /** 「다음 할 일」 판정(요청서 AK-21) — 아직 없다. 없으면 서명 진행중 행만 상세에서 읽는다 */
  deadline?: ContractListDeadline | null
  /** 위 판정의 새 서버 이름(back-end feat/add `ContractNextAction`) — 서비스가 `deadline`으로 옮긴다 */
  nextAction?: ContractListDeadline | null
  /** 처리 대기 중인 해지 요청이 있는가(AK-129) — 아직 없다. 있으면 원고료 안내보다 먼저 보인다 */
  terminationRequested?: boolean
}

/** 스튜디오 `CreatorContractListItem.Deadline`과 같은 모양 — 문구는 화면이 고른다 */
export interface ContractListDeadline {
  /** 내 서명을 마쳤으면 `MY_SIGNED` */
  type: string
  deadlineAt: string | null
  tone?: ContractStatusTone
}

export interface ContractListParams extends BaseParams {
  tab: ContractTab
  keyword: string
  /** 공구 기간이 걸치는 구간(yyyy-MM-dd). 비우면 조건 없음 */
  startDate: string
  endDate: string
  sort: ContractSortType
}

export interface ContractSummaryResponse {
  /** 키는 탭 코드 — 서버가 세지 않은 탭은 키가 없을 수 있다 */
  tabCounts: Partial<Record<ContractTab, number>>
  /** GNB 배지 — 검토 반려 + 「상대만 서명 완료」(B4c)만 센다 */
  actionRequiredCount: number
  /** 「내 서명이 필요한 계약 N건」(요청서 AK-21) — 아직 없다. 없으면 그 글을 그리지 않는다 */
  signatureRequiredCount?: number
  /** 위 값의 새 서버 이름(back-end feat/add) */
  mySignatureRequiredCount?: number
}

export interface ContractCounterpartyOption {
  creatorId: number
  showroomName: string
  connectionId: number
  profileImageUrl: string | null
}

export interface ContractProductOption {
  productId: number
  productName: string
  /** 현재 정가 — 계약 항목에는 이 값이 스냅샷으로 복사된다 */
  regularPrice: number
  thumbnailUrl: string | null
  /** 옵션 전량 — 상품을 고르면 이 목록이 옵션 행이 된다. 옵션은 최소 물량만 입력한다 */
  options: Array<ContractProductVariant>
}

/** 상품 옵션(variant) — 옵션 없는 상품도 이름 없는 1행이 있다 */
export interface ContractProductVariant {
  variantId: number
  /** 옵션 없는 상품은 null */
  variantName: string | null
  /** 옵션 정가(옵션가 포함). 옵션가 = 이 값 − 상품 정가 */
  regularPrice: number
  /** 현재 재고 — 참고값. 서버는 최소 물량 ≤ 재고를 판정하지 않는다 */
  stock: number
  isRepresentative: boolean
}

/** 「제안서에서 가져오기」(B1) 한 줄 — 수락 · 지금 연결된 상대의 보낸 건(`AcceptedProposal`) */
export interface ContractAcceptedProposal {
  proposalSendId: number
  title: string
  creatorId: number
  showroomName: string
  /** 수락한 시각 */
  acceptedAt: string
}

/** 작성 폼 드롭다운 선택지 — 연결됨 상대 전량 + 진열 상품 전량 + 수락한 제안 */
export interface ContractFormSourcesResponse {
  counterparties: Array<ContractCounterpartyOption>
  products: Array<ContractProductOption>
  /** 수락한 날이 가까운 순 · 없으면 빈 배열(줄째 숨김) */
  acceptedProposals?: Array<ContractAcceptedProposal>
}

/**
 * 「제안서에서 가져오기」 미리보기(`GET /seller/contracts/proposal-import?proposalSendId=`) —
 * `values`로 칸을 덮어쓰고 `proposalSendId`를 실어 PUT 한다. `values.version`은 비어 있다.
 */
export interface ContractProposalImportResponse {
  proposalSendId: number
  creatorId: number
  showroomName: string
  values: Omit<ContractUpdateRequest, "version"> & { version: number | null }
  /** 제안서에 적은 희망 공구 기간 글 — 날짜로 옮기지 않고 시작 일시 아래에 보인다(AK-69) */
  proposalPeriodText: string | null
  /** 지금 상품 상태로 돌린 하드 검증(빈 칸 REQUIRED는 빠진다) */
  violations: Array<ContractViolation>
}

export interface ContractClause {
  code: string
  /** 요약이 없는 조(정의 · 부칙 등)는 null — 작성 화면 요약 카드에서 뺀다 */
  summaryTitle: string | null
  summaryDescription: string | null
  /** 문안 미확정 조항은 null — 전문 모달은 값이 있는 조항만 그린다 */
  fullTitle: string | null
  fullBody: string | null
}

export interface ContractClausesResponse {
  clauseVersionId: number
  versionNumber: string
  effectiveDate: string
  clauses: Array<ContractClause>
}

export interface ContractCounterparty {
  creatorId: number | null
  showroomName: string | null
  /** 「스레드 열기」 딥링크의 출처 — 연결이 끊겼으면 null */
  connectionId: number | null
  /** 스레드 경유로 고정된 상대 — true면 변경할 수 없다(§25-5-1) */
  fixed: boolean
}

export interface ContractPeriod {
  startAt: string | null
  endAt: string | null
  /** 일수 — 시작·종료 일자 양끝 포함 */
  days: number | null
}

export interface ContractItem {
  contractItemId: number
  productId: number | null
  /** 상품명(스냅샷) */
  productName: string | null
  /** 정가(스냅샷) */
  regularPrice: number | null
  groupBuyPrice: number | null
  /** 리워드율(%) — 소수점 첫째 자리까지 */
  rewardRate: number | null
  /**
   * 상품(기본 옵션) 1개당 예상 리워드(원) — 공구가 × 리워드율, 1원 단위 버림(서버 파생값).
   * 옵션가가 있는 옵션은 `options[].unitReward`가 정산 · 계약서 PDF와 같은 값이다
   */
  unitReward: number | null
  /** 옵션별 최소 물량의 합계(파생값) — 옵션 중 하나라도 비어 있으면 null */
  minQuantity: number | null
  /** 옵션별 최소 물량 — 상품의 옵션 전량이 행이다(variant 순서) */
  options: Array<ContractItemOption>
}

export interface ContractItemOption {
  contractItemOptionId: number
  /** 상품 관리에서 옵션이 지워졌으면 null */
  variantId: number | null
  /** 옵션명(스냅샷) — 옵션 없는 상품은 null */
  variantName: string | null
  /** 옵션 정가(스냅샷) */
  regularPrice: number | null
  /** 옵션가 = 옵션 정가 − 상품 정가 */
  optionExtraPrice: number | null
  /** 옵션 판매가 = 공구가 + 옵션가. 공구가가 없으면 null */
  salePrice: number | null
  minQuantity: number | null
  /**
   * 옵션 1개당 예상 리워드(원) = ⌊옵션 판매가 × 리워드율 ÷ 100⌋ — 정산 · 계약서 PDF와 같은 계산.
   * 이 필드가 없던 응답이나 공구가 · 리워드율이 비어 있으면 null
   */
  unitReward?: number | null
}

export interface ContractFixedFee {
  amount: number | null
  trigger: FixedFeeTrigger | null
  triggerLabel: string | null
  /** 지급 시점 정의(툴팁 · 기-28) */
  triggerDescription?: string | null
  /** 지급 시점 뒤 N영업일 내에 지급 — null이면 [정책값 미정](화면은 「N영업일」) */
  paymentBusinessDays?: number | null
  noticeAgreedAt: string | null
  /** 지급 기한 · 지급 시점이 지난 날(yyyy-MM-dd · AK-130) — 아직 없다. 화면은 계산하지 않고 서버 날짜만 보여 준다 */
  paymentDueDate?: string | null
  paymentBaseDate?: string | null
  /** 지급 완료 기록 시각 — 브랜드가 [지급 완료 기록]을 누른 사실이지 입금 사실이 아니다 */
  paidAt: string | null
  /** 종결 3종이면 false → 화면이 「지급 의무 소멸」로 바뀐다 */
  obligationAlive: boolean
}

export interface ContractContent {
  feedCount: number | null
  reelsCount: number | null
  storyCount: number | null
  /** 게시 완료 기한(yyyy-MM-dd) */
  dueDate: string | null
  secondaryUseAllowed: boolean | null
  secondaryUsePeriodType: SecondaryUsePeriodType | null
  secondaryUseMonths: number | null
  /** 2차 활용 범위(제9조 · 200자) — 비어 있으면 계약서에 「따로 정하지 않음」 · 불허면 null */
  secondaryUseScope?: string | null
  brandPreReview: boolean | null
  note: string | null
  /*
    1220 새 칸(요청서 AC · 백엔드 계획 2-5 · V241) — 서버 `ContractDetailResponse.Content`.
    배포 전 계약은 null로 남고 검토 요청 때 필수다(POST_RETENTION_REQUIRED · SAMPLE_PROVIDED_REQUIRED).
  */
  /** 게시 유지 — 공구 종료 후 30 · 60 · 90일(계약서 제8조③) */
  postRetentionDays?: PostRetentionDays | null
  /** 샘플 제공 여부(계약서 제12조 · 「제공 안 함」이면 ①~④ 미적용) */
  sampleProvided?: boolean | null
  /** 샘플 구성 — 40자 · 비우면 「따로 정하지 않음」 */
  sampleComposition?: string | null
  /** 샘플 비용(원 · 배송비 포함) — 0 · null = 무료. 유료인데 안 적었으면 `sampleFeeType`이 PAID(AK-91) */
  sampleFee?: number | null
  sampleFeeType?: "FREE" | "PAID" | null
}

export type PostRetentionDays = 30 | 60 | 90

export interface ContractReview {
  /** 검토 요청 일시 — 리드타임 D+7 판정의 기준일 */
  requestedAt: string | null
  approvedAt: string | null
  rejectedAt: string | null
  /** 반려 사유 2단(§28-4) */
  rejectReason: { code: string; detail: string | null } | null
}

/** 서명 — 값은 전부 어드민이 모두싸인에서 옮겨 적은 것이다(§25-3) */
export interface ContractSignature {
  requestedAt: string | null
  /** 서명 기한 — 만료 판단의 유일한 기준 */
  deadlineAt: string | null
  brandSignedAt: string | null
  creatorSignedAt: string | null
  /** 기준 시각 — 화면 「N 기준」 */
  asOf: string | null
  /** 상대가 계약서를 열람했는지 — B7 「계약서 열람 기록 없음」 */
  counterpartyViewed: boolean
}

export interface ContractSettlement {
  platformFeeRate: number
  /** 자문 회신 전이라 항상 null — 0과 다르다 */
  pgFeeRate: number | null
  withholdingType: WithholdingType | null
  withholdingLabel: string | null
  /** 인플루언서 과세유형 — 아직 없다. 어드민 스레드와 같은 값을 쓸 것으로 본다. 비사업자 · 모름은 null */
  creatorTaxType?:
    | "GENERAL"
    | "SIMPLIFIED_INVOICE"
    | "SIMPLIFIED_RECEIPT"
    | null
}

/** 종결 — 거절·만료·취소·해지 공통. 진행 중이면 전부 null */
export interface ContractClosure {
  closedAt: string | null
  actorType: ContractActorType | null
  /** 만료는 사유가 없어 null */
  reasonCode: string | null
  reasonLabel: string | null
  memo: string | null
}

export interface ContractGroupBuy {
  groupBuyId: number | null
  groupBuyNumber?: string | null
  /** 공구 상태(AK-128) — 아직 없다. 없으면 공구 상세에서 읽는다 */
  status?: GroupBuyStatus
  statusLabel?: string
  statusTone?: GroupBuyTone
}

/** 사유 4종 — 공구 중단 요청과 같은 서버 `SuspensionReasonCode` */
export type ContractTerminationReasonCode =
  | "QUALITY_ISSUE"
  | "PRICE_TERMS_ERROR"
  | "NEGOTIATION_BROKEN"
  | "ETC"

export type ContractTerminationRequestStatus =
  | "PENDING"
  | "HANDLED"
  | "WITHDRAWN"
  | "LAPSED"

/**
 * 가장 최근 해지 요청(기-05) — 처리 대기면 B5r 「검토 중」(취소 불가 · Y-8), 해지(B9)면 「사유 구분 · 메모」.
 * WITHDRAWN은 12.05 철회 기능으로 생긴 옛 값이다.
 */
export interface ContractTerminationRequest {
  requestId: number
  status: ContractTerminationRequestStatus
  statusLabel: string
  reasonCode: ContractTerminationReasonCode
  reasonLabel: string
  memo: string | null
  requestedAt: string
  closedAt: string | null
}

/** 초안 승인 기록 1건(기-30) — 브랜드 사전 검수 · 기록 전용 */
export interface ContractDraftApproval {
  approvalId: number
  /** 대상 — 「릴스 1차 초안」 */
  title: string
  approvedAt: string
  /** 승인자 — 브랜드명 */
  approvedByName: string
  /** 출처 — 「연결·소통 스레드에서 확인한 초안」 */
  sourceLabel: string
  threadMessageId: number | null
  note: string | null
}

export interface ContractDocument {
  type: ContractDocumentType
  typeLabel: string
  downloadUrl: string
}

/** 버튼 노출 판정 — 서버가 내려준다. FE는 이 값 외의 근거로 버튼을 그리지 않는다 */
export interface ContractPermissions {
  canEdit: boolean
  canDelete: boolean
  /** 상태상 허용 여부만 — 필수 미입력 비활성은 폼·validate가 판정한다 */
  canRequestReview: boolean
  canCancelRequest: boolean
  canRequestResend: boolean
  /** [지급 완료 기록]은 12.10에 없어졌다(시안 rev.14 · 요청서 J-6) — 서버가 내려도 쓰지 않는다 */
  canRecordPayment: boolean
  canDuplicate: boolean
  /** [해지 요청](B5) — 없으면 버튼을 그리지 않는다. 철회(canWithdrawTermination)는 Y-8로 없어져 읽지 않는다 */
  canRequestTermination?: boolean
  canRecordDraftApproval?: boolean
  /** 정지로 막힌 버튼의 안내 — 있으면 위 값이 false여도 버튼은 끈 채로 둔다(숨기지 않는다) */
  suspensionBlockedMessage?: string | null
}

export interface ContractHistoryEntry {
  eventType: ContractEventType
  actorType: ContractActorType
  /** 브랜드명·쇼룸명 스냅샷 — 운영자 주체는 null(파트너센터는 「어드민」으로 익명 표기) */
  actorDisplayName: string | null
  detail: string | null
  occurredAt: string
}

/**
 * 상세 — 화면 14종(B2a·B3c·B3d·B4·B4a·B4b·B4c·B5·B5a·B5b·B6·B7·B8·B9)이 이 응답 하나를 쓴다.
 * 끝의 선택 필드는 1017 · 1021에서 늘어난 것이다 — 없으면 그 블록을 숨긴다.
 */
export interface ContractDetailResponse {
  contractId: number
  contractNumber: string | null
  title: string | null
  status: ContractStatus
  statusLabel: string
  statusTone: ContractStatusTone
  /** 낙관적 락 버전 — 임시저장(PUT)에 그대로 되돌려 보낸다 */
  version: number
  /** 재작성 출처 계약 ID */
  sourceContractId: number | null
  /** 브랜드의 마지막 임시저장 시각 — 한 번도 저장하지 않았으면 null */
  updatedAt: string | null
  /** 체결 시각 — 체결완료가 아니면 null(closure는 종결 3종 전용) */
  concludedAt: string | null
  counterparty: ContractCounterparty
  period: ContractPeriod
  items: Array<ContractItem>
  fixedFee: ContractFixedFee
  content: ContractContent
  review: ContractReview
  signature: ContractSignature
  settlement: ContractSettlement
  closure: ContractClosure
  groupBuy: ContractGroupBuy
  documents: Array<ContractDocument>
  permissions: ContractPermissions
  history: Array<ContractHistoryEntry>
  /** 계약 성립 = 양측 서명 완료 시각(기-05). concludedAt은 운영자의 공구 생성 처리 시각 */
  establishedAt?: string | null
  terminationRequest?: ContractTerminationRequest | null
  draftApprovals?: Array<ContractDraftApproval>
  /** 정지 보류 보조 배지 — 목록과 같다(없으면 배지 없음) */
  sanctionHold?: SanctionHoldView | null
  /** 서명 기한이 멈춰 있는가 — 서명 진행중 ∧ 당사자 정지 보류(해제 후 남은 기한부터) */
  signatureDeadlinePaused?: boolean
  /**
   * 목록 기준 이전 · 다음 계약(서버 5d6789ec · 통합 요청 D3) — 상세 조회에 목록 조건을 함께 보냈을 때만 채운다.
   * 조건이 없거나 현재 계약이 조건에 맞지 않으면 둘 다 null. 옛 서버는 필드가 없다(undefined)
   */
  navigation?: ContractDetailNavigation | null
}

export interface ContractDetailNavigation {
  prevContractId: number | null
  nextContractId: number | null
}

/** 상세 조회에 함께 보내는 목록 조건 — 서버가 같은 조건 · 정렬로 이전 · 다음을 고른다 */
export interface ContractDetailNavParams {
  tab?: ContractTab
  keyword?: string
  startDate?: string
  endDate?: string
  sort?: ContractSortType
}

export interface ContractTerminationRequestBody {
  reasonCode: ContractTerminationReasonCode
  /** ETC면 필수 · 1000자 — 인플루언서 · 운영자에게 그대로 전달된다 */
  memo: string | null
}

export interface ContractCreateRequest {
  /** 스레드 경유 진입일 때만 — 보내면 상대가 고정된다 */
  creatorId?: number
  connectionId?: number
  /** 대화방 [이 조건으로 계약 작성](04 A14) — 수락한 보낸 건. 상대를 그 인플루언서로 고정하고 제안서 값으로 채운다 */
  proposalSendId?: number
}

export interface ContractCreateResponse {
  contractId: number
  version: number
}

export interface ContractUpdateItemRequest {
  /** 기존 행은 상세로 받은 ID를 그대로 돌려보낸다. 새 행이면 null */
  contractItemId: number | null
  productId: number | null
  groupBuyPrice: number | null
  rewardRate: number | null
  /**
   * 옵션별 최소 물량 — 상품의 옵션 전량. 상품 단위 최소 물량은 받지 않는다(옵션 합계의 파생값).
   * 보내지 않은 옵션은 수량 null로 저장되고, 상품의 옵션이 아닌 variantId는 400이다.
   */
  options: Array<{ variantId: number; minQuantity: number | null }>
}

/** 임시저장 — 전체 교체(PUT). 형식만 검사되고 필수 판정은 검토 요청 시점에 한다 */
export interface ContractUpdateRequest {
  version: number
  creatorId: number | null
  title: string | null
  groupBuyStartAt: string | null
  groupBuyEndAt: string | null
  fixedFeeAmount: number | null
  fixedFeeTrigger: FixedFeeTrigger | null
  fixedFeeNoticeAgreed: boolean | null
  contentFeedCount: number | null
  contentReelsCount: number | null
  contentStoryCount: number | null
  contentDueDate: string | null
  secondaryUseAllowed: boolean | null
  secondaryUsePeriodType: SecondaryUsePeriodType | null
  secondaryUseMonths: number | null
  brandPreReview: boolean | null
  note: string | null
  items: Array<ContractUpdateItemRequest>
  /** 1220 새 칸 — 임시저장은 비워 둘 수 있고 검토 요청 때 서버 필수(`ContractUpdateRequest`) */
  postRetentionDays: PostRetentionDays | null
  sampleProvided: boolean | null
  sampleComposition: string | null
  /** 샘플을 주지 않으면 null */
  sampleFeeType: "FREE" | "PAID" | null
  /** 샘플 비용(원 · 배송비 포함 · AK-92) — 유료면 1원 이상 · 아직 안 적었으면 null */
  sampleFee: number | null
  /** 2차 활용 범위(200자) — 비우면 「따로 정하지 않음」 · 2차 활용 불허면 null */
  secondaryUseScope: string | null
  /** 「제안서에서 가져오기」로 채운 저장이면 그 보낸 건 — 근거로 남는다(같은 상대의 수락한 건만) */
  proposalSendId?: number | null
}

export interface ContractReviewRequestRequest {
  /** 모달에서 확인한 경고 코드 — 서버 판정과 다르면 409 */
  acknowledgedWarnings: Array<string>
}

export interface ContractValidationResponse {
  canSubmit: boolean
  hardViolations: Array<ContractViolation>
  warnings: Array<ContractWarning>
}

/** 검토 요청 400 — 기존 ErrorResponse(code·message)에 hardViolations만 더한 모양 */
export interface ContractValidationErrorBody {
  code: "CONTRACT_VALIDATION_FAILED"
  message: string
  hardViolations: Array<ContractViolation>
}

export interface ContractDuplicateResponse {
  contractId: number
  sourceContractId: number
  /** 복사 직후 재검증 결과 — 위반 행을 표시하는 데 쓴다 */
  validation: ContractValidationResponse
}

export interface ContractResendRequestResponse {
  resendRequestId: number
  requestedAt: string
  /** 이미 접수돼 있던 미처리 요청을 그대로 돌려준 것인지 */
  alreadyRequested: boolean
}

export interface ContractDocumentDownloadResponse {
  documentType: ContractDocumentType
  documentTypeLabel: string
  downloadUrl: string
  originalName: string | null
  sizeBytes: number | null
  contentType: string | null
  uploadedAt: string
}
