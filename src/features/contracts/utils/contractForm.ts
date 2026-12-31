import {
  DEFAULT_POST_RETENTION_DAYS,
  FIXED_FEE_MAX,
  MAX_CONTRACT_ITEMS,
  PRICE_UNIT,
  TITLE_MIN_LENGTH,
  WARNING_DISCOUNT_RATE,
  WARNING_FIXED_FEE,
  WARNING_PERIOD_DAYS,
  WARNING_REWARD_RATE,
  WARNING_START_AFTER_DAYS,
} from "@/features/contracts/constants/rules"
import {
  isRewardOver,
  savedReward,
  type RewardOption,
} from "@/common/utils/unitRewardInput"
import type {
  ContractDetailResponse,
  ContractProductOption,
  ContractProposalImportResponse,
  ContractUpdateRequest,
  ContractViolation,
  FixedFeeTrigger,
  PostRetentionDays,
  SecondaryUsePeriodType,
} from "@/features/contracts/types"
import {
  fromServerDateTime,
  inclusiveDays,
  toServerDateTime,
} from "@/features/contracts/utils/datetime"
import dayjs, { type Dayjs } from "dayjs"

/*
  작성 폼의 값 — 서버 상세(읽기)와 임시저장 요청(쓰기) 사이의 편집용 형태.
  react-hook-form을 쓰지 않는 이유: 항목 배열의 파생값(정가·예상 리워드), 「상품을 바꾸면
  그 행이 초기화된다」 규칙, 섹션 단위 변경 비교(C6 문구)가 전부 값 계산이라 리듀서가 더 곧다.
*/

export interface ContractItemValues {
  /** React key — 서버 ID가 없는 새 행도 안정적으로 식별한다 */
  clientKey: string
  contractItemId: number | null
  productId: number | null
  groupBuyPrice: number | null
  /** 옵션별 1개당 리워드 · 최소 물량 — 상품을 고르면 그 상품의 옵션 전량이 행이 된다. 상품 행의 값은 파생값이다 */
  options: Array<ContractOptionValues>
}

export interface ContractOptionValues extends RewardOption {
  /** 상품 관리에서 옵션이 지워졌으면 null — 검토 요청 시 ITEM_OPTIONS_MISMATCH */
  variantId: number | null
  /** 옵션 없는 상품은 null */
  variantName: string | null
  regularPrice: number | null
  minQuantity: number | null
}

/** 상품을 고를 때 — 그 상품의 옵션 전량을 수량 빈 행으로 만든다(상품 재선택 = 초기화) */
export function optionsOfProduct(
  product: ContractProductOption | undefined
): Array<ContractOptionValues> {
  return (product?.options ?? []).map(variant => ({
    variantId: variant.variantId,
    variantName: variant.variantName,
    regularPrice: variant.regularPrice,
    extraPrice: variant.regularPrice - (product?.regularPrice ?? 0),
    unitReward: null,
    rewardManual: false,
    minQuantity: null,
  }))
}

/** 상품 행의 최소 물량 = 옵션 합계. 하나라도 비어 있으면 null(서버 파생값과 같은 규칙) */
export function totalMinQuantity(item: ContractItemValues): number | null {
  if (
    item.options.length === 0 ||
    item.options.some(option => option.minQuantity === null)
  ) {
    return null
  }
  return item.options.reduce(
    (sum, option) => sum + (option.minQuantity ?? 0),
    0
  )
}

export interface ContractFormValues {
  creatorId: number | null
  title: string
  /** 로컬 ISO 문자열 — 전송 직전에만 UTC 벽시계로 바꾼다 */
  groupBuyStartAt: string | null
  groupBuyEndAt: string | null
  items: Array<ContractItemValues>
  fixedFeeAmount: number | null
  fixedFeeTrigger: FixedFeeTrigger | null
  fixedFeeNoticeAgreed: boolean
  contentFeedCount: number | null
  contentReelsCount: number | null
  contentStoryCount: number | null
  secondaryUseAllowed: boolean
  secondaryUsePeriodType: SecondaryUsePeriodType
  secondaryUseMonths: number | null
  /** 2차 활용 범위(제9조 · 200자) — 허용일 때만 보낸다. 빈칸 = 「따로 정하지 않음」 */
  secondaryUseScope: string
  brandPreReview: boolean
  note: string
  /** 샘플(계약서 제12조) — 검토 요청 때 서버 필수(SAMPLE_PROVIDED_REQUIRED) */
  sampleProvided: boolean
  sampleComposition: string
  /** 샘플 비용(원 · 배송비 포함) — 0 = 무료 · null = 유료인데 아직 안 적음(AK-92) */
  sampleFee: number | null
}

