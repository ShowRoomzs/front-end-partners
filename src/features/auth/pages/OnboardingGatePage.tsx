import { useEffect, useRef, useState, type ReactNode } from "react"
import { Controller, useForm, useWatch } from "react-hook-form"
import { useLocation, useNavigate } from "react-router-dom"
import { isAxiosError } from "axios"
import { cn } from "@/lib/utils"
import { AuthShell } from "@/common/components/Auth/AuthShell"
import { FormField } from "@/common/components/Auth/FormField"
import { authInputClass } from "@/common/components/Auth/authStyles"
import { AddressField } from "@/features/auth/components/AddressField"
import { NumberField } from "@/features/auth/components/NumberField"
import { NoticeBox } from "@/features/auth/components/NoticeBox"
import {
  authService,
  type OnboardingData,
} from "@/features/auth/services/authService"
import {
  validateRecipientContact,
  validateRecipientName,
} from "@/features/auth/utils/validationHelpers"
import { loadDaumPostcode } from "@/features/auth/utils/loadDaumPostcode"
import { useCookie } from "@/common/hooks/useCookie"
import { COOKIE_NAME } from "@/common/constants/cookie"
import { useMarketStore } from "@/common/stores/useMarketStore"
import {
  BIRTHDATE_FORMAT_ERROR,
  BIRTHDATE_PLACEHOLDER,
  BIRTHDATE_REQUIRED_ERROR,
  sanitizeBirthdateInput,
  validateBirthdate,
} from "@/features/auth/utils/representativeBirthdate"
import { BrandProfileImagePicker } from "@/features/storeManagement/components/BrandProfile/BrandProfileImagePicker"
import {
  EXCHANGE_DELIVERY_FEE,
  formatWon,
  RETURN_DELIVERY_FEE,
} from "@/features/storeManagement/constants/claimDeliveryFees"
import {
  BRAND_INTRO_HINT,
  BRAND_INTRO_MAX,
  BRAND_INTRO_PLACEHOLDER,
  BRAND_NAME_MAX,
  BRAND_PROFILE_ERROR,
  BRAND_SITE_HINT,
  BRAND_SITE_PLACEHOLDER,
  isBrandNameLengthOk,
  isValidSiteUrl,
} from "@/features/storeManagement/utils/brandProfileRules"

const SERVER_ERROR_MESSAGE =
  "일시적인 오류가 생겼어요. 잠시 후 다시 시도해 주세요."

/**
 * 맨 위 「브랜드 프로필」(시안 03 rev.9 · 요청서 Y-15) — 서버 계약에 아직 자리가 없어 **DEV에서만** 보여 준다.
 *
 * - 온보딩 제출(`SellerCompleteRegistrationRequest` · 서버 5fe54620)에 프로필 칸이 여전히 없다 — 배송 설정 · 생년월일뿐이다.
 * - 가입 때 적은 브랜드명을 미리 채워야 하는데, registerToken으로는 `GET /seller/basic-info/profile`을 읽을 수 없다
 *   (role 클레임이 없는 토큰) — 배포본에서 빈 칸을 띄우면 브랜드명을 다시 적게 만든다.
 *   프로필 저장(`PUT /seller/basic-info/profile`)은 카드 전체를 덮어써서 브랜드명을 모르고는 부를 수 없다.
 * 그래서 배포본은 이 섹션을 숨기고(프로필은 모두 선택 · 브랜드명은 가입값 그대로), 온보딩 뒤 기본정보 관리 › 계정에서 고친다.
 * DEV는 화면 확인용 목업 값으로 채우고 **서버에 보내지 않는다**. 서버가 프로필을 받게 되면 이 값을 켜고 제출에 붙인다.
 */
const SHOW_BRAND_PROFILE = import.meta.env.DEV
/** DEV 목업 — 가입 때 적은 브랜드명 자리 */
const DEV_MOCK_BRAND_NAME = import.meta.env.DEV ? "○○ 브랜드" : ""

