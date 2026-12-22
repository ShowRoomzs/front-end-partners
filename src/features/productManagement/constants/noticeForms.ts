/*
  상품 정보 제공 고시 양식 22종 — 시안 04 rev.33 ~ 36(B1a ~ B1e · C2) · 기획 v0.6 6장(칸 이름 · 필수 여부만).
  12.20 결정: 칸은 전부 글 입력(칩 · 숫자 + 단위 · 칸별 「상세페이지 참조」 체크 · 자동 채움 없음).

  key 규칙
  - 화장품 11칸 key = 서버 ProductDto.ProductNoticeRequest 필드명 그대로(지금 서버가 저장하는 유일한 양식).
  - 여러 양식에 같이 있는 칸은 같은 key를 쓴다 — 양식을 바꿔도 같은 칸은 적은 내용이 남는다(C2 · C3).
  서버가 양식별 칸 목록을 내려 주면(AE · 「품목 · 칸 · 필수」 서버 설정) 이 상수는 그 응답으로 바꾼다.
*/

export const NOTICE_FORM_NAMES = [
  "화장품",
  "의류",
  "구두/신발",
  "가방",
  "패션잡화",
  "가공식품",
  "농수축산물",
  "건강기능식품",
  "주방용품",
  "기타 재화",
  "생활화학제품",
  "살생물제품",
  "귀금속/보석/시계류",
  "가구",
  "침구류/커튼",
  "가정용 전기제품",
  "계절가전",
  "소형전자",
  "의료기기",
  "어린이제품",
  "스포츠용품",
  "서적",
] as const

export type NoticeFormName = (typeof NOTICE_FORM_NAMES)[number]

/** 지금 서버가 저장할 수 있는 유일한 양식 · 모르는 소분류의 기본값 */
export const DEFAULT_NOTICE_FORM: NoticeFormName = "화장품"

export interface NoticeField {
  key: string
  label: string
  required: boolean
  /** 긴 칸 = 여러 줄 입력 */
  multiline?: boolean
  placeholder?: string
}

const f = (
  key: string,
  label: string,
  options: {
    optional?: boolean
    multiline?: boolean
    placeholder?: string
  } = {}
): NoticeField => ({
  key,
  label,
  required: !options.optional,
  multiline: options.multiline,
  placeholder: options.placeholder,
})

/* 여러 양식이 같이 쓰는 칸 */
const MANUFACTURER = f("manufacturer", "제조자(수입자)")
const ORIGIN = f("origin", "제조국")
const QUALITY = f("qualityAssurance", "품질보증기준")
const AS_CONTACT = f("asContact", "A/S 책임자 · 전화번호")
const CS_PHONE = f("customerServicePhone", "소비자상담 전화번호")
const NAME_MODEL = f("productNameModel", "품명 · 모델명")
const COLOR = f("color", "색상")
const RELEASED = f("releasedYearMonth", "동일모델 출시년월")
const KC = f("kcCertification", "KC 인증")
const KC_OPTIONAL = f("kcCertification", "KC 인증", {
  optional: true,
  placeholder: "해당할 때만 적어요",
})
const POWER = f("powerSpec", "정격전압 · 소비전력")
const HANDLING = f("handlingPrecautions", "취급 시 주의사항", {
  multiline: true,
})
const SAFETY = f("safetyPrecautions", "소비자 안전 주의사항", {
  multiline: true,
})

const LIVING_CHEMICAL_FIELDS: Array<NoticeField> = [
  f("chemicalItem", "품목"),
  f("productTitle", "제품명"),
  f("usageForm", "용도 · 제형"),
  f("usageMethod", "사용방법", { multiline: true }),
  f("manufacturedExpiry", "제조연월 · 유통기한"),
  f("capacityWeight", "중량 · 용량 · 매수"),
  f("efficacy", "효과 · 효능", {
    optional: true,
    placeholder: "승인 대상일 때만 적어요",
  }),
  f("childProofPackaging", "어린이 보호포장 여부"),
  f("chemicals", "사용 화학물질 명칭", { multiline: true }),
  f("usagePrecautions", "사용상 주의사항", { multiline: true }),
  f("safetyConfirmNumber", "안전기준 적합확인 신고번호 또는 승인번호"),
  MANUFACTURER,
  ORIGIN,
  CS_PHONE,
]

const HOME_APPLIANCE_FIELDS: Array<NoticeField> = [
  NAME_MODEL,
  KC,
  POWER,
  f("energyGrade", "에너지소비효율등급", {
    optional: true,
    placeholder: "해당할 때만 적어요",
  }),
  RELEASED,
  MANUFACTURER,
  ORIGIN,
  f("sizeCapacity", "크기 · 용량 · 형태"),
  f("installCost", "추가 설치비용", {
    optional: true,
    placeholder: "있을 때만 적어요",
  }),
  QUALITY,
  AS_CONTACT,
]