let clientKeySeq = 0
export function nextClientKey(): string {
  clientKeySeq += 1
  return `row-${Date.now()}-${clientKeySeq}`
}

export function emptyItem(): ContractItemValues {
  return {
    clientKey: nextClientKey(),
    contractItemId: null,
    productId: null,
    groupBuyPrice: null,
    options: [],
  }
}

/** 서버 상세 → 폼 값. 빈 초안은 시안 기본값(2차 활용 허용·기간 지정 12개월·사전 검수 없음·행 1개) */
export function fromDetail(detail: ContractDetailResponse): ContractFormValues {
  const { counterparty, period, items, fixedFee, content } = detail

  return {
    creatorId: counterparty.creatorId,
    title: detail.title ?? "",
    groupBuyStartAt: fromServerDateTime(period.startAt)?.format() ?? null,
    groupBuyEndAt: fromServerDateTime(period.endAt)?.format() ?? null,
    items:
      items.length > 0
        ? items.map(item => ({
            clientKey: nextClientKey(),
            contractItemId: item.contractItemId,
            productId: item.productId,
            groupBuyPrice: item.groupBuyPrice,
            options: (item.options ?? []).map(option => ({
              variantId: option.variantId,
              variantName: option.variantName,
              regularPrice: option.regularPrice,
              extraPrice: option.optionExtraPrice,
              ...savedReward(option.unitReward),
              minQuantity: option.minQuantity,
            })),
          }))
        : [emptyItem()],
    // 원고료(AK-113) — null = 아직 안 적음(빈 칸) · 0 = 「없음」. 지급 시점은 「공구 게시물 등록 후」가 기본 선택이다
    fixedFeeAmount: fixedFee.amount,
    fixedFeeTrigger: fixedFee.trigger ?? "POST_REGISTERED",
    fixedFeeNoticeAgreed: fixedFee.noticeAgreedAt !== null,
    contentFeedCount: content.feedCount,
    contentReelsCount: content.reelsCount,
    contentStoryCount: content.storyCount,
    secondaryUseAllowed: content.secondaryUseAllowed ?? true,
    secondaryUsePeriodType: content.secondaryUsePeriodType ?? "FIXED",
    // 시안 B1 — 개월 칸은 비워 두고 12를 자리표시로만 보여준다
    secondaryUseMonths: content.secondaryUseMonths,
    secondaryUseScope: content.secondaryUseScope ?? "",
    brandPreReview: content.brandPreReview ?? false,
    note: content.note ?? "",
    // 시안 B1 — 샘플 기본 「제공」 · 구성 빈칸(= 따로 정하지 않음)
    sampleProvided: content.sampleProvided ?? true,
    sampleComposition: content.sampleComposition ?? "",
    sampleFee: content.sampleFee ?? 0,
  }
}

/**
 * 내용이 없는 새 초안 — 한 번도 저장하지 않았고(버전 0 · 저장 시각 없음) 채워진 값도 없다.
 * 스레드에서 정해진 상대는 내용으로 보지 않고, 제안서 · 재작성으로 채워진 초안은 빈 초안이 아니다.
 */
export function isBlankDraft(detail: ContractDetailResponse): boolean {
  const { content, fixedFee, period } = detail
  return (
    detail.status === "DRAFT" &&
    detail.version === 0 &&
    !detail.updatedAt &&
    detail.sourceContractId === null &&
    !detail.title &&
    detail.items.length === 0 &&
    !period.startAt &&
    !period.endAt &&
    !fixedFee.amount &&
    !content.feedCount &&
    !content.reelsCount &&
    !content.storyCount &&
    !content.dueDate &&
    !content.note &&
    !content.sampleComposition
  )
}

/**
 * 게시 완료 기한 · 게시 유지는 화면에서 고르지 않는다(AK-110) — 「공동구매 종료 이전까지」 · 30일로 고정.
 * 지금 서버는 두 값을 검토 요청 때 필수로 보므로 저장할 때마다 공구 종료일(KST 날짜)과 30일을 함께 보낸다.
 */
