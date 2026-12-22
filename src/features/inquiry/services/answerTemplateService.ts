import { apiInstance } from "@/common/lib/apiInstance"
import type { BaseParams, PageResponse } from "@/common/types/page"
import type { AnswerTemplateCategory } from "@/features/inquiry/constants/answerTemplate"

/** 서버 `AnswerTemplateDto` */
export interface AnswerTemplateItem {
  templateId: number
  title: string
  category: AnswerTemplateCategory
  categoryName: string
  content: string
  createdAt: string
  modifiedAt: string
  /** 「사용 여부」는 화면에서 뺐다(U-9) — 서버 필드가 남아 있어 받기만 한다 */
  isActive: boolean
}

export interface AnswerTemplateListParams extends BaseParams {
  /**
   * 「사용 여부」가 없어졌으므로 늘 true로 보내 예전에 「미사용」으로 둔 템플릿까지 모두 본다(U-9).
   * 서버가 필드를 정리하면 지운다.
   */
  includeInactive: true
  category: AnswerTemplateCategory | null
  /** 서버는 제목 · 내용을 함께 찾는다 */
  keyword: string
}

export type AnswerTemplateListResponse = PageResponse<AnswerTemplateItem>
export type AnswerTemplateDetailResponse = AnswerTemplateItem

export interface AnswerTemplateUpsertRequest {
  title: string
  category: AnswerTemplateCategory
  content: string
}

/** 수정 요청은 서버가 isActive를 필수로 받는다 — 늘 true(U-9) */
const ALWAYS_ACTIVE = { isActive: true } as const

export const answerTemplateService = {
  getAnswerTemplateList: async (params: AnswerTemplateListParams) => {
    const { data: response } =
      await apiInstance.get<AnswerTemplateListResponse>(
        "/seller/answer-templates",
        {
          params: {
            ...params,
            category: params.category ?? undefined,
            keyword: params.keyword || undefined,
          },
        }
      )

    return response
  },
  getAnswerTemplateDetail: async (templateId: number) => {
    const { data: response } =
      await apiInstance.get<AnswerTemplateDetailResponse>(
        `/seller/answer-templates/${templateId}`
      )

    return response
  },
  createAnswerTemplate: async (body: AnswerTemplateUpsertRequest) => {
    const { data: response } = await apiInstance.post<{ templateId: number }>(
      "/seller/answer-templates",
      { ...body, ...ALWAYS_ACTIVE }
    )

    return response
  },
  updateAnswerTemplate: async (
    templateId: number,
    body: AnswerTemplateUpsertRequest
  ) => {
    const { data: response } = await apiInstance.put(
      `/seller/answer-templates/${templateId}`,
      { ...body, ...ALWAYS_ACTIVE }
    )

    return response
  },
  deleteAnswerTemplates: async (templateIds: Array<number>) => {
    const { data: response } = await apiInstance.delete(
      "/seller/answer-templates",
      {
        data: { templateIds },
      }
    )

    return response
  },
}

/**
 * 템플릿 전부(최대 50개) — 불러오기 메뉴 · 개수(50 한도) · 제목 중복 검사가 같이 쓴다.
 * 서버 목록 응답에 「현재 개수」가 없어(U-5 요청) pageInfo.totalResults로 센다.
 */
export const ALL_TEMPLATES_PARAMS: AnswerTemplateListParams = {
  page: 1,
  size: 100,
  includeInactive: true,
  category: null,
  keyword: "",
}
