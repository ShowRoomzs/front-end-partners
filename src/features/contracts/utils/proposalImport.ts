import {
  DEFAULT_END_TIME,
  DEFAULT_POST_RETENTION_DAYS,
  DEFAULT_START_TIME,
  MAX_CONTRACT_ITEMS,
  SAMPLE_COMPOSITION_MAX_LENGTH,
} from "@/features/contracts/constants/rules"
import { SHOW_PROPOSAL_IMPORT } from "@/features/contracts/constants/serverGaps"
import type {
  ContractCounterpartyOption,
  ContractProductOption,
} from "@/features/contracts/types"
import {
  emptyItem,
  optionsOfProduct,
  type ContractFormValues,
} from "@/features/contracts/utils/contractForm"
import { endBounds, startLowerBound } from "@/features/contracts/utils/datetime"
import type { ProposalContent } from "@/features/proposals/types"
import dayjs from "dayjs"

/*
  07 계약 B1 · B1p [제안서에서 가져오기](12.19 · 요청서 AB 「제안서 → 계약」).
  서버 제안서 API가 없어(main 835c5a2e · feat/add e5b3b2c5) DEV에서만 03a 목업(`proposals.devMock.ts`)을
  읽기만 한다. 배포본은 빈 목록 → 줄째 숨김(「수락한 제안서가 없으면 줄째 안 보임」과 같은 모습).
  서버가 생기면 `loadAcceptedProposals`만 API로 바꾼다 — 값은 「수락한 때의 제안서 사본」이어야 한다.
*/

/** 고르기 목록 한 줄 — 수락한 사람 하나 = 한 줄(한 제안서를 여러 명이 수락하면 줄도 여럿) */
export interface AcceptedProposalOption {
  key: string
  proposalId: number
  title: string
  creatorId: number
  showroomName: string
  acceptedAt: string
  content: ProposalContent
}

/** 수락한 제안서 — 수락한 날이 가까운 순 */
export async function loadAcceptedProposals(): Promise<
  Array<AcceptedProposalOption>
> {
  if (!SHOW_PROPOSAL_IMPORT || !import.meta.env.DEV) {
    return []
  }
  const mock = await import("@/features/proposals/proposals.devMock")
  return mock
    .listDevProposals()
    .flatMap(item => {
      const detail = mock.mockGetDetail(item.proposalId)
      return detail.recipients.flatMap(recipient =>
        recipient.status === "ACCEPTED" &&
        recipient.creatorId !== null &&
        recipient.decidedAt !== null
          ? [
              {
                key: `${detail.proposalId}-${recipient.creatorId}`,
                proposalId: detail.proposalId,
                title: detail.content.title,
                creatorId: recipient.creatorId,
                showroomName: recipient.showroomName ?? "",
                acceptedAt: recipient.decidedAt,
                content: detail.content,
              },
            ]
          : []
      )
    })
    .sort((a, b) => b.acceptedAt.localeCompare(a.acceptedAt))
}

export interface ProposalImportResult {
  patch: Partial<ContractFormValues>
  /** 계약 상대(연결됨)에서 찾지 못했다 — 상대 칸은 비운다 */
  counterpartyMissing: boolean
  /** 진열 상품에서 찾지 못해 뺀 제안 상품 이름 */
  missingProducts: Array<string>
  /** 「일수만」 · 리드타임 7일 미달 · 3~30일 밖이라 기간을 비웠다 */
  periodCleared: boolean
}

/**
 * 제안서 사본 → 폼 값(시안 B1p 규칙).
 * 채우는 칸 = 상대 · 공구명 · 기간(10:00 · 23:59) · 상품 · 공구가 · 리워드율 · 고정 지급비 · 게시 포맷 · 수량 ·
 * 게시 완료 기한(공구 종료일) · 게시 유지(정하지 않음 = 30일) · 샘플(없음 = 제공 안 함) · 2차 활용 · 사전 검수.
 * 직접 넣는 칸(옵션별 최소 물량 · 지급 시점 · 고정 지급비 확인 체크)은 비운다. 비고 · 안내 문구는 가져오지 않는다.
 * 상대 · 상품은 id로, 없으면 이름으로 찾는다(목업 id가 개발 서버 id와 다를 수 있다).
 */
export function applyProposal(
  option: AcceptedProposalOption,
  counterparties: Array<ContractCounterpartyOption>,
  products: Array<ContractProductOption>
): ProposalImportResult {
  const { content } = option
  const counterparty =
    counterparties.find(item => item.creatorId === option.creatorId) ??
    counterparties.find(item => item.showroomName === option.showroomName)

  const missingProducts: Array<string> = []
  const items = content.items.slice(0, MAX_CONTRACT_ITEMS).flatMap(item => {
    const product =
      products.find(candidate => candidate.productId === item.productId) ??
      products.find(candidate => candidate.productName === item.productName)
    if (!product) {
      missingProducts.push(item.productName)
      return []
    }
    return [
      {
        ...emptyItem(),
        productId: product.productId,
        groupBuyPrice: item.groupBuyPrice,
        rewardRate: item.rewardRate,
        options: optionsOfProduct(product),
      },
    ]
  })

  // 기간 — 날짜 지정이고 시작이 검토 요청일 + 7일 이후 · 3~30일 안일 때만
  let startAt: string | null = null
  let endAt: string | null = null
  if (content.periodType === "DATES" && content.startDate && content.endDate) {
    const start = dayjs(content.startDate)
      .hour(DEFAULT_START_TIME.hour)
      .minute(DEFAULT_START_TIME.minute)
      .second(0)
      .millisecond(0)
    const end = dayjs(content.endDate)
      .hour(DEFAULT_END_TIME.hour)
      .minute(DEFAULT_END_TIME.minute)
      .second(0)
      .millisecond(0)
    const bounds = endBounds(start)
    const endDay = end.startOf("day")
    if (
      !start.isBefore(startLowerBound()) &&
      !endDay.isBefore(bounds.min) &&
      !endDay.isAfter(bounds.max)
    ) {
      startAt = start.format()
      endAt = end.format()
    }
  }

  const guide = content.contentGuide
  const sampleProvided = content.sampleType !== "NONE"

  return {
    patch: {
      creatorId: counterparty?.creatorId ?? null,
      title: content.title,
      groupBuyStartAt: startAt,
      groupBuyEndAt: endAt,
      items: items.length > 0 ? items : [emptyItem()],
      fixedFeeAmount: content.fixedFee ?? 0,
      fixedFeeTrigger: null,
      fixedFeeNoticeAgreed: false,
      contentFeedCount: guide.feedCount,
      contentReelsCount: guide.reelsCount,
      contentStoryCount: guide.storyCount,
      contentDueDate: endAt ? dayjs(endAt).format("YYYY-MM-DD") : null,
      postRetentionDays: guide.retentionDays ?? DEFAULT_POST_RETENTION_DAYS,
      sampleProvided,
      sampleComposition: sampleProvided
        ? (content.sampleComposition ?? "").slice(
            0,
            SAMPLE_COMPOSITION_MAX_LENGTH
          )
        : "",
      secondaryUseAllowed: guide.secondaryUse,
      secondaryUsePeriodType: "FIXED",
      secondaryUseMonths: guide.secondaryUse ? guide.secondaryUseMonths : null,
      brandPreReview: guide.preReview,
    },
    counterpartyMissing: !counterparty,
    missingProducts,
    periodCleared: startAt === null,
  }
}