export function fixedContentTerms(values: ContractFormValues): {
  contentDueDate: string | null
  postRetentionDays: PostRetentionDays
} {
  return {
    contentDueDate: values.groupBuyEndAt
      ? dayjs(values.groupBuyEndAt).utcOffset(9).format("YYYY-MM-DD")
      : null,
    postRetentionDays: DEFAULT_POST_RETENTION_DAYS,
  }
}

/** 서버에 저장된 두 값이 위 고정값과 같은가 — 다르면 바꾼 것이 없어도 검토 요청 전에 한 번 저장한다 */
export function hasFixedContentTerms(detail: ContractDetailResponse): boolean {
  const { contentDueDate, postRetentionDays } = fixedContentTerms(
    fromDetail(detail)
  )
  return (
    detail.content.dueDate === contentDueDate &&
    detail.content.postRetentionDays === postRetentionDays
  )
}

/** 읽기 화면(B3c~B9)의 샘플 줄 — 서버 상세 `content` 그대로. 배포 전 계약은 null(칸은 「—」). */
export function readContentExtras(detail: ContractDetailResponse): {
  sampleProvided: boolean | null
  sampleComposition: string | null
} {
  const { sampleProvided, sampleComposition } = detail.content
  return {
    sampleProvided: sampleProvided ?? null,
    sampleComposition: sampleComposition || null,
  }
}

/**
 * 폼 값 → 임시저장 요청(전체 교체). 항목 순서가 곧 `sortOrder`다.
 * `proposalSendId` — 「제안서에서 가져오기」로 채웠으면 그 보낸 건(서버가 근거로 남긴다).
 */
export function toUpdateRequest(
  values: ContractFormValues,
  version: number,
  proposalSendId: number | null = null
): ContractUpdateRequest {
  const useMonths =
    values.secondaryUseAllowed && values.secondaryUsePeriodType === "FIXED"

  return {
    version,
    creatorId: values.creatorId,
    title: values.title.trim() === "" ? null : values.title.trim(),
    groupBuyStartAt: values.groupBuyStartAt
      ? toServerDateTime(dayjs(values.groupBuyStartAt))
      : null,
    groupBuyEndAt: values.groupBuyEndAt
      ? toServerDateTime(dayjs(values.groupBuyEndAt))
      : null,
    fixedFeeAmount: values.fixedFeeAmount,
    // 「없음」(0)이면 지급 시점을 받지 않는다(AK-113)
    fixedFeeTrigger:
      values.fixedFeeAmount === 0 ? null : values.fixedFeeTrigger,
    fixedFeeNoticeAgreed: values.fixedFeeNoticeAgreed,
    contentFeedCount: values.contentFeedCount,
    contentReelsCount: values.contentReelsCount,
    contentStoryCount: values.contentStoryCount,
    secondaryUseAllowed: values.secondaryUseAllowed,
    secondaryUsePeriodType: values.secondaryUseAllowed
      ? values.secondaryUsePeriodType
      : null,
    secondaryUseMonths: useMonths ? values.secondaryUseMonths : null,
    // 불허면 저장하지 않는다(null) · 허용인데 비우면 null = 「따로 정하지 않음」
    secondaryUseScope:
      values.secondaryUseAllowed && values.secondaryUseScope.trim() !== ""
        ? values.secondaryUseScope.trim()
        : null,
    brandPreReview: values.brandPreReview,
    note: values.note.trim() === "" ? null : values.note,
    // 상품을 고르지 않은 빈 행은 보내지 않는다 — 저장 후 되돌아오면 빈 행이 하나 다시 생긴다
    items: values.items
      .filter(item => item.productId !== null)
      .map(item => ({
        contractItemId: item.contractItemId,
        productId: item.productId,
        groupBuyPrice: item.groupBuyPrice,
        // 지워진 옵션(variantId null)은 보낼 수 없다 — 서버가 검토 요청 때 「상품을 다시 선택」으로 잡는다
        options: item.options.flatMap(option =>
          option.variantId === null
            ? []
            : [
                {
                  variantId: option.variantId,
                  unitReward: option.unitReward,
                  minQuantity: option.minQuantity,
                },
              ]
        ),
      })),
    // 고르지 않는 고정값(AK-110) — 검토 요청 때 서버 필수라 늘 보낸다
    ...fixedContentTerms(values),
    sampleProvided: values.sampleProvided,
    // 「제공 안 함」이면 구성은 null로 저장한다(백엔드 계획 2-5)
    sampleComposition:
      values.sampleProvided && values.sampleComposition.trim() !== ""
        ? values.sampleComposition.trim()
        : null,
    sampleFee: values.sampleProvided ? values.sampleFee : null,
    proposalSendId,
  }
}

