import Notice from "@/common/components/Notice/Notice"
import { Button } from "@/components/ui/button"
import {
  StoreButtonRow,
  StoreField,
  StoreFormCard,
  StoreHint,
  StoreSection,
  STORE_BUTTON_CLASS,
  STORE_INPUT_CLASS,
} from "@/features/storeManagement/components/StoreFormLayout/StoreFormLayout"
import {
  EXCHANGE_DELIVERY_FEE,
  formatWon,
  RETURN_DELIVERY_FEE,
} from "@/features/storeManagement/constants/claimDeliveryFees"
import { BASIC_INFO_QUERY_KEYS } from "@/features/storeManagement/constants/queryKeys"
import {
  basicInfoService,
  type DeliveryPolicyResponse,
} from "@/features/storeManagement/services/basicInfoService"
import { cn } from "@/lib/utils"
import { useQuery, useQueryClient } from "@tanstack/react-query"
import { useEffect, useState, type ReactNode } from "react"
import toast from "@/common/lib/toast"

interface FormState {
  defaultDeliveryFee: string
  freeShippingThreshold: string
  jejuSurcharge: string
  remoteAreaSurcharge: string
  shippingLeadDays: string
}

type FormKey = keyof FormState

/** 서버 검사(`UpdateDeliveryPolicyRequest`): 발송 기한 1~7영업일 */
const SHIP_DUE_MIN = 1
const SHIP_DUE_MAX = 7

const toText = (value: number | null | undefined) =>
  value === null || value === undefined ? "" : String(value)

function toForm(policy: DeliveryPolicyResponse): FormState {
  return {
    defaultDeliveryFee: toText(policy.defaultDeliveryFee),
    freeShippingThreshold: toText(policy.freeShippingThreshold),
    jejuSurcharge: toText(policy.jejuSurcharge),
    remoteAreaSurcharge: toText(policy.remoteAreaSurcharge),
    shippingLeadDays: String(policy.shippingLeadDays),
  }
}

/** 금액 칸은 시안처럼 천 단위 쉼표로 보여 주고, 상태에는 숫자만 둔다 */
function withComma(value: string) {
  return value === "" ? "" : Number(value).toLocaleString("ko-KR")
}

/**
 * 기본정보 관리 › 배송·반품 정책(ui-partner-06 5-A) — `GET/PUT /v1/seller/basic-info/delivery-policy`.
 *
 * 사업자 정보·정산 계좌와 달리 **브랜드가 바로 고친다**(운영팀 검토 없음) — 영업 조건이지 법정
 * 신원정보가 아니다. 저장한 값은 **이후 접수되는 주문에만** 적용된다(주문 시점 값 고정).
 *
 * 반품비·교환비 입력은 없다 — 모든 브랜드 같은 금액(반품 3,000원 · 교환 6,000원)을 읽기 전용으로 보여 준다(시안 rev.15 · 요청서 W-6).
 * 금액은 서버 응답(`returnDeliveryFee` · `exchangeDeliveryFee` · 61 계획 15-3)을 쓰고 저장 요청에는 넣지 않는다.
 * 제주 추가비는 서버 응답에 그 칸이 있을 때만 둔다(그 값을 모르는 서버는 저장 요청에서 버린다).
 * 무료배송 기준금액은 비우면 「무료배송 없음」(null)이다.
 */
