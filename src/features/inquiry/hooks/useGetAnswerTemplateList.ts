import { useQuery } from "@tanstack/react-query"
import { INQUIRY_QUERY_KEYS } from "@/features/inquiry/constants/queryKeys"
import {
  ALL_TEMPLATES_PARAMS,
  answerTemplateService,
  type AnswerTemplateListParams,
} from "@/features/inquiry/services/answerTemplateService"

export function useGetAnswerTemplateList(
  params: AnswerTemplateListParams,
  enabled: boolean = true
) {
  return useQuery({
    queryKey: [INQUIRY_QUERY_KEYS.ANSWER_TEMPLATE_LIST, params],
    queryFn: () => answerTemplateService.getAnswerTemplateList(params),
    enabled,
  })
}

/** 조건 없이 전부 — 개수(50 한도) · 제목 중복 · 불러오기 메뉴 */
export function useGetAllAnswerTemplates(enabled: boolean = true) {
  return useGetAnswerTemplateList(ALL_TEMPLATES_PARAMS, enabled)
}