/**
 * 「제안서에서 가져오기」 미리보기 값 → 폼 값(덮어쓸 칸만). 공구 기간 · 콘텐츠 의무는 비우고,
 * 옵션별 최소 물량 · 지급 시점 · 원고료(고정 지급) 확인도 비운 채로 온다. 상품 행의 옵션은 진열 상품의 옵션 전량으로 펼치고 서버가 준
 * 1개당 리워드 · 수량을 옵션 번호로 얹는다 — 새로 생긴 옵션은 빈 칸이다.
 */
export function fromImportValues(
  imported: ContractProposalImportResponse,
  products: Array<ContractProductOption>
): Partial<ContractFormValues> {
  const values = imported.values
  const items = values.items.flatMap(item => {
    if (item.productId === null) return []
    const options = optionsOfProduct(findProduct(products, item.productId)).map(
      option => {
        const sent = item.options.find(
          candidate => candidate.variantId === option.variantId
        )
        return {
          ...option,
          ...savedReward(sent?.unitReward),
          minQuantity: sent?.minQuantity ?? null,
        }
      }
    )
    return [
      {
        ...emptyItem(),
        productId: item.productId,
        groupBuyPrice: item.groupBuyPrice,
        options,
      },
    ]
  })
  return {
    creatorId: imported.creatorId,
    title: values.title ?? "",
    // 공구 기간은 가져오지 않는다 — 제안서에 적은 글만 시작 일시 아래에 보인다(AK-69)
    groupBuyStartAt: null,
    groupBuyEndAt: null,
    items: items.length > 0 ? items : [emptyItem()],
    fixedFeeAmount: values.fixedFeeAmount,
    fixedFeeTrigger: values.fixedFeeTrigger,
    fixedFeeNoticeAgreed: values.fixedFeeNoticeAgreed ?? false,
    // 콘텐츠 의무도 제안서에 없다 — 새 계약의 처음 값
    contentFeedCount: null,
    contentReelsCount: null,
    contentStoryCount: null,
    secondaryUseAllowed: true,
    secondaryUsePeriodType: "FIXED",
    secondaryUseMonths: null,
    secondaryUseScope: "",
    brandPreReview: false,
    sampleProvided: values.sampleProvided ?? true,
    sampleComposition: values.sampleComposition ?? "",
    sampleFee: values.sampleFee ?? 0,
  }
}

/**
 * 「가져오지 않음」(AK-109) — 새 계약의 처음 값. 직접 적은 값까지 모두 비운다.
 * 스레드에서 시작해 상대가 고정된 계약만 상대를 남긴다.
 */
export function initialFormValues(
  fixedCreatorId: number | null = null
): ContractFormValues {
  return {
    creatorId: fixedCreatorId,
    title: "",
    groupBuyStartAt: null,
    groupBuyEndAt: null,
    items: [emptyItem()],
    fixedFeeAmount: null,
    fixedFeeTrigger: "POST_REGISTERED",
    fixedFeeNoticeAgreed: false,
    contentFeedCount: null,
    contentReelsCount: null,
    contentStoryCount: null,
    secondaryUseAllowed: true,
    secondaryUsePeriodType: "FIXED",
    secondaryUseMonths: null,
    secondaryUseScope: "",
    brandPreReview: false,
    note: "",
    sampleProvided: true,
    sampleComposition: "",
    sampleFee: 0,
  }
}

export function findProduct(
  products: Array<ContractProductOption>,
  productId: number | null
): ContractProductOption | undefined {
  return productId === null
    ? undefined
    : products.find(product => product.productId === productId)
}

/** 작성 화면의 카드 — 오른쪽 패널 「바로가기」와 같은 단위(시안 08 B1) */
export type ContractFormSection =
  | "identity"
  | "period"
  | "items"
  | "fixedFee"
  | "content"

/** 아직 남은 필수 — 무엇이 남았는지 짧은 이름으로 센다 */
export type MissingRequired = Record<ContractFormSection, Array<string>>

/**
 * 필수 미입력 판정(§25-6 절대 규칙) — 에러 문구 없이 [검토 요청]만 비활성하고, 패널이 남은 수를 센다.
 * 서버 REQUIRED 위반 목록(H6·H7·H8·*_REQUIRED)과 같은 항목이다.
 */
