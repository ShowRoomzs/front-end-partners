import { isAxiosError } from "axios"
import { authInstance } from "@/common/lib/authInstance"

/** 약관 문서 유형 — 서버 `TermsType` */
export type TermsType =
  | "TERMS_OF_SERVICE"
  | "PRIVACY_POLICY"
  | "MARKETING_CONSENT"
  | "OPERATION_POLICY"

/** 약관 문서 대상 — 서버 `TermsTarget` */
export type TermsTarget = "ALL" | "USER" | "BRAND" | "INFLUENCER"

/** 시행 중 문서 목록 행 — 서버 `TermsDocumentResponse`(본문은 상세에서 받는다) */
export interface TermsDocument {
  documentId: number
  name: string
  type: TermsType
  typeName: string
  target: TermsTarget
  targetName: string
  /** 화면 표기 버전(예: v3.1) */
  version: string
  /** 시행일 — LocalDate(KST 날짜) `YYYY-MM-DD` */
  effectiveDate: string
}

/** 본문 형식 — 서버 `TermsContentFormat`(12-03 수정요청 D-2 · bbdaec6a) */
export type TermsContentFormat = "TEXT" | "HTML"

/** 시행 중 문서 원문 — 서버 `TermsDocumentDetailResponse` */
export interface TermsDocumentDetail extends TermsDocument {
  /** 원문 — `contentFormat`이 HTML이면 허용 태그만 든 HTML, TEXT면 평문. TermsContent가 둘 다 그린다 */
  content: string
  /**
   * HTML: 정화해서 그대로 렌더(표는 가로 스크롤) · TEXT: HTML 저장 이전 버전 — 줄바꿈만 살려 글자 그대로.
   * 이 필드가 없던 서버(undefined)면 TermsContent가 본문 모양으로 추측한다.
   */
  contentFormat?: TermsContentFormat | null
}

/** 앞 버전과 바뀐 곳 — 조마다 묶은 바뀐 문장(서버 `TermsChanges`). 조각은 한 칸 띄어 이어 그린다 */
export interface TermsChanges {
  count: number
  sections: Array<{
    /** 첫 조보다 앞이면 null(「머리말」) */
    heading: string | null
    sentences: Array<{
      parts: Array<{ type: "SAME" | "REMOVED" | "ADDED"; text: string }>
    }>
  }>
}

/** 시행 예정 버전 — 서버 `UpcomingTermsResponse` */
export interface UpcomingTerms {
  documentId: number
  name: string
  version: string
  /** 시행일 — LocalDate(KST 날짜) `YYYY-MM-DD` */
  effectiveDate: string
  content: string
  contentFormat?: TermsContentFormat | null
  /** 시행 중 버전이 없으면 null */
  changes: TermsChanges | null
}

/**
 * 약관 · 정책 문서(`/v1/common/terms` · 인증 불요) — 시행 중(EFFECTIVE) 버전만 내려온다.
 * 어드민이 등록한 문서는 「시행 예정」으로 시작해 시행일 00:00에 시행 중이 되므로 그 전까지 목록은 비어 있다.
 */
export const termsService = {
  /** target을 주면 그 대상 + 전체(ALL) 문서를 함께 준다 · 정렬은 종류 → 문서 id */
  getTerms: async (target: TermsTarget) => {
    const { data } = await authInstance.get<TermsDocument[]>("/common/terms", {
      params: { target },
      suppressErrorToast: true,
    })
    return data
  },
  /** 시행 중이 아닌 문서는 404 */
  getTermsDetail: async (documentId: number) => {
    const { data } = await authInstance.get<TermsDocumentDetail>(
      `/common/terms/${documentId}`,
      { suppressErrorToast: true }
    )
    return data
  },
  /** 시행 예정 버전 — 없으면(등록 취소 · 이미 시행) 404라 null로 준다 */
  getUpcomingTerms: async (documentId: number) => {
    try {
      const { data } = await authInstance.get<UpcomingTerms>(
        `/common/terms/${documentId}/upcoming`,
        { suppressErrorToast: true }
      )
      return data
    } catch (error) {
      if (isAxiosError(error) && error.response?.status === 404) return null
      throw error
    }
  },
}

/**
 * 종류별로 보여 줄 문서 하나 — 대상 전용 문서가 전체(ALL) 문서보다 먼저다(소비자 앱과 같은 규칙).
 * 같은 순위면 서버 정렬(문서 id 순) 첫 번째.
 */
export function pickTermsByType(
  documents: TermsDocument[],
  target: TermsTarget
): Partial<Record<TermsType, TermsDocument>> {
  const picked: Partial<Record<TermsType, TermsDocument>> = {}
  for (const document of documents) {
    const current = picked[document.type]
    if (!current || (current.target !== target && document.target === target)) {
      picked[document.type] = document
    }
  }
  return picked
}

/** 시행일 `2026-11-27` → `2026.11.27`(날짜만 오는 값이라 시간대 변환을 하지 않는다) */
export function formatTermsDate(date: string) {
  return date.replaceAll("-", ".")
}