// 폼은 전부 문자열로 다루고 제출 시점에만 숫자로 변환한다
// (빈 값과 0을 구분해야 하고, number 입력의 중간 상태를 그대로 보존하기 위함).
type OnboardingFormValues = {
  brandImageUrl: string | null
  brandName: string
  brandIntro: string
  brandSiteUrl: string
  representativeBirthdate: string
  recipientName: string
  contact: string
  address: string
  detailAddress: string
  defaultDeliveryFee: string
  freeShippingThreshold: string
  jejuSurcharge: string
  remoteAreaSurcharge: string
  shippingLeadDays: string
}

// 발송 기한 = 공구 마감 시각 + N영업일(기본 3 · 1~7). 상품 상세에 「공구 마감 후 N영업일 이내 발송」으로 고지된다.
// 서버 필드명은 아직 `shippingLeadDays`(구 「출고 소요일」)다.
const DEFAULT_SHIP_DUE_DAYS = "3"
const SHIP_DUE_MIN_DAYS = 1
const SHIP_DUE_MAX_DAYS = 7
const SHIP_DUE_HELP =
  "공구 마감 후 기준 · 최대 7영업일 · 소비자 상품 상세에 「공구 마감 후 N영업일 이내 발송」으로 자동 표시돼요 · 영업일 = 주말·공휴일 제외. 연휴가 끼면 기한이 그만큼 늦어져요"
const BIRTHDATE_HELP =
  "8자리 숫자 · 정산 대금 지급을 위한 결제대행사 등록에 필요해요 · 개인사업자 · 법인사업자 모두 필수"

// 수취인 이름에서 허용하지 않는 문자(이모지·숫자·특수문자)
const RECIPIENT_NAME_FILTER = /[^가-힣a-zA-Z\s]/g

const SectionTitle = ({ children }: { children: ReactNode }) => (
  <h2 className="mb-3 border-b border-sz-n-200 pb-2 text-[13px] font-semibold text-sz-n-900">
    {children}
  </h2>
)

const Required = () => <span className="ml-0.5 text-sz-danger-text">*</span>
const Optional = () => (
  <span className="ml-1 font-normal text-sz-n-400">(선택)</span>
)

/**
 * 승인 후 최초 로그인 시 강제 진입하는 활성화 게이트.
 *
 * 로그인 응답의 registerToken(5분 단명)을 라우터 state로 넘겨받아 제출에 사용한다.
 * 제출에 성공하면 서버가 isNewMember를 내리고 정식 토큰을 발급하므로,
 * 이후 로그인부터는 이 화면을 다시 만나지 않는다.
 */