export function missingRequired(values: ContractFormValues): MissingRequired {
  const contentTotal =
    (values.contentFeedCount ?? 0) +
    (values.contentReelsCount ?? 0) +
    (values.contentStoryCount ?? 0)

  const hasCompleteItem = values.items.some(
    item => item.productId !== null && item.groupBuyPrice !== null
  )
  // 상품을 고른 행은 옵션마다 1개당 리워드가 있어야 한다(AK-116)
  const optionRewardsOk = values.items.every(
    item =>
      item.productId === null ||
      item.options.every(option => option.unitReward !== null)
  )
  // 서버 ITEM_OPTION_MIN_QUANTITY_REQUIRED — 상품을 고른 행은 옵션마다 최소 물량이 있어야 한다
  const optionQuantitiesOk = values.items.every(
    item =>
      item.productId === null ||
      item.options.every(option => option.minQuantity !== null)
  )

  const feeNoticeOk =
    values.fixedFeeAmount === null ||
    values.fixedFeeAmount === 0 ||
    values.fixedFeeNoticeAgreed

  const monthsOk =
    !values.secondaryUseAllowed ||
    values.secondaryUsePeriodType === "UNLIMITED" ||
    (values.secondaryUseMonths !== null && values.secondaryUseMonths > 0)

  const pick = (entries: Array<[boolean, string]>) =>
    entries.filter(([ok]) => !ok).map(([, name]) => name)

  return {
    identity: pick([
      [values.creatorId !== null, "계약 상대"],
      [values.title.trim() !== "", "공구명"],
    ]),
    period: pick([
      [values.groupBuyStartAt !== null, "시작 일시"],
      [values.groupBuyEndAt !== null, "종료 일시"],
    ]),
    items: pick([
      [hasCompleteItem, "계약 상품"],
      [!hasCompleteItem || optionRewardsOk, "리워드"],
      [optionQuantitiesOk, "최소 물량"],
    ]),
    fixedFee: pick([
      [values.fixedFeeAmount !== null, "금액"],
      [
        values.fixedFeeAmount === 0 || values.fixedFeeTrigger !== null,
        "지급 시점",
      ],
      [feeNoticeOk, "확인 체크"],
    ]),
    content: pick([
      [contentTotal >= 1, "게시 수량"],
      [monthsOk, "2차 활용 기간"],
      [!values.sampleProvided || values.sampleFee !== null, "샘플 비용"],
    ]),
  }
}

export function countMissing(missing: MissingRequired): number {
  return Object.values(missing).reduce((sum, names) => sum + names.length, 0)
}

/** 카드별 규칙 위반 수 + 첫 문구 — 패널 「오류 N」 · 「고칠 곳이 N개 있어요」 */
export function errorsBySection(
  errors: RuleErrors
): Partial<Record<ContractFormSection, { count: number; message: string }>> {
  const itemMessages = Object.values(errors.items).flatMap(row => {
    const message = row.groupBuyPrice ?? row.reward ?? row.options
    return message ? [message] : []
  })
  if (errors.itemCount) {
    itemMessages.push(errors.itemCount)
  }
  const one = (message: string | undefined) =>
    message ? { count: 1, message } : undefined
  return {
    identity: one(errors.title),
    period: one(errors.groupBuyPeriod),
    items: itemMessages.length
      ? { count: itemMessages.length, message: itemMessages[0] }
      : undefined,
    fixedFee: one(errors.fixedFeeAmount),
  }
}

/**
 * 막지 않는 경고 미리보기(시안 B3 패널 한 줄) — 판정의 정본은 서버 `/validate`이고, 여기서는 [검토 요청]을
 * 누르기 전에 무엇을 다시 묻게 될지만 알려 준다.
 */