export const NOTICE_FORMS: Record<NoticeFormName, Array<NoticeField>> = {
  화장품: [
    f("capacityWeight", "용량 · 중량"),
    f("mainSpecs", "제품 주요 사양"),
    f("expirationPeriod", "사용기한 · 개봉 후 사용기간"),
    f("usageMethod", "사용방법"),
    f("manufacturerSeller", "화장품제조업자 · 책임판매업자"),
    ORIGIN,
    f("ingredients", "전성분", { multiline: true }),
    f("functionalCosmeticApproval", "기능성 화장품 식약처 심사필 여부"),
    f("precautions", "사용할 때 주의사항", { multiline: true }),
    QUALITY,
    CS_PHONE,
  ],
  의류: [
    f("material", "제품 소재"),
    COLOR,
    f("size", "치수"),
    MANUFACTURER,
    ORIGIN,
    f("careInstructions", "세탁방법 · 취급 주의사항", { multiline: true }),
    f("manufacturedYearMonth", "제조연월"),
    QUALITY,
    AS_CONTACT,
  ],
  "구두/신발": [
    f("mainMaterial", "제품 주소재"),
    COLOR,
    f("footSize", "치수 · 발길이"),
    f("heelHeight", "굽 높이", {
      optional: true,
      placeholder: "여성화일 때 적어요",
    }),
    MANUFACTURER,
    ORIGIN,
    HANDLING,
    QUALITY,
    AS_CONTACT,
  ],
  가방: [
    f("itemType", "종류"),
    f("accessoryMaterial", "소재"),
    COLOR,
    f("dimensions", "크기 · 치수"),
    MANUFACTURER,
    ORIGIN,
    HANDLING,
    QUALITY,
    AS_CONTACT,
  ],
  패션잡화: [
    f("itemType", "종류"),
    f("accessoryMaterial", "소재"),
    f("dimensions", "크기 · 치수"),
    MANUFACTURER,
    ORIGIN,
    HANDLING,
    QUALITY,
    AS_CONTACT,
  ],
  가공식품: [
    f("foodName", "제품명"),
    f("foodType", "식품의 유형"),
    f("producerLocation", "생산자 · 소재지"),
    f("manufactureExpiry", "제조연월일 · 소비기한"),
    f("contentQuantity", "내용량 · 수량"),
    f("rawMaterials", "원재료명 · 함량", { multiline: true }),
    f("nutrition", "영양성분", {
      optional: true,
      placeholder: "표시 대상일 때만 적어요",
    }),
    f("gmo", "유전자변형식품 여부", {
      optional: true,
      placeholder: "해당할 때만 적어요",
    }),
    SAFETY,
    f("importNotice", "수입식품 문구", {
      optional: true,
      placeholder: "수입품일 때만 적어요",
    }),
    CS_PHONE,
  ],
  농수축산물: [
    f("itemName", "품목 또는 명칭"),
    f("packageContent", "포장단위별 내용물의 용량(중량) · 수량 · 크기"),
    f("producer", "생산자(수입자)"),
    f("countryOfOrigin", "원산지"),
    f("productionDate", "제조연월일(포장일 · 생산연도)"),
    f("expiryDate", "소비기한"),
    f("legalLabels", "관련 법상 표시사항", {
      optional: true,
      placeholder: "해당할 때만 적어요",
    }),
    f("importNotice", "수입신고 문구", {
      optional: true,
      placeholder: "수입품일 때만 적어요",
    }),
    f("composition", "상품 구성"),
    f("storage", "보관방법 · 취급방법"),
    SAFETY,
    CS_PHONE,
  ],
  건강기능식품: [
    f("foodName", "제품명"),
    f("foodType", "식품의 유형"),
    f("factoryLocation", "제조업소 명칭 · 소재지"),
    f("manufactureExpiry", "제조연월일 · 소비기한"),
    f("contentQuantity", "내용량 · 수량"),
    f("rawMaterials", "원료명 · 함량", { multiline: true }),
    f("nutritionInfo", "영양정보"),
    f("functionInfo", "기능정보"),
    f("intakeMethod", "섭취량 · 방법 · 주의사항", { multiline: true }),
    f("notMedicineNotice", "의약품 아님 문구"),
    f("gmo", "유전자변형 건강기능식품 여부", {
      optional: true,
      placeholder: "해당할 때만 적어요",
    }),
    f("importNotice", "수입 문구", {
      optional: true,
      placeholder: "수입품일 때만 적어요",
    }),
    CS_PHONE,
  ],
  주방용품: [
    NAME_MODEL,
    f("kitchenMaterial", "재질"),
    f("components", "구성품"),
    f("size", "크기"),
    RELEASED,
    MANUFACTURER,
    ORIGIN,
    f("importNotice", "수입 식품용 기구 신고 문구", {
      optional: true,
      placeholder: "수입품일 때만 적어요",
    }),
    QUALITY,
    AS_CONTACT,
  ],
  "기타 재화": [
    NAME_MODEL,
    f("certification", "법에 의한 인증 · 허가 사항", {
      optional: true,
      placeholder: "해당할 때만 적어요",
    }),
    f("origin", "제조국 또는 원산지"),
    MANUFACTURER,
    f("asContact", "A/S 책임자 · 소비자상담 전화번호"),
  ],
  생활화학제품: LIVING_CHEMICAL_FIELDS,
  살생물제품: [
    ...LIVING_CHEMICAL_FIELDS.slice(0, -3),
    f("biocideApprovalNumber", "살생물제품 승인번호"),
    ...LIVING_CHEMICAL_FIELDS.slice(-3),
  ],
  "귀금속/보석/시계류": [
    f("materialPurity", "소재 · 순도"),
    f("bandMaterial", "밴드 재질", {
      optional: true,
      placeholder: "시계일 때 적어요",
    }),
    f("weight", "중량"),
    f("countryOfOrigin", "원산지"),
    f("processingPlace", "가공지"),
    f("dimensions", "치수"),
    f("wearPrecautions", "착용 시 주의사항", { multiline: true }),
    f("jewelrySpecs", "주요 사양"),
    f("warrantyCard", "보증서 제공 여부"),
    MANUFACTURER,
    QUALITY,
    AS_CONTACT,
  ],
  가구: [
    NAME_MODEL,
    KC_OPTIONAL,
    COLOR,
    f("components", "구성품"),
    f("furnitureMaterial", "주요 소재"),
    f("componentOrigin", "구성품별 제조자 · 원산지"),
    f("dimensions", "크기"),
    f("refurbish", "리퍼브 사유 · 하자 부위", {
      optional: true,
      placeholder: "리퍼브 상품일 때만 적어요",
    }),
    f("installCost", "배송 · 설치비용"),
    QUALITY,
    AS_CONTACT,
  ],
  "침구류/커튼": [
    f("beddingMaterial", "소재(충전재 포함 · 혼용률)"),
    COLOR,
    f("dimensions", "치수"),
    f("components", "제품 구성"),
    f("careInstructions", "세탁방법 · 취급 주의사항", { multiline: true }),
    MANUFACTURER,
    ORIGIN,
    QUALITY,
    AS_CONTACT,
  ],
  "가정용 전기제품": HOME_APPLIANCE_FIELDS,
  계절가전: [
    ...HOME_APPLIANCE_FIELDS.slice(0, -2),
    f("coolingArea", "냉난방 면적"),
    f("outdoorUnitSize", "실외기 포함 크기", {
      optional: true,
      placeholder: "실외기가 있을 때만 적어요",
    }),
    ...HOME_APPLIANCE_FIELDS.slice(-2),
  ],
  소형전자: [
    NAME_MODEL,
    KC,
    POWER,
    RELEASED,
    MANUFACTURER,
    ORIGIN,
    f("sizeWeight", "크기 · 무게"),
    f("mainSpecsText", "주요 사양"),
    QUALITY,
    AS_CONTACT,
  ],
  의료기기: [
    NAME_MODEL,
    f("medicalPermitNumber", "허가 · 인증 · 신고 번호"),
    f("powerSpec", "정격전압 · 소비전력", {
      optional: true,
      placeholder: "전기를 쓰는 제품일 때 적어요",
    }),
    RELEASED,
    MANUFACTURER,
    ORIGIN,
    f("usagePurpose", "사용목적 · 사용방법", { multiline: true }),
    HANDLING,
    QUALITY,
    AS_CONTACT,
  ],
  어린이제품: [
    NAME_MODEL,
    KC,
    f("sizeWeight", "크기 · 중량"),
    COLOR,
    f("kidsMaterial", "재질"),
    f("ageRange", "사용연령"),
    f("sizeLimit", "크기 · 체중 한계", {
      optional: true,
      placeholder: "해당할 때만 적어요",
    }),
    RELEASED,
    MANUFACTURER,
    ORIGIN,
    f("handlingSafety", "취급방법 · 주의 · 안전표시", { multiline: true }),
    QUALITY,
    AS_CONTACT,
  ],
  스포츠용품: [
    NAME_MODEL,
    KC_OPTIONAL,
    f("sizeWeight", "크기 · 중량"),
    COLOR,
    f("sportsMaterial", "재질"),
    f("components", "제품 구성"),
    RELEASED,
    MANUFACTURER,
    ORIGIN,
    f("detailSpecs", "세부 사양"),
    QUALITY,
    AS_CONTACT,
  ],
  서적: [
    f("bookTitle", "도서명"),
    f("authorPublisher", "저자 · 출판사"),
    f("bookSize", "크기(전자책은 파일 용량)"),
    f("pageCount", "쪽수"),
    f("bookComposition", "구성"),
    f("publishDate", "발행일"),
    f("tableOfContents", "목차 또는 책 소개", { multiline: true }),
  ],
}

