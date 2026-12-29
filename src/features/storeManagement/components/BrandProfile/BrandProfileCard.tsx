import { QUERY_KEYS } from "@/common/constants/queryKeys"
import toast from "@/common/lib/toast"
import { Button } from "@/components/ui/button"
import { BrandProfileImagePicker } from "@/features/storeManagement/components/BrandProfile/BrandProfileImagePicker"
import {
  StoreField,
  StoreFormCard,
  STORE_BUTTON_CLASS,
  STORE_INPUT_CLASS,
} from "@/features/storeManagement/components/StoreFormLayout/StoreFormLayout"
import { BASIC_INFO_QUERY_KEYS } from "@/features/storeManagement/constants/queryKeys"
import { brandProfileService } from "@/features/storeManagement/services/brandProfileService"
import {
  getFieldErrorCode,
  getFieldErrorMessage,
} from "@/features/storeManagement/utils/apiFieldError"
import {
  BRAND_INTRO_HINT,
  BRAND_INTRO_MAX,
  BRAND_INTRO_PLACEHOLDER,
  BRAND_NAME_HINT,
  BRAND_NAME_MAX,
  BRAND_PROFILE_ERROR,
  BRAND_SITE_HINT,
  BRAND_SITE_PLACEHOLDER,
  imageUploadErrorMessage,
  isBrandNameFormatOk,
  isValidSiteUrl,
} from "@/features/storeManagement/utils/brandProfileRules"
import { cn } from "@/lib/utils"
import { useQuery, useQueryClient } from "@tanstack/react-query"
import { useEffect, useState } from "react"

/** 저장 때 서버가 브랜드명으로 거절하는 코드 — 칸 아래에 붙인다 */
const NAME_ERROR_CODES = ["DUPLICATE_MARKET_NAME", "INVALID_BRAND_NAME_FORMAT"]

interface ProfileForm {
  imageUrl: string | null
  name: string
  intro: string
  site: string
}

/**
 * 기본정보 관리 › 계정 맨 위 「브랜드 프로필」 카드(시안 06 rev.19 4-A · 4-P1 ~ 4-P4 · 1220 Y-15 · 1229 AK-53).
 *
 * - 바뀐 값이 있을 때만 [저장] · 운영팀 검토 없이 바로 반영 + 토스트 「브랜드 프로필을 저장했어요」
 * - 오류 문구는 브랜드명 중복 · 쓸 수 없는 글자나 길이(4-P3b · 칸을 벗어난 뒤부터) · 이미지 형식 · 용량 · 사이트 주소 형식만(브랜드명을 비우면 문구 없이 [저장]만 꺼짐)
 * - 이미지는 고르면 위치 조정 창 → 정사각으로 바로 올려 두고, [저장]을 눌러야 프로필에 붙는다
 *
 * 서버 연결은 `brandProfileService` 주석 참고(`/seller/basic-info/profile` 한 곳 · 카드 전체 저장).
 */