export default function OnboardingGatePage() {
  const navigate = useNavigate()
  const location = useLocation()
  const { setRole } = useMarketStore()
  const [, setAccessToken] = useCookie<string>(COOKIE_NAME.ACCESS_TOKEN)
  const [, setRefreshToken] = useCookie<string>(COOKIE_NAME.REFRESH_TOKEN)

  const registerToken = (location.state as { registerToken?: string } | null)
    ?.registerToken

  const [serverError, setServerError] = useState<string | null>(null)

  // 한글 IME 조합 상태.
  // 조합 중에는 "ㅎ"·"호" 같은 미완성 음절이 잠시 input value에 실리는데,
  // 이걸 즉시 필터링하거나 검증하면 글자가 지워지고 에러가 깜빡여 한글 입력 자체가 불가능해진다.
  // state가 아니라 ref인 이유: 값이 바뀌어도 리렌더가 필요 없고,
  // rules.validate 클로저가 stale해도 ref는 호출 시점의 최신 값을 읽기 때문.
  const isComposingRef = useRef(false)

  const {
    control,
    handleSubmit,
    getValues,
    setValue,
    setFocus,
    setError,
    formState: { errors, isValid, isSubmitting },
  } = useForm<OnboardingFormValues>({
    // 실시간 검증 — 필수 7개(대표자 생년월일 · 수취인 4 · 기본 배송비 · 발송 기한)가 모두 유효해야 제출 버튼이 켜진다.
    // 반품비 · 교환비 입력은 없다 — 모든 브랜드 같은 금액을 읽기 전용으로 보여 준다(W-6)
    mode: "onChange",
    defaultValues: {
      brandImageUrl: null,
      brandName: DEV_MOCK_BRAND_NAME,
      brandIntro: "",
      brandSiteUrl: "",
      representativeBirthdate: "",
      recipientName: "",
      contact: "",
      address: "",
      detailAddress: "",
      defaultDeliveryFee: "",
      freeShippingThreshold: "",
      jejuSurcharge: "",
      remoteAreaSurcharge: "",
      shippingLeadDays: DEFAULT_SHIP_DUE_DAYS,
    },
  })

  // registerToken 없이 들어온 경우(직접 URL 접근·새로고침) — 토큰을 되살릴 방법이 없다.
  useEffect(() => {
    if (!registerToken) {
      navigate("/login", { replace: true })
    }
  }, [registerToken, navigate])

  // 주소 검색 완료 여부 — 상세 주소는 이 값이 있어야 입력할 수 있다.
  // watch() 대신 useWatch를 쓴다(watch는 매 렌더 새 함수를 반환해 메모이제이션이 깨짐).
  const address = useWatch({ control, name: "address" })
  const brandName = useWatch({ control, name: "brandName" })
  const brandIntro = useWatch({ control, name: "brandIntro" })

  if (!registerToken) {
    return null
  }

  const handleAddressSearch = async () => {
    try {
      await loadDaumPostcode()
    } catch {
      return // 스크립트 로드 실패 시 조용히 무시
    }
    if (!window.daum?.Postcode) return
    new window.daum.Postcode({
      oncomplete: data => {
        // 앱 로직 동일: J=지번, R=도로명
        const addr =
          data.userSelectedType === "J" ? data.jibunAddress : data.roadAddress
        setValue("address", addr, {
          shouldValidate: true,
          shouldDirty: true,
        })
        setFocus("detailAddress")
      },
    }).open()
  }

  const onSubmit = async () => {
    setServerError(null)
    const v = getValues()
    // 선택 항목은 미입력 시 null(서버가 0으로 처리하거나 비워둔다)
    const toOptionalNumber = (value: string) =>
      value.trim() === "" ? null : Number(value)

    const payload: OnboardingData = {
      recipientName: v.recipientName.trim(),
      contact: v.contact,
      address: v.address,
      detailAddress: v.detailAddress.trim(),
      defaultDeliveryFee: Number(v.defaultDeliveryFee),
      freeShippingThreshold: toOptionalNumber(v.freeShippingThreshold),
      jejuSurcharge: toOptionalNumber(v.jejuSurcharge),
      remoteAreaSurcharge: toOptionalNumber(v.remoteAreaSurcharge),
      shippingLeadDays: Number(v.shippingLeadDays),
      representativeBirthdate: v.representativeBirthdate,
    }

    try {
      const res = await authService.completeRegistration(registerToken, payload)
      // 제출 성공 = 온보딩 완료 + 정식 로그인
      setRole(res.role)
      setAccessToken(res.accessToken)
      setRefreshToken(res.refreshToken)
      navigate("/")
    } catch (err) {
      if (!isAxiosError(err) || !err.response) {
        setServerError(SERVER_ERROR_MESSAGE)
        return
      }
      const code = err.response.data?.code as string | undefined
      const message = err.response.data?.message as string | undefined

      // registerToken 만료(5분) — 다시 로그인해야 새 토큰을 받는다
      if (code === "REGISTER_EXPIRED") {
        navigate("/login", {
          replace: true,
          state: {
            info: "회원가입 유효 시간이 지났어요. 다시 로그인해 주세요.",
          },
        })
        return
      }
      // 생년월일 형식(서버 INVALID_BIRTHDAY_FORMAT · 미래 · 1900년 이전)은 그 칸 아래에 붙인다
      if (message?.includes("생년월일")) {
        setError("representativeBirthdate", {
          message: BIRTHDATE_FORMAT_ERROR,
        })
        setFocus("representativeBirthdate")
        return
      }
      setServerError(message ?? SERVER_ERROR_MESSAGE)
    }
  }

  return (
    <AuthShell width={480} subtitle="브랜드 파트너센터" align="top">
      <div className="mb-6 text-center">
        <h1 className="text-[16px] font-semibold text-sz-n-900">
          서비스 시작 전, 필수 정보를 입력해 주세요
        </h1>
        <p className="mt-1.5 text-[12px] text-sz-n-600">
          입력을 완료해야 파트너센터를 이용할 수 있어요.
        </p>
      </div>

      <form onSubmit={handleSubmit(onSubmit)} noValidate>
        {serverError && (
          <div
            role="alert"
            className="mb-5 rounded-[6px] bg-sz-warning-bg px-[13px] py-[11px] text-[11px] leading-[1.6] text-sz-warning-text [&_b]:font-semibold"
          >
            {serverError}
          </div>
        )}

        {SHOW_BRAND_PROFILE && (
          <>
            <SectionTitle>브랜드 프로필</SectionTitle>

            <Controller
              control={control}
              name="brandImageUrl"
              render={({ field }) => (
                <FormField
                  label={
                    <>
                      프로필 이미지
                      <Optional />
                    </>
                  }
                >
                  <div className="w-full">
                    <BrandProfileImagePicker
                      size={64}
                      value={field.value}
                      onChange={field.onChange}
                      // DEV 목업 — 서버에 올리지 않고 화면에만 붙인다(위 SHOW_BRAND_PROFILE 주석)
                      upload={async file => URL.createObjectURL(file)}
                      disabled={isSubmitting}
                    />
                  </div>
                </FormField>
              )}
            />

            <Controller
              control={control}
              name="brandName"
              rules={{
                // 비우면 문구 없이 [시작하기]만 꺼진다(시안 rev.7)
                validate: value =>
                  !SHOW_BRAND_PROFILE || isBrandNameLengthOk(value) || " ",
              }}
              render={({ field }) => (
                <FormField
                  label={
                    <>
                      브랜드명
                      <Required />
                    </>
                  }
                  htmlFor="brandName"
                  showError={false}
                  help="가입할 때 적은 이름이 들어가 있어요 · 2~20자 · 중복 불가"
                >
                  <input
                    id="brandName"
                    type="text"
                    maxLength={BRAND_NAME_MAX}
                    disabled={isSubmitting}
                    className={authInputClass(false, "pr-[60px]")}
                    {...field}
                  />
                  <span className="pointer-events-none absolute right-3 text-[11px] text-sz-n-400">
                    {brandName.length} / {BRAND_NAME_MAX}
                  </span>
                </FormField>
              )}
            />

            <Controller
              control={control}
              name="brandIntro"
              render={({ field }) => (
                <FormField
                  label={
                    <>
                      브랜드 소개
                      <Optional />
                    </>
                  }
                  htmlFor="brandIntro"
                >
                  <div className="w-full">
                    <textarea
                      id="brandIntro"
                      maxLength={BRAND_INTRO_MAX}
                      placeholder={BRAND_INTRO_PLACEHOLDER}
                      disabled={isSubmitting}
                      className="min-h-[96px] w-full resize-y rounded-[6px] border border-sz-n-300 px-3 py-[9px] text-[13px] leading-[1.6] text-sz-n-900 placeholder:text-sz-n-400 focus:border-sz-accent-500 focus:outline-none"
                      {...field}
                    />
                    <div className="mt-1.5 flex justify-between gap-3 text-[11px] text-sz-n-400">
                      <span className="text-sz-n-500">{BRAND_INTRO_HINT}</span>
                      <span className="shrink-0 tabular-nums">
                        {brandIntro.length} / {BRAND_INTRO_MAX}
                      </span>
                    </div>
                  </div>
                </FormField>
              )}
            />

            <Controller
              control={control}
              name="brandSiteUrl"
              rules={{
                validate: value =>
                  isValidSiteUrl(value) || BRAND_PROFILE_ERROR.siteUrl,
              }}
              render={({ field }) => (
                <FormField
                  label={
                    <>
                      브랜드 사이트 링크
                      <Optional />
                    </>
                  }
                  htmlFor="brandSiteUrl"
                  error={errors.brandSiteUrl?.message}
                  help={BRAND_SITE_HINT}
                >
                  <input
                    id="brandSiteUrl"
                    type="url"
                    placeholder={BRAND_SITE_PLACEHOLDER}
                    disabled={isSubmitting}
                    className={authInputClass(!!errors.brandSiteUrl)}
                    {...field}
                  />
                </FormField>
              )}
            />

            <div className="my-5 h-px bg-sz-n-200" />
          </>
        )}

        <SectionTitle>대표자 정보</SectionTitle>

        <Controller
          control={control}
          name="representativeBirthdate"
          rules={{
            required: BIRTHDATE_REQUIRED_ERROR,
            validate: validateBirthdate,
          }}
          render={({ field }) => (
            <FormField
              label={
                <>
                  대표자 생년월일
                  <Required />
                </>
              }
              htmlFor="representativeBirthdate"
              error={errors.representativeBirthdate?.message}
              help={BIRTHDATE_HELP}
            >
              <input
                id="representativeBirthdate"
                type="text"
                inputMode="numeric"
                autoComplete="off"
                maxLength={8}
                placeholder={BIRTHDATE_PLACEHOLDER}
                disabled={isSubmitting}
                className={authInputClass(!!errors.representativeBirthdate)}
                value={field.value}
                onBlur={field.onBlur}
                onChange={e =>
                  field.onChange(sanitizeBirthdateInput(e.target.value))
                }
              />
            </FormField>
          )}
        />

        <div className="my-5 h-px bg-sz-n-200" />

        <SectionTitle>반품 수취 주소</SectionTitle>

        <div className="grid grid-cols-2 gap-3">
          <Controller
            control={control}
            name="recipientName"
            rules={{
              required: "수취인 이름을 입력해 주세요.",
              // 조합 중인 자모는 검증에서 통과시킨다(조합이 끝나면 정상 음절이 된다).
              validate: value =>
                isComposingRef.current || validateRecipientName(value),
            }}
            render={({ field }) => (
              <FormField
                label={
                  <>
                    수취인 이름
                    <Required />
                  </>
                }
                htmlFor="recipientName"
                error={errors.recipientName?.message}
              >
                <input
                  id="recipientName"
                  type="text"
                  placeholder="담당자 이름"
                  disabled={isSubmitting}
                  className={authInputClass(!!errors.recipientName)}
                  value={field.value}
                  onBlur={field.onBlur}
                  onCompositionStart={() => {
                    isComposingRef.current = true
                  }}
                  // compositionend와 change의 발생 순서는 브라우저마다 다르므로
                  // 양쪽 모두에서 필터링해 어느 순서든 최종 값이 정제되게 한다.
                  onCompositionEnd={e => {
                    isComposingRef.current = false
                    field.onChange(
                      e.currentTarget.value.replace(RECIPIENT_NAME_FILTER, "")
                    )
                  }}
                  // 이모지·특수문자는 입력 즉시 걸러낸다.
                  // 단 조합 중에는 그대로 둔다 — 자모를 지우면 조합이 깨진다.
                  onChange={e =>
                    field.onChange(
                      isComposingRef.current
                        ? e.target.value
                        : e.target.value.replace(RECIPIENT_NAME_FILTER, "")
                    )
                  }
                />
              </FormField>
            )}
          />

          <Controller
            control={control}
            name="contact"
            rules={{
              required: "수취인 연락처를 입력해 주세요.",
              validate: validateRecipientContact,
            }}
            render={({ field }) => (
              <FormField
                label={
                  <>
                    수취인 연락처
                    <Required />
                  </>
                }
                htmlFor="contact"
                error={errors.contact?.message}
              >
                <input
                  id="contact"
                  type="tel"
                  placeholder="'-' 포함 10~11자리 숫자"
                  disabled={isSubmitting}
                  className={authInputClass(!!errors.contact)}
                  value={field.value}
                  onBlur={field.onBlur}
                  onChange={e =>
                    field.onChange(e.target.value.replace(/[^0-9-]/g, ""))
                  }
                />
              </FormField>
            )}
          />
        </div>

        <Controller
          control={control}
          name="address"
          rules={{ required: "주소를 검색해 입력해 주세요." }}
          render={({ field }) => (
            <FormField
              label={
                <>
                  주소
                  <Required />
                </>
              }
              htmlFor="address"
              error={errors.address?.message}
            >
              <AddressField
                id="address"
                value={field.value}
                onChange={field.onChange}
                onBlur={field.onBlur}
                hasError={!!errors.address}
                placeholder="우편번호 검색"
                disabled={isSubmitting}
                onSearchClick={handleAddressSearch}
                searchLabel="주소 검색"
                readOnly
              />
            </FormField>
          )}
        />

        <Controller
          control={control}
          name="detailAddress"
          rules={{ required: "상세 주소를 입력해 주세요." }}
          render={({ field }) => (
            <FormField
              label={
                <>
                  상세 주소
                  <Required />
                </>
              }
              htmlFor="detailAddress"
              error={errors.detailAddress?.message}
              help={address ? undefined : "주소 검색 완료 후 입력할 수 있어요."}
            >
              <input
                id="detailAddress"
                type="text"
                placeholder="상세 주소 입력"
                // 주소 검색 전에는 입력할 수 없다
                disabled={isSubmitting || !address}
                className={authInputClass(!!errors.detailAddress)}
                {...field}
              />
            </FormField>
          )}
        />

        <div className="my-5 h-px bg-sz-n-200" />

        <SectionTitle>배송·반품 정책</SectionTitle>

        <Controller
          control={control}
          name="defaultDeliveryFee"
          rules={{ required: "기본 배송비를 입력해 주세요." }}
          render={({ field }) => (
            <FormField
              label={
                <>
                  기본 배송비
                  <Required />
                </>
              }
              htmlFor="defaultDeliveryFee"
              error={errors.defaultDeliveryFee?.message}
            >
              <NumberField
                id="defaultDeliveryFee"
                value={field.value}
                onChange={field.onChange}
                onBlur={field.onBlur}
                hasError={!!errors.defaultDeliveryFee}
                placeholder="3000"
                disabled={isSubmitting}
                suffix="원"
              />
            </FormField>
          )}
        />

        <Controller
          control={control}
          name="freeShippingThreshold"
          render={({ field }) => (
            <FormField
              label={
                <>
                  무료배송 기준금액
                  <Optional />
                </>
              }
              htmlFor="freeShippingThreshold"
            >
              <NumberField
                id="freeShippingThreshold"
                value={field.value}
                onChange={field.onChange}
                onBlur={field.onBlur}
                placeholder="0"
                disabled={isSubmitting}
                suffix="원"
              />
            </FormField>
          )}
        />

        <Controller
          control={control}
          name="jejuSurcharge"
          render={({ field }) => (
            <FormField
              label={
                <>
                  제주 추가비
                  <Optional />
                </>
              }
              htmlFor="jejuSurcharge"
            >
              <NumberField
                id="jejuSurcharge"
                value={field.value}
                onChange={field.onChange}
                onBlur={field.onBlur}
                placeholder="0"
                disabled={isSubmitting}
                suffix="원"
              />
            </FormField>
          )}
        />

        <Controller
          control={control}
          name="remoteAreaSurcharge"
          render={({ field }) => (
            <FormField
              label={
                <>
                  도서산간 추가비
                  <Optional />
                </>
              }
              htmlFor="remoteAreaSurcharge"
            >
              <NumberField
                id="remoteAreaSurcharge"
                value={field.value}
                onChange={field.onChange}
                onBlur={field.onBlur}
                placeholder="0"
                disabled={isSubmitting}
                suffix="원"
              />
            </FormField>
          )}
        />

        <Controller
          control={control}
          name="shippingLeadDays"
          rules={{
            required: "발송 기한을 입력해 주세요.",
            // 서버는 @Min(1)만 검사한다 — 상한 7영업일은 운영정책(시안 [근거 대기])이라 화면에서 막는다
            validate: value => {
              const days = Number(value)
              return (
                (days >= SHIP_DUE_MIN_DAYS && days <= SHIP_DUE_MAX_DAYS) ||
                `발송 기한은 ${SHIP_DUE_MIN_DAYS}~${SHIP_DUE_MAX_DAYS}영업일로 입력해 주세요.`
              )
            },
          }}
          render={({ field }) => (
            <FormField
              label={
                <>
                  발송 기한
                  <Required />
                </>
              }
              htmlFor="shippingLeadDays"
              error={errors.shippingLeadDays?.message}
              help={SHIP_DUE_HELP}
            >
              {/* 시안: 「공구 마감 후 [N 영업일] 이내」 한 줄 */}
              <div className="flex w-full items-center gap-2">
                <span className="shrink-0 text-[12px] text-sz-n-600">
                  공구 마감 후
                </span>
                <div className="min-w-0 flex-1">
                  <NumberField
                    id="shippingLeadDays"
                    value={field.value}
                    onChange={field.onChange}
                    onBlur={field.onBlur}
                    hasError={!!errors.shippingLeadDays}
                    disabled={isSubmitting}
                    suffix="영업일"
                  />
                </div>
                <span className="shrink-0 text-[12px] text-sz-n-600">이내</span>
              </div>
            </FormField>
          )}
        />

        {/*
          반품 · 교환 배송비 — 모든 브랜드 같은 금액 · 입력 칸 없음(시안 rev.6 · 요청서 W-6).
          서버 값(기본정보 배송 정책 `returnDeliveryFee` · `exchangeDeliveryFee`)은 로그인 토큰이 있어야 읽히고
          registerToken으로 읽을 공개 API가 없어 상수(서버 설정 기본값 3,000 · 6,000과 같음)를 쓴다.
        */}
        <NoticeBox className="mb-3">
          <b>
            반품 배송비 {formatWon(RETURN_DELIVERY_FEE)} · 교환 배송비{" "}
            {formatWon(EXCHANGE_DELIVERY_FEE)}
          </b>
          은 모든 브랜드가 같아요. 반품 · 교환 상품은 착불로 받아요.
        </NoticeBox>

        <NoticeBox className="mb-5">
          {SHOW_BRAND_PROFILE
            ? "브랜드 프로필과 배송·반품 정책은"
            : "배송·반품 정책은"}{" "}
          여기서 처음 정한 뒤에도 <b>기본정보 관리</b>에서 계속 고칠 수 있어요.
          저장 후 결제된 주문부터 적용돼요. 이미 접수된 주문은 기존 값이
          유지돼요.
        </NoticeBox>

        <button
          type="submit"
          disabled={!isValid || isSubmitting}
          className={cn(
            "flex h-[38px] w-full items-center justify-center gap-2 rounded-[6px] px-5 text-[13px] font-medium transition-colors",
            !isValid || isSubmitting
              ? "cursor-not-allowed border border-sz-n-200 bg-sz-n-100 text-sz-n-400"
              : "bg-sz-auth-action text-white hover:bg-sz-auth-action-hover"
          )}
        >
          {isSubmitting && (
            <span className="inline-block h-3.5 w-3.5 animate-spin rounded-full border-2 border-white/35 border-t-white" />
          )}
          시작하기
        </button>
      </form>
    </AuthShell>
  )
}