/**
 * 기본 양식 → 바꿀 수 있는 양식일 때 C2 「이 소분류에서 양식이 바뀌는 경우」 문장 · 고르기 줄 보조 글.
 * 기획 v0.6 4장 표(❓ 소분류) 문구.
 */
export const NOTICE_FORM_SWITCH_GUIDES: Partial<
  Record<string, { when: string; short: string }>
> = {
  "건강기능식품>가공식품": {
    when: "건강기능식품 인증 마크가 없는 일반 식품이면 가공식품 양식을 써요.",
    short: "인증 마크가 없을 때",
  },
  "가공식품>건강기능식품": {
    when: "건강기능식품 인증 마크가 있으면 건강기능식품 양식을 써요.",
    short: "인증 마크가 있을 때",
  },
  "화장품>기타 재화": {
    when: "땀을 줄이는 액취방지제(의약외품)면 기타 재화 양식을 써요 · 허가번호를 꼭 적어 주세요.",
    short: "액취방지제(의약외품)일 때",
  },
  "가공식품>농수축산물": {
    when: "손질 · 냉동만 한 원물이면 농수축산물 양식을 써요.",
    short: "손질 · 냉동만 한 원물일 때",
  },
  "패션잡화>귀금속/보석/시계류": {
    when: "금 · 은 · 보석 소재면 귀금속/보석/시계류 양식을 써요.",
    short: "금 · 은 · 보석 소재일 때",
  },
  "소형전자>의료기기": {
    when: "의료기기 허가를 받은 제품이면 의료기기 양식을 써요.",
    short: "의료기기 허가를 받았을 때",
  },
  "기타 재화>소형전자": {
    when: "무선충전 기능이 있으면 소형전자 양식을 써요.",
    short: "무선충전 기능이 있을 때",
  },
  "소형전자>기타 재화": {
    when: "전기를 쓰지 않는 소품이면 기타 재화 양식을 써요.",
    short: "전기를 쓰지 않을 때",
  },
  "생활화학제품>살생물제품": {
    when: "항균 · 살균을 내세우면 살생물제품 양식을 써요.",
    short: "항균 · 살균을 내세울 때",
  },
}