export default function BrandProfileCard() {
  const queryClient = useQueryClient()
  const profileQuery = useQuery({
    queryKey: [BASIC_INFO_QUERY_KEYS.BRAND_PROFILE],
    queryFn: brandProfileService.get,
  })
  const profile = profileQuery.data

  const initial: ProfileForm | null = profile
    ? {
        imageUrl: profile.marketImageUrl || null,
        name: profile.marketName ?? "",
        intro: profile.marketDescription ?? "",
        site: profile.brandSiteUrl ?? "",
      }
    : null

  const [form, setForm] = useState<ProfileForm | null>(null)
  const [siteTouched, setSiteTouched] = useState(false)
  const [nameTouched, setNameTouched] = useState(false)
  /** 이름 확인 결과(중복 · 형식) — 확인한 이름과 함께 둬서 이름을 고치면 저절로 풀린다 */
  const [nameCheck, setNameCheck] = useState<{
    name: string
    message: string
  } | null>(null)
  const [formError, setFormError] = useState<string | null>(null)
  const [isSaving, setIsSaving] = useState(false)

  // 서버 값이 (다시) 오면 입력을 그 값으로 맞춘다 — 저장 뒤 다시 읽을 때도 같다
  const initialKey = initial ? JSON.stringify(initial) : null
  useEffect(() => {
    if (initialKey) setForm(JSON.parse(initialKey) as ProfileForm)
  }, [initialKey])

  if (!initial || !form) {
    return (
      <div className="mb-4">
        <StoreFormCard>
          <CardHeader />
          <div className="p-5 text-[12px] text-sz-n-500">
            {profileQuery.isError
              ? "브랜드 프로필을 불러오지 못했어요."
              : "불러오는 중…"}
          </div>
        </StoreFormCard>
      </div>
    )
  }

  const set = <K extends keyof ProfileForm>(key: K, value: ProfileForm[K]) => {
    setForm(prev => (prev ? { ...prev, [key]: value } : prev))
    setFormError(null)
  }

  const trimmedName = form.name.trim()
  const nameChanged = trimmedName !== initial.name
  const imageChanged = form.imageUrl !== initial.imageUrl
  const introChanged = form.intro !== initial.intro
  const siteChanged = form.site.trim() !== initial.site
  const isDirty = nameChanged || imageChanged || introChanged || siteChanged

  const nameFormatOk = isBrandNameFormatOk(trimmedName)
  const nameError = !nameChanged
    ? undefined
    : nameTouched && trimmedName && !nameFormatOk
      ? BRAND_PROFILE_ERROR.nameFormat
      : nameCheck?.name === trimmedName
        ? nameCheck.message
        : undefined
  const siteValid = isValidSiteUrl(form.site)
  const siteError =
    siteTouched && !siteValid ? BRAND_PROFILE_ERROR.siteUrl : undefined

  const canSave = isDirty && nameFormatOk && siteValid && !nameError

  /** blur 때 미리 확인(서버 profile/check-name · 중복 · 형식) — 저장 때 서버가 한 번 더 본다 */
  const checkNameOnBlur = async () => {
    setNameTouched(true)
    if (!nameChanged || !nameFormatOk) return
    try {
      const res = await brandProfileService.checkName(trimmedName)
      setNameCheck(
        res.available
          ? null
          : {
              name: trimmedName,
              message:
                res.code === "DUPLICATE"
                  ? BRAND_PROFILE_ERROR.duplicateName
                  : res.message,
            }
      )
    } catch {
      // 확인을 못 해도 저장 때 서버가 막는다
    }
  }

  const handleSave = async () => {
    setSiteTouched(true)
    if (!canSave || isSaving) return
    setIsSaving(true)
    setFormError(null)
    try {
      // 카드 전체를 덮어쓴다 — 바꾸지 않은 칸도 지금 값을 그대로 보낸다(빈 문자열 = 지움)
      await brandProfileService.update({
        marketImageUrl: form.imageUrl ?? "",
        marketName: trimmedName,
        marketDescription: form.intro,
        brandSiteUrl: form.site.trim(),
      })
      toast.success("브랜드 프로필을 저장했어요")
      setSiteTouched(false)
      setNameTouched(false)
      await Promise.all([
        queryClient.invalidateQueries({
          queryKey: [BASIC_INFO_QUERY_KEYS.BRAND_PROFILE],
        }),
        queryClient.invalidateQueries({
          queryKey: [BASIC_INFO_QUERY_KEYS.BUSINESS],
        }),
        // 탑바 브랜드명 · 이미지(App.tsx → useMarketStore)
        queryClient.invalidateQueries({ queryKey: [QUERY_KEYS.MARKET_INFO] }),
      ])
    } catch (err) {
      const code = getFieldErrorCode(err)
      if (code && NAME_ERROR_CODES.includes(code)) {
        setNameCheck({
          name: trimmedName,
          message:
            code === "DUPLICATE_MARKET_NAME"
              ? BRAND_PROFILE_ERROR.duplicateName
              : getFieldErrorMessage(err, BRAND_PROFILE_ERROR.nameFormat),
        })
      } else {
        setFormError(
          getFieldErrorMessage(
            err,
            "브랜드 프로필을 저장하지 못했어요. 다시 시도해 주세요."
          )
        )
      }
    } finally {
      setIsSaving(false)
    }
  }

  const inputClass = (hasError: boolean) =>
    cn(
      "w-full rounded-[6px] border bg-white text-[13px] text-sz-n-900 focus:border-sz-accent-500 focus:outline-none",
      STORE_INPUT_CLASS,
      hasError ? "border-sz-danger-text" : "border-sz-n-300"
    )

  return (
    <div className="mb-4">
      <StoreFormCard>
        <CardHeader />
        <section className="border-b border-sz-n-100 p-5">
          {/* 시안 `.bp-flab` — 원(72px) 가운데에 라벨을 맞춘다 */}
          <div className="mb-3 flex items-start gap-3">
            <div className="w-[150px] shrink-0 pt-[26px] text-[12px] text-sz-n-600">
              프로필 이미지
            </div>
            <div className="min-w-0 flex-1">
              <BrandProfileImagePicker
                value={form.imageUrl}
                upload={brandProfileService.uploadImage}
                uploadErrorMessage={err =>
                  imageUploadErrorMessage(getFieldErrorCode(err))
                }
                onChange={url => set("imageUrl", url)}
                disabled={isSaving}
              />
            </div>
          </div>

          <StoreField
            label="브랜드명"
            required
            error={nameError}
            hint={
              nameError
                ? undefined
                : `${BRAND_NAME_HINT} · 인플루언서와 소비자에게 보이는 이름이에요`
            }
          >
            <div className="relative">
              <input
                type="text"
                value={form.name}
                maxLength={BRAND_NAME_MAX}
                onChange={e => set("name", e.target.value)}
                onBlur={checkNameOnBlur}
                className={cn(inputClass(!!nameError), "pr-[60px]")}
              />
              <span className="pointer-events-none absolute top-1/2 right-2.5 -translate-y-1/2 text-[11px] text-sz-n-400">
                {form.name.length} / {BRAND_NAME_MAX}
              </span>
            </div>
          </StoreField>

          <StoreField label="브랜드 소개">
            <textarea
              value={form.intro}
              maxLength={BRAND_INTRO_MAX}
              placeholder={BRAND_INTRO_PLACEHOLDER}
              onChange={e => set("intro", e.target.value)}
              className="min-h-[84px] w-full resize-y rounded-[6px] border border-sz-n-300 bg-white px-2.5 py-1.5 text-[13px] leading-[1.6] text-sz-n-900 placeholder:text-sz-n-400 focus:border-sz-accent-500 focus:outline-none"
            />
            <div className="mt-1.5 flex justify-between gap-3 text-[11px] text-sz-n-400">
              <span className="text-sz-n-500">{BRAND_INTRO_HINT}</span>
              <span className="shrink-0 tabular-nums">
                {form.intro.length} / {BRAND_INTRO_MAX.toLocaleString()}
              </span>
            </div>
          </StoreField>

          <StoreField
            label="브랜드 사이트 링크"
            error={siteError}
            hint={
              siteError ? undefined : `${BRAND_SITE_HINT} · 비우면 버튼 숨김`
            }
          >
            <input
              type="url"
              value={form.site}
              placeholder={BRAND_SITE_PLACEHOLDER}
              onChange={e => set("site", e.target.value)}
              onBlur={() => setSiteTouched(true)}
              className={inputClass(!!siteError)}
            />
          </StoreField>
        </section>

        {formError && (
          <p
            role="alert"
            className="px-5 pt-3 text-right text-[12px] text-sz-danger-text"
          >
            {formError}
          </p>
        )}
        <div className="flex items-center justify-end gap-2.5 p-5">
          <Button
            type="button"
            size="sm"
            className={STORE_BUTTON_CLASS}
            disabled={!canSave}
            isLoading={isSaving}
            onClick={handleSave}
          >
            저장
          </Button>
        </div>
      </StoreFormCard>
    </div>
  )
}

/** 시안 `.card-h` + `.sec-n` */
function CardHeader() {
  return (
    <div className="border-b border-sz-n-200 px-5 py-4 text-[16px] font-semibold text-sz-n-900">
      브랜드 프로필
      <span className="ml-2 text-[11px] font-normal text-sz-n-500">
        인플루언서와 소비자에게 보이는 정보
      </span>
    </div>
  )
}