export function previewWarnings(
  values: ContractFormValues,
  products: Array<ContractProductOption>,
  now: Dayjs = dayjs()
): Array<string> {
  const start = values.groupBuyStartAt ? dayjs(values.groupBuyStartAt) : null
  const end = values.groupBuyEndAt ? dayjs(values.groupBuyEndAt) : null
  const discounted = values.items.some(item => {
    const regularPrice = findProduct(products, item.productId)?.regularPrice
    // 서버와 같이 소수점은 버린다
    return (
      !!regularPrice &&
      item.groupBuyPrice !== null &&
      Math.floor(((regularPrice - item.groupBuyPrice) * 100) / regularPrice) >
        WARNING_DISCOUNT_RATE
    )
  })
  return [
    discounted && `할인율이 ${WARNING_DISCOUNT_RATE}%를 넘어요`,
    values.items.some(item =>
      item.options.some(option =>
        isRewardOver(item.groupBuyPrice, option, WARNING_REWARD_RATE)
      )
    ) && `리워드가 공구가의 ${WARNING_REWARD_RATE}%를 넘어요`,
    start &&
      end &&
      inclusiveDays(start, end) > WARNING_PERIOD_DAYS &&
      `공구 기간이 ${WARNING_PERIOD_DAYS}일을 넘어요`,
    start &&
      start.isAfter(now.add(WARNING_START_AFTER_DAYS, "day")) &&
      `공구 시작일이 ${WARNING_START_AFTER_DAYS}일 뒤예요`,
    (values.fixedFeeAmount ?? 0) > WARNING_FIXED_FEE &&
      "원고료(고정 지급)가 100만원을 넘어요",
  ].filter((text): text is string => !!text)
}

/** 규칙 위반 문구 — 필드별. 항목은 clientKey로 찾는다 */
export interface RuleErrors {
  title?: string
  /** 계약 상품 10개 초과(B1c 하드 차단) */
  itemCount?: string
  fixedFeeAmount?: string
  groupBuyPeriod?: string
  items: Record<
    string,
    { groupBuyPrice?: string; reward?: string; options?: string }
  >
}

export const EMPTY_RULE_ERRORS: RuleErrors = { items: {} }

/**
 * 직접 입력 필드의 규칙 위반(H1·H2·공구명 길이·원고료(고정 지급) 상한). 기간(H4·H5)은 달력이 애초에
 * 막아 여기 오지 않는다. 1개당 리워드는 옵션마다 그 옵션 판매가의 90%까지다(AK-116).
 */
export function computeRuleErrors(
  values: ContractFormValues,
  products: Array<ContractProductOption>
): RuleErrors {
  const errors: RuleErrors = { items: {} }

  const productRows = values.items.filter(item => item.productId !== null)
  if (productRows.length > MAX_CONTRACT_ITEMS) {
    errors.itemCount = `계약 상품은 최대 ${MAX_CONTRACT_ITEMS}개예요. 다른 상품을 넣으려면 하나를 빼 주세요.`
  }

  const title = values.title.trim()
  if (title !== "" && title.length < TITLE_MIN_LENGTH) {
    errors.title = `공구명은 ${TITLE_MIN_LENGTH}~40자로 입력해 주세요.`
  }

  if (values.fixedFeeAmount !== null && values.fixedFeeAmount > FIXED_FEE_MAX) {
    errors.fixedFeeAmount =
      "원고료(고정 지급)는 1,000만원 이하로 입력해 주세요."
  }

  values.items.forEach(item => {
    const product = findProduct(products, item.productId)
    if (!product || item.groupBuyPrice === null) {
      return
    }
    if (item.groupBuyPrice > product.regularPrice) {
      errors.items[item.clientKey] = {
        groupBuyPrice: `공구가는 정가(${product.regularPrice.toLocaleString("ko-KR")}원)보다 높을 수 없어요.`,
      }
    } else if (item.groupBuyPrice % PRICE_UNIT !== 0) {
      errors.items[item.clientKey] = {
        groupBuyPrice: "공구가는 10원 단위로 입력해 주세요.",
      }
    }
    if (item.options.some(option => isRewardOver(item.groupBuyPrice, option))) {
      errors.items[item.clientKey] = {
        ...errors.items[item.clientKey],
        reward: "리워드는 공구가의 90%까지 넣을 수 있어요.",
      }
    }
  })

  return errors
}

export function hasRuleErrors(errors: RuleErrors): boolean {
  return (
    !!errors.title ||
    !!errors.itemCount ||
    !!errors.fixedFeeAmount ||
    !!errors.groupBuyPeriod ||
    Object.keys(errors.items).length > 0
  )
}

/**
 * 서버 하드 위반 → 폼 에러. RULE만 문구가 되고 REQUIRED는 버리지 않고 false 판정만 남긴다
 * (호출부가 canSubmit으로 버튼을 가린다). 항목 경로 `items[0].groupBuyPrice`는 index로 행을 찾는다.
 */