/** 고시 카드 맨 아래 반품 제한 체크(Y-2 · Y-3) */
export const RETURN_RESTRICTION_LABEL =
  "개봉하거나 사용하면 단순 변심 반품이 안 돼요"

/** 켜면 아래 회색 한 줄 — 상품 상세에 붙는 문구(화장품이 아닌 양식은 앞의 「화장품은」 없이) */
export function returnRestrictionNotice(form: NoticeFormName) {
  const body =
    "포장을 개봉하거나 사용하면 상품 가치가 현저히 줄어 단순 변심 반품(청약철회)이 제한돼요. 상품 하자 · 오배송은 개봉했어도 반품할 수 있어요."
  return form === "화장품" ? `화장품은 ${body}` : body
}

/** 화장품 양식이면 처음부터 켜짐 · 다른 양식은 꺼짐(Y-2) */
export const returnRestrictedByDefault = (form: NoticeFormName) =>
  form === "화장품"

/**
 * 양식 칸 · 반품 제한 체크 · [고시 양식 안내] · 소분류 바꾸기 확인을 켤지.
 *
 * 서버가 아직 화장품 11칸만 저장한다(ProductNoticeRequest 고정 · noticeType 없음 · 판매자 DTO에
 * openedWithdrawalRestricted 없음). 그래서 배포본은 지금처럼 화장품 양식 하나로 두고,
 * DEV에서만 양식 22종을 그려 본다(공통 지침 「서버에 없는 값 · API」). 서버 AE · Y-2가 들어오면 true로.
 */
export const NOTICE_FORMS_ENABLED = import.meta.env.DEV