export default function ShippingPolicyTab() {
  const queryClient = useQueryClient()
  const { data, isLoading, isError, refetch } = useQuery({
    queryKey: [BASIC_INFO_QUERY_KEYS.SHIPPING_POLICY],
    queryFn: basicInfoService.getDeliveryPolicy,
  })
  const [form, setForm] = useState<FormState | null>(null)
  const [touched, setTouched] = useState(false)
  const [isSaving, setIsSaving] = useState(false)

  useEffect(() => {
    if (data) setForm(toForm(data))
  }, [data])

  if (isError) {
    return (
      <StoreFormCard title="배송·반품 정책">
        <div className="flex items-center gap-3 p-5 text-[12px] text-sz-n-500">
          배송·반품 정책을 불러오지 못했어요.
          <Button
            type="button"
            variant="outline"
            size="sm"
            className={STORE_BUTTON_CLASS}
            onClick={() => refetch()}
          >
            다시 시도
          </Button>
        </div>
      </StoreFormCard>
    )
  }

  if (isLoading || !form || !data) {
    return (
      <StoreFormCard title="배송·반품 정책">
        <div className="p-5 text-[12px] text-sz-n-500">불러오는 중…</div>
      </StoreFormCard>
    )
  }

  const set = (key: FormKey, raw: string) =>
    setForm(prev =>
      prev
        ? {
            ...prev,
            [key]: raw.replace(/[^0-9]/g, "").replace(/^0+(?=\d)/, ""),
          }
        : prev
    )

  const leadDays = Number(form.shippingLeadDays)
  const leadDaysOutOfRange = leadDays < SHIP_DUE_MIN || leadDays > SHIP_DUE_MAX
  const leadDaysError =
    form.shippingLeadDays === ""
      ? "발송 기한을 입력해 주세요."
      : leadDaysOutOfRange
        ? `발송 기한은 ${SHIP_DUE_MIN}~${SHIP_DUE_MAX}영업일로 입력해 주세요.`
        : undefined
  // 필수 미입력은 문구 없이 [저장]만 비활성 — 범위 위반(발송 기한)만 문구를 띄운다
  const requiredFilled =
    form.defaultDeliveryFee !== "" && form.shippingLeadDays !== ""
  const isDirty = JSON.stringify(form) !== JSON.stringify(toForm(data))
  // 바꾼 것이 없어도 [취소] · [저장]은 켜져 있다(5-A) — 눌러도 보내지 않는다
  const canSave = requiredFilled && !leadDaysOutOfRange

  const optionalNumber = (value: string) =>
    value === "" ? null : Number(value)
  const hasJeju = data.jejuSurcharge !== undefined

  const handleSave = async () => {
    setTouched(true)
    if (!canSave || !isDirty || isSaving) return
    setIsSaving(true)
    try {
      await basicInfoService.updateDeliveryPolicy({
        shippingLeadDays: leadDays,
        defaultDeliveryFee: Number(form.defaultDeliveryFee),
        freeShippingThreshold: optionalNumber(form.freeShippingThreshold),
        ...(hasJeju && { jejuSurcharge: optionalNumber(form.jejuSurcharge) }),
        remoteAreaSurcharge: optionalNumber(form.remoteAreaSurcharge),
      })
      toast.success("배송·반품 정책을 저장했어요", {
        description: "이제부터 결제되는 주문에 적용돼요",
      })
      // 서버가 도서산간 미입력을 0으로 저장하고 발송 문구를 다시 만든다 — 저장값을 다시 읽는다
      await queryClient.invalidateQueries({
        queryKey: [BASIC_INFO_QUERY_KEYS.SHIPPING_POLICY],
      })
    } catch {
      // 검증 실패(400 INVALID_INPUT)는 인터셉터가 서버 문구로 토스트 처리
    } finally {
      setIsSaving(false)
    }
  }

  const money = (key: FormKey) => (
    <div className="relative flex w-[222px] max-w-full items-center">
      <input
        type="text"
        inputMode="numeric"
        value={withComma(form[key])}
        placeholder="0"
        onChange={event => set(key, event.target.value)}
        className={cn(
          "w-full rounded-[6px] border border-sz-n-300 bg-white pr-[34px] text-[13px] tabular-nums text-sz-n-900 focus:border-sz-accent-500 focus:outline-none",
          STORE_INPUT_CLASS
        )}
      />
      <span className="pointer-events-none absolute right-3 text-[12px] text-sz-n-500">
        원
      </span>
    </div>
  )

  const showLeadError =
    leadDaysError && (touched || form.shippingLeadDays !== "")

  return (
    <StoreFormCard title="배송·반품 정책">
      <StoreSection title="배송비">
        <StoreField label="기본 배송비" required>
          {money("defaultDeliveryFee")}
        </StoreField>
        <StoreField
          label={<Optional>무료배송 기준금액</Optional>}
          hint="0원이면 무료배송을 적용하지 않아요."
        >
          {money("freeShippingThreshold")}
        </StoreField>
      </StoreSection>

      <StoreSection title="권역 추가비">
        {hasJeju && (
          <StoreField label={<Optional>제주 추가비</Optional>}>
            {money("jejuSurcharge")}
          </StoreField>
        )}
        <StoreField label={<Optional>도서산간 추가비</Optional>}>
          {money("remoteAreaSurcharge")}
        </StoreField>
        <StoreHint>
          우편번호로 자동 분류{hasJeju && " · 겹치면 제주 추가비"}
        </StoreHint>
      </StoreSection>

      <StoreSection title="출고">
        <StoreField
          label="발송 기한"
          required
          error={showLeadError ? leadDaysError : undefined}
          hint={
            <>
              최대 7영업일 · 상품 상세에 자동 표시{" "}
              {/* 시안 V-7 — 긴 안내는 「?」에 올리면 보인다 */}
              <span
                tabIndex={0}
                title={`공구 종료 후 기준 · 영업일 = 주말·공휴일 제외. 연휴가 끼면 기한이 그만큼 늦어져요. 판매 관리의 발송 기한도 이 값으로 계산돼요. 소비자 상품 상세 표시 문구(저장된 값): 「${data.shipDueText}」`}
                className="inline-flex h-3.5 w-3.5 cursor-help items-center justify-center rounded-full border border-sz-n-300 text-[9px] text-sz-n-500"
              >
                ?
              </span>
            </>
          }
        >
          <div className="flex items-center gap-2">
            <span className="shrink-0 text-[12px] text-sz-n-600">
              공구 종료 후
            </span>
            <div className="relative flex w-[222px] max-w-full items-center">
              <input
                type="text"
                inputMode="numeric"
                value={form.shippingLeadDays}
                placeholder="0"
                maxLength={1}
                onChange={event => set("shippingLeadDays", event.target.value)}
                onBlur={() => setTouched(true)}
                className={cn(
                  "w-full rounded-[6px] border bg-white pr-[52px] text-[13px] tabular-nums text-sz-n-900 focus:border-sz-accent-500 focus:outline-none",
                  STORE_INPUT_CLASS,
                  showLeadError ? "border-sz-danger-text" : "border-sz-n-300"
                )}
              />
              <span className="pointer-events-none absolute right-3 text-[12px] text-sz-n-500">
                영업일
              </span>
            </div>
            <span className="shrink-0 text-[12px] text-sz-n-600">이내</span>
          </div>
        </StoreField>
      </StoreSection>

      {/* 시안 rev.15 · 요청서 W-6 — 모든 브랜드 같은 금액 · 읽기 전용 · 회수는 전부 착불 */}
      <section className="border-b border-sz-n-100 p-5">
        <h3 className="mb-4 text-[13px] font-semibold text-sz-n-900">
          반품·교환 배송비
          <span className="ml-2 text-[11px] font-normal text-sz-n-500">
            모든 브랜드 같은 금액 · 반품·교환 상품은 착불로 받아요
          </span>
        </h3>
        <dl className="grid grid-cols-[150px_1fr] items-baseline gap-x-3 gap-y-2.5">
          <dt className="text-[12px] text-sz-n-600">반품 배송비</dt>
          <dd className="text-[13px] text-sz-n-900">
            {formatWon(data.returnDeliveryFee ?? RETURN_DELIVERY_FEE)}
            <span className="ml-2 text-[11px] text-sz-n-500">편도</span>
          </dd>
          <dt className="text-[12px] text-sz-n-600">교환 배송비</dt>
          <dd className="text-[13px] text-sz-n-900">
            {formatWon(data.exchangeDeliveryFee ?? EXCHANGE_DELIVERY_FEE)}
            <span className="ml-2 text-[11px] text-sz-n-500">왕복</span>
          </dd>
        </dl>
        {/* 시안 `.rs` — 110px 굵은 머리 + 설명 */}
        <dl className="mt-3.5 grid grid-cols-[110px_1fr] gap-x-3 gap-y-1.5 text-[12px] text-sz-n-700">
          <dt className="font-semibold text-sz-n-900">단순 변심 반품</dt>
          <dd>반품 배송비를 환불액에서 차감</dd>
          <dt className="font-semibold text-sz-n-900">단순 변심 교환</dt>
          <dd>교환 배송비를 소비자가 결제</dd>
          <dt className="font-semibold text-sz-n-900">불량 · 오배송</dt>
          <dd>브랜드 부담</dd>
        </dl>
      </section>
      <div className="px-5 pt-4">
        <Notice
          tone="info"
          className="text-sz-n-700 [&_b]:font-semibold [&_b]:text-sz-n-900"
        >
          <b>저장 후 결제된 주문부터 적용</b>돼요.
        </Notice>
      </div>

      <StoreButtonRow>
        <Button
          type="button"
          variant="outline"
          size="sm"
          className={STORE_BUTTON_CLASS}
          disabled={isSaving}
          onClick={() => {
            setForm(toForm(data))
            setTouched(false)
          }}
        >
          취소
        </Button>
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
      </StoreButtonRow>
    </StoreFormCard>
  )
}

/** 시안 `.flab` 뒤의 「(선택)」 — 11px 보통 굵기 회색 */
function Optional({ children }: { children: ReactNode }) {
  return (
    <>
      {children}{" "}
      <span className="text-[11px] font-normal text-sz-n-500">(선택)</span>
    </>
  )
}