export function violationsToRuleErrors(
  violations: Array<ContractViolation>,
  values: ContractFormValues
): RuleErrors {
  const errors: RuleErrors = { items: {} }
  // 전송 시 상품 미선택 행을 걸러 보냈으므로 서버 index는 "상품이 있는 행" 기준이다
  const sentItems = values.items.filter(item => item.productId !== null)

  violations
    .filter(violation => violation.kind === "RULE")
    .forEach(violation => {
      const field = violation.field ?? ""
      // 옵션 위반(ITEM_OPTIONS_MISMATCH · ITEM_OPTION_SALE_PRICE_NEGATIVE) — `items[0].options` · `items[0].options[1].…`
      const optionMatch = /^items\[(\d+)\]\.options/.exec(field)
      if (optionMatch) {
        const row = sentItems[Number(optionMatch[1])]
        if (row) {
          errors.items[row.clientKey] = {
            ...errors.items[row.clientKey],
            [field.endsWith(".unitReward") ? "reward" : "options"]:
              violation.message,
          }
        }
        return
      }
      const itemMatch = /^items\[(\d+)\]\.(\w+)$/.exec(field)
      if (itemMatch) {
        const row = sentItems[Number(itemMatch[1])]
        if (!row) {
          return
        }
        errors.items[row.clientKey] = {
          ...errors.items[row.clientKey],
          [itemMatch[2] === "unitReward" ? "reward" : "groupBuyPrice"]:
            violation.message,
        }
        return
      }
      if (field === "title") {
        errors.title = violation.message
      } else if (field === "items") {
        // ITEM_COUNT_LIMIT — 11개 이상 저장된 초안은 검토 요청 때 서버가 막는다(12.15 · 저장은 받는다)
        errors.itemCount = violation.message
      } else if (field === "fixedFeeAmount") {
        errors.fixedFeeAmount = violation.message
      } else if (field.startsWith("groupBuy")) {
        errors.groupBuyPeriod = violation.message
      }
    })

  return errors
}

/** C6 문구용 — 마지막 임시저장 이후 바뀐 섹션 이름 */
export function diffSections(
  saved: ContractFormValues,
  current: ContractFormValues
): Array<string> {
  const sections: Array<string> = []

  if (saved.creatorId !== current.creatorId) {
    sections.push("계약 상대")
  }
  if (saved.title !== current.title) {
    sections.push("공구명")
  }
  if (
    saved.groupBuyStartAt !== current.groupBuyStartAt ||
    saved.groupBuyEndAt !== current.groupBuyEndAt
  ) {
    sections.push("공구 기간")
  }
  const itemsChanged =
    saved.items.length !== current.items.length ||
    saved.items.some((item, index) => {
      const other = current.items[index]
      return (
        !other ||
        item.productId !== other.productId ||
        item.groupBuyPrice !== other.groupBuyPrice ||
        item.options.length !== other.options.length ||
        item.options.some(
          (option, optionIndex) =>
            option.variantId !== other.options[optionIndex]?.variantId ||
            option.unitReward !== other.options[optionIndex]?.unitReward ||
            option.minQuantity !== other.options[optionIndex]?.minQuantity
        )
      )
    })
  if (itemsChanged) {
    sections.push(`상품 항목 ${current.items.length}건`)
  }
  if (
    saved.fixedFeeAmount !== current.fixedFeeAmount ||
    saved.fixedFeeTrigger !== current.fixedFeeTrigger ||
    saved.fixedFeeNoticeAgreed !== current.fixedFeeNoticeAgreed
  ) {
    sections.push("원고료(고정 지급)")
  }
  if (
    saved.contentFeedCount !== current.contentFeedCount ||
    saved.contentReelsCount !== current.contentReelsCount ||
    saved.contentStoryCount !== current.contentStoryCount ||
    saved.secondaryUseAllowed !== current.secondaryUseAllowed ||
    saved.secondaryUsePeriodType !== current.secondaryUsePeriodType ||
    saved.secondaryUseMonths !== current.secondaryUseMonths ||
    saved.secondaryUseScope !== current.secondaryUseScope ||
    saved.brandPreReview !== current.brandPreReview ||
    saved.sampleProvided !== current.sampleProvided ||
    saved.sampleComposition !== current.sampleComposition ||
    saved.sampleFee !== current.sampleFee
  ) {
    sections.push("콘텐츠 의무")
  }
  if (saved.note !== current.note) {
    sections.push("비고")
  }

  return sections
}
