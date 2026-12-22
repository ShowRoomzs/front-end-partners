import {
  confirm,
  type ConfirmOptions,
} from "@/common/components/ConfirmModal/confirm"
import { NoticeFormGuideModal } from "@/features/productManagement/components/NoticeFormModals/NoticeFormModals"
import ProductDeleteModal from "@/features/productManagement/components/ProductDeleteModal/ProductDeleteModal"
import {
  DEFAULT_NOTICE_FORM,
  NOTICE_FORMS_ENABLED,
  returnRestrictedByDefault,
  type NoticeFormName,
} from "@/features/productManagement/constants/noticeForms"
import {
  buildNoticeRequest,
  carryNoticeValues,
  categoryNoticeInfo,
  parseNotice,
  type NoticeValues,
} from "@/features/productManagement/utils/noticeForm"
import Form from "@/common/components/Form/Form"
import type { CategoryValue } from "@/common/components/Form/FormCategorySelector"
import { useCustomBlocker } from "@/common/hooks/useCustomBlocker"
import { useGetCategory } from "@/common/hooks/useGetCategory"
import { queryClient } from "@/common/lib/queryClient"
import { getCategoryHierarchy } from "@/common/utils/getCategoryHierarchy"
import { Button } from "@/components/ui/button"
import { useGetMarketInfo } from "@/features/auth/hooks/useGetMarketInfo"
import CategoryForm from "@/features/productManagement/components/CategoryForm/CategoryForm"
import CoverImagesForm from "@/features/productManagement/components/CoverImagesForm/CoverImagesForm"
import DescriptionForm from "@/features/productManagement/components/DescriptionForm/DescriptionForm"
import OptionCombinationsForm from "@/features/productManagement/components/OptionCombinationsForm/OptionCombinationsForm"
import OptionGroupsForm from "@/features/productManagement/components/OptionGroupsForm/OptionGroupsForm"
import ProductNameForm from "@/features/productManagement/components/ProductNameForm/ProductNameForm"
import ProductNoticeForm from "@/features/productManagement/components/ProductNoticeForm/ProductNoticeForm"
import {
  ProductFormCard,
  ProductSection,
} from "@/features/productManagement/components/ProductFormLayout/ProductFormLayout"
import ProductStatusRail from "@/features/productManagement/components/ProductStatusRail/ProductStatusRail"
import RegularPriceForm from "@/features/productManagement/components/RegularPriceForm/RegularPriceForm"
import SaveButton from "@/features/productManagement/components/SaveButton/SaveButton"
import SellerProductCodeForm from "@/features/productManagement/components/SellerProductCodeForm/SellerProductCodeForm"
import TitleImageForm from "@/features/productManagement/components/TitleImageForm/TitleImageForm"
import {
  DELETE_BLOCKED_TOOLTIP,
  PRODUCT_DISPLAY_STATUS,
  PRODUCT_GROUP_BUY_STATUS,
} from "@/features/productManagement/constants/params"
import { PRODUCT_QUERY_KEYS } from "@/features/productManagement/constants/queryKeys"
import { REDISPLAY_BLOCKED_NOTICE } from "@/features/productManagement/constants/suspension"
import { useGetProductDetail } from "@/features/productManagement/hooks/useGetProductDetail"
import ProductListPage from "@/features/productManagement/pages/ProductListPage"
import {
  productService,
  type AddProductRequest,
} from "@/features/productManagement/services/productService"
import type {
  OptionCombination,
  OptionGroup,
} from "@/features/productManagement/types"
import {
  getProductBanner,
  getProductEditCase,
  getSaveHint,
  isCategoryLocked,
  isDeleteBlocked,
  isProductLocked,
  willBeReviewedAgain,
} from "@/features/productManagement/utils/productPermission"
import SanctionNotice from "@/features/contracts/components/shared/SanctionNotice"
import { useAccountSuspension } from "@/features/suspension"
import { cn } from "@/lib/utils"
import type { AxiosError } from "axios"
import { useCallback, useEffect, useRef, useState } from "react"
import { useForm, useWatch, type Control } from "react-hook-form"
import toast from "@/common/lib/toast"
import { useNavigate, useParams } from "react-router-dom"

export interface ProductFormData {
  category: CategoryValue
  productName: string
  sellerProductCode: string
  regularPrice: number
  /** 옵션 그룹 사용 여부 — 끄면 기본 조합 1개로 통일된다(§11-7) */
  useOptionGroup: boolean
  optionGroups: Array<OptionGroup>
  optionCombinations: Array<OptionCombination>
  /** 옵션 미사용일 때의 단일 재고 */
  stock: number
  titleImage: string
  coverImages: Array<string>
  description: string
  /** 지금 고시 양식의 칸 값(key = constants/noticeForms.ts) */
  productNotice: NoticeValues
  /** 고시 양식 — 소분류의 기본 양식, C2에서 바꿀 수 있다 */
  noticeForm: NoticeFormName
  /** 기본 양식이 아닌 양식을 직접 골랐는지(사유 없이 기록만 · 공구 전 검토) */
  noticeFormChanged: boolean
  /** 「개봉하거나 사용하면 단순 변심 반품이 안 돼요」(Y-2) — 화장품 양식은 처음부터 켜짐 */
  returnRestricted: boolean
}

function createEmptyOptionGroup(): OptionGroup {
  return {
    id: crypto.randomUUID(),
    name: "",
    items: [{ id: crypto.randomUUID(), name: "" }],
  }
}

/**
 * `/product/register` · `/product/edit/:id` — 같은 폼이다.
 * 정지 중 등록 직접 진입(시안 15 S2b)은 폼 대신 상품 목록 골격 + 차단 빈 상태를 그린다 — 서버도 409로 막는다(PRODUCT_CREATE).
 * 기존 상품 수정은 정지와 무관하게 평소대로다.
 */
export default function RegisterProductPage() {
  const { productId } = useParams<{ productId?: string }>()
  const { isSuspended, isLoading } = useAccountSuspension()
  if (!productId) {
    // 정지 여부를 모르는 채로 폼을 먼저 그리면 입력하다 빈 상태로 바뀐다 — 확인될 때까지 비워 둔다
    if (isLoading) return null
    if (isSuspended) return <ProductListPage registerBlocked />
  }
  return <ProductFormPage />
}

function ProductFormPage() {
  const [isLoading, setIsLoading] = useState(false)
  const [isDeleteOpen, setIsDeleteOpen] = useState(false)
  const [isDeleting, setIsDeleting] = useState(false)
  const [isGuideOpen, setIsGuideOpen] = useState(false)
  const navigate = useNavigate()
  const { productId } = useParams<{ productId?: string }>()
  const { data: productDetail } = useGetProductDetail(Number(productId))
  const { categoryMap } = useGetCategory()
  const { data: marketInfo } = useGetMarketInfo()
  const { isSuspended } = useAccountSuspension()
  const isEdit = !!productId

  /**
   * 이미 사용자에게 물어본 이탈은 블로커가 다시 붙잡지 않도록 표시한다.
   *
   * 취소·삭제는 자체 confirm()을 띄운 뒤 navigate()를 부르는데, 그 이동을
   * useCustomBlocker가 또 가로채 같은 확인창을 한 번 더 띄우고 있었다
   * (그래서 취소를 두 번 눌러야 나가졌다).
   */
  const bypassBlockerRef = useRef(false)

  /**
   * 진행중 공구 잠금 — "진열 AND 진행중"일 때만. 나머지 3종 진열 상태는
   * 소비자에게 노출되지 않아 공구·계약과 어긋날 위험이 없으므로 잠기지 않는다(§11-9).
   */
  const isLocked = isProductLocked(
    productDetail?.displayStatus,
    productDetail?.groupBuyStatus
  )
  const deleteBlocked = isDeleteBlocked(productDetail?.groupBuyStatus)
  /** 공구에 연결된 동안 카테고리 · 고시 양식 잠금(진열 여부와 관계없음) */
  const categoryLocked =
    isEdit && isCategoryLocked(productDetail?.groupBuyStatus)
  const banner = getProductBanner(
    productDetail?.displayStatus,
    productDetail?.groupBuyStatus,
    productDetail?.latestHideInfo?.hideReasonType
  )
  /*
    시안 15 B10 — 브랜드 요청 미진열(경우 5 · 6)은 「진열 요청」으로 다시 내놓는 상품이라 정지 중엔 그 길이 막힌다
    (서버 PRODUCT_REDISPLAY). 수정 · 재고 저장은 평소대로라 배너는 그대로 두고 위에 안내만 더한다.
  */
  const editCase = getProductEditCase(
    productDetail?.displayStatus,
    productDetail?.groupBuyStatus,
    productDetail?.latestHideInfo?.hideReasonType
  )
  const showRedisplayBlocked =
    isEdit && isSuspended && (editCase === 5 || editCase === 6)
  const saveHint = getSaveHint(
    productDetail?.displayStatus,
    productDetail?.groupBuyStatus,
    productDetail?.latestHideInfo?.hideReasonType
  )

  const getDefaultCancelConfirmOptions = useCallback(
    (isEdit: boolean): ConfirmOptions => {
      return {
        title: `상품 ${isEdit ? "수정" : "등록"} 취소`,
        content: `${isEdit ? "수정" : "작성"} 중인 내용이 저장되지 않아요.\n취소할까요?`,
        type: "warn",
        cancelText: "돌아가기",
        confirmText: "취소",
      }
    },
    []
  )

  const { control, handleSubmit, formState, setValue, getValues, reset } =
    useForm<ProductFormData>({
      reValidateMode: "onSubmit",
      defaultValues: {
        category: { main: null, sub: null, detail: null },
        productName: "",
        sellerProductCode: "",
        regularPrice: 0,
        useOptionGroup: true,
        optionGroups: [createEmptyOptionGroup()],
        optionCombinations: [],
        stock: 0,
        titleImage: "",
        coverImages: [],
        description: "",
        productNotice: carryNoticeValues({}, DEFAULT_NOTICE_FORM),
        noticeForm: DEFAULT_NOTICE_FORM,
        noticeFormChanged: false,
        returnRestricted: returnRestrictedByDefault(DEFAULT_NOTICE_FORM),
      },
    })

  const initializeForm = useCallback(() => {
    if (!productDetail || !categoryMap) {
      return
    }

    const optionGroups: Array<OptionGroup> = (
      productDetail.optionGroups ?? []
    ).map(group => ({
      id: group.optionGroupId,
      name: group.name,
      items: group.options.map(option => ({
        id: option.optionId,
        name: option.name,
      })),
    }))

    const variants = productDetail.variants ?? []
    // 옵션 그룹이 없으면 옵션 미사용 상품이다 — 조합 표 대신 단일 재고만 쓴다
    const hasOptionGroups = optionGroups.length > 0

    /*
      조합 구성은 `variant.name` 문자열을 쪼개지 않고 **optionIds로 되짚는다.**

      두 가지 이유다:
      1) 옵션 미사용 상품의 variant는 서버가 name을 null로 저장한다
         (ProductService: 옵션 없는 경우 name 자리에 null). 문자열을 쪼개면 터진다.
      2) 서버는 이름을 " / "로 이어 붙이는데(`joining(" / ")`) 예전 코드는 ","로
         쪼개고 있었다. 그래서 그룹이 2개 이상인 상품을 수정 화면에서 열면
         "50ml / 레드"가 통째로 한 칸이 돼 그룹 수와 안 맞았다.
         게다가 옵션명 자체에 "/"가 들어가면(예: S/M) 어떤 구분자를 쓰든 갈라진다.

      그룹 순서대로 훑으면서 그 그룹의 옵션 중 이 조합에 속한 것을 찾는다 —
      optionIds의 정렬 순서에 기대지 않아도 그룹 순서가 보장된다.
    */
    const optionCombinations: Array<OptionCombination> = variants.map(
      variant => {
        const variantOptionIds = new Set(variant.optionIds ?? [])

        return {
          id: variant.variantId.toString(),
          combination: (productDetail.optionGroups ?? [])
            .map(
              group =>
                group.options.find(option =>
                  variantOptionIds.has(option.optionId)
                )?.name
            )
            .filter((name): name is string => Boolean(name)),
          // 서버는 옵션가가 더해진 절대 판매가를 준다 — 폼은 추가금으로 다룬다
          extraPrice: Math.max(
            0,
            variant.regularPrice - productDetail.regularPrice
          ),
          stock: variant.stock,
          isRepresentative: variant.isRepresentative,
        }
      }
    )

    const notice = parseNotice(productDetail.productNotice)

    reset({
      category: getCategoryHierarchy(productDetail.categoryId, categoryMap),
      productName: productDetail.name,
      sellerProductCode: productDetail.sellerProductCode ?? "",
      regularPrice: productDetail.regularPrice,
      useOptionGroup: hasOptionGroups,
      optionGroups: hasOptionGroups ? optionGroups : [createEmptyOptionGroup()],
      optionCombinations: hasOptionGroups ? optionCombinations : [],
      stock: hasOptionGroups ? 0 : (variants[0]?.stock ?? 0),
      titleImage: productDetail.representativeImageUrl ?? "",
      coverImages: productDetail.coverImageUrls ?? [],
      description: productDetail.description ?? "",
      productNotice: notice.values,
      noticeForm: notice.form,
      noticeFormChanged: notice.formChanged,
      // 판매자 상세 응답에 반품 제한 값이 아직 없다(Y-2) — 양식 기본값으로 둔다(DEV에서만 보임)
      returnRestricted: returnRestrictedByDefault(notice.form),
    })
  }, [categoryMap, productDetail, reset])

  const onSubmit = useCallback(
    async (data: ProductFormData) => {
      try {
        setIsLoading(true)

        const buildVariants = () =>
          data.optionCombinations.map(combo => ({
            optionNames: combo.combination,
            // 폼의 옵션가(추가금)를 서버 계약인 절대 판매가로 되돌린다
            regularPrice: Number(data.regularPrice) + Number(combo.extraPrice),
            stock: Number(combo.stock),
            isRepresentative: combo.isRepresentative,
          }))

        /*
          ⚠️ 잠금(진열 + 공구 진행중) 상태에서는 **재고만** 보낸다.

          서버 validateSellerProductEdit()는 이 상태에서 "상품 정보 항목이
          하나라도 담겨 있으면" PRODUCT_EDIT_RESTRICTED로 거절한다. 그리고
          hasProductInfoChange()는 값이 바뀌었는지가 아니라 **필드가 null이
          아닌지**만 본다 — 값이 그대로여도 담아 보내면 거절이다.
          그래서 화면에서 잠갔다고 안심하고 전체 payload를 보내면 저장이 항상 실패한다.

          optionGroups 없이 variants만 보내면 서버가 재고만 갱신하는 경로를 탄다.
          옵션 없는 상품은 조합 이름이 없어 variants로 맞출 수 없다 — stock 하나만 보낸다
          (서버 5d6789ec · 통합 요청 C3, stock은 정보 수정으로 세지 않는다).
        */
        if (isEdit && isLocked) {
          await productService.updateProduct(
            Number(productId),
            data.useOptionGroup
              ? { variants: buildVariants() }
              : { stock: Number(data.stock) }
          )
        } else {
          const apiData: AddProductRequest = {
            categoryId: data.category.detail as number,
            name: data.productName,
            sellerProductCode: data.sellerProductCode || undefined,
            regularPrice: Number(data.regularPrice),
            representativeImageUrl: data.titleImage,
            coverImageUrls: data.coverImages,
            description: data.description,
            productNotice: buildNoticeRequest(
              data.noticeForm,
              data.noticeFormChanged,
              data.productNotice
            ),
            // 판매자 DTO에 아직 없는 값(Y-2) — DEV에서만 담는다(서버는 버림)
            ...(NOTICE_FORMS_ENABLED && {
              openedWithdrawalRestricted: data.returnRestricted,
            }),
            ...(data.useOptionGroup
              ? {
                  optionGroups: data.optionGroups.map(group => ({
                    name: group.name,
                    options: group.items
                      .filter(item => item.name)
                      // 옵션 항목 단위 가격은 쓰지 않는다 — 가격은 조합(SKU) 단위다
                      .map(item => ({ name: item.name, price: 0 })),
                  })),
                  variants: buildVariants(),
                }
              : // 옵션 미사용 — variants를 안 보내면 서버가 stock으로 단일 상품을 만든다
                { stock: Number(data.stock) }),
          }

          await (isEdit
            ? productService.updateProduct(Number(productId), apiData)
            : productService.addProduct(apiData))
        }

        queryClient.invalidateQueries({
          queryKey: [PRODUCT_QUERY_KEYS.PRODUCT_LIST],
        })
        reset(data, { keepValues: true })

        /*
          토스트 3개(04 rev.35 1-03 · 17-toast T6).
          [등록] = 목록으로 가서 「상품을 등록했어요 / 바로 진열돼요」 · [저장] = 그 화면에 남고 「저장했어요」
          (미진열 · 재검토 대기 상품은 「운영팀이 다시 검토해요」를 덧붙인다).
        */
        if (!isEdit) {
          toast.success("상품을 등록했어요", { description: "바로 진열돼요" })
          bypassBlockerRef.current = true
          navigate("/product/list")
          return
        }
        toast.success(
          "저장했어요",
          willBeReviewedAgain(
            productDetail?.displayStatus,
            productDetail?.latestHideInfo?.hideReasonType
          )
            ? { description: "운영팀이 다시 검토해요" }
            : undefined
        )
        queryClient.invalidateQueries({
          queryKey: [PRODUCT_QUERY_KEYS.PRODUCT_DETAIL, Number(productId)],
        })
      } catch (error) {
        throw error as AxiosError
      } finally {
        setIsLoading(false)
      }
    },
    [isEdit, isLocked, navigate, productDetail, productId, reset]
  )

  const handleClickCancel = useCallback(async () => {
    if (!formState.isDirty) {
      navigate("/product/list")
      return
    }

    const result = await confirm(getDefaultCancelConfirmOptions(isEdit))

    if (result) {
      // 방금 물어봤으니 블로커는 건너뛴다
      bypassBlockerRef.current = true
      navigate("/product/list")
    }
  }, [formState.isDirty, getDefaultCancelConfirmOptions, isEdit, navigate])

  /** C1 삭제 창 [삭제] — 목록으로 가고 「상품을 삭제했어요」(04 rev.35 1-03) */
  const handleDelete = useCallback(async () => {
    if (!productDetail) {
      return
    }
    try {
      setIsDeleting(true)
      await productService.deleteProduct(productDetail.productId)
    } finally {
      setIsDeleting(false)
    }
    setIsDeleteOpen(false)
    toast.success("상품을 삭제했어요")
    queryClient.invalidateQueries({
      queryKey: [PRODUCT_QUERY_KEYS.PRODUCT_LIST],
    })
    // 삭제 확인창을 이미 거쳤으니 이탈 확인창을 또 띄우지 않는다
    bypassBlockerRef.current = true
    navigate("/product/list")
  }, [navigate, productDetail])

  /** C2 [적용] — 같은 칸은 적은 내용을 남기고, 기본 양식이 아니면 「직접 고름」으로 기록한다 */
  const handleApplyNoticeForm = useCallback(
    (form: NoticeFormName) => {
      setIsGuideOpen(false)
      if (form === getValues("noticeForm")) {
        return
      }
      const info = categoryNoticeInfo(getValues("category").detail, categoryMap)
      setValue("noticeForm", form, { shouldDirty: true })
      setValue("noticeFormChanged", form !== info?.defaultForm, {
        shouldDirty: true,
      })
      setValue(
        "productNotice",
        carryNoticeValues(getValues("productNotice"), form),
        { shouldDirty: true }
      )
      setValue("returnRestricted", returnRestrictedByDefault(form), {
        shouldDirty: true,
      })
    },
    [categoryMap, getValues, setValue]
  )

  const handleKeyDown = useCallback(
    (e: React.KeyboardEvent<HTMLFormElement>) => {
      if (e.key === "Enter") {
        e.preventDefault()
      }
    },
    []
  )

  useEffect(() => {
    initializeForm()
  }, [initializeForm])

  /**
   * 소비자상담 전화번호는 가입 시 등록한 고객센터 번호로 채운다(수정 가능).
   * 신규 등록에서 값이 비어 있을 때만 넣는다 — 수정 화면에서 브랜드가 다른 번호로
   * 바꿔 저장해 둔 걸 덮어쓰면 안 된다.
   */
  useEffect(() => {
    if (isEdit || !marketInfo?.csNumber) {
      return
    }
    setValue("productNotice.customerServicePhone", marketInfo.csNumber)
  }, [isEdit, marketInfo?.csNumber, setValue])

  useCustomBlocker({
    condition: formState.isDirty,
    confirmOption: getDefaultCancelConfirmOptions(isEdit),
    bypassRef: bypassBlockerRef,
  })

  const pageDescription = isEdit
    ? productDetail && (
        <>
          진열 상태:{" "}
          <b className="font-semibold text-sz-n-900">
            {PRODUCT_DISPLAY_STATUS[productDetail.displayStatus]}
          </b>{" "}
          · 공구 상태:{" "}
          <b className="font-semibold text-sz-n-900">
            {PRODUCT_GROUP_BUY_STATUS[productDetail.groupBuyStatus]}
          </b>
        </>
      )
    : "필수 항목(*)을 모두 채우면 [등록]이 켜져요 · 등록하면 바로 진열되고, 진열 · 미진열 전환은 이후 운영팀만 할 수 있어요"

  return (
    <div>
      <div className="mb-4">
        <div className="text-[20px] font-semibold text-sz-n-900">
          상품 {isEdit ? "수정" : "등록"}
        </div>
        {pageDescription && (
          <div className="mt-0.5 text-[12px] text-sz-n-600">
            {pageDescription}
          </div>
        )}
      </div>

      {/*
        시안 `.form-layout` — 폼 카드 + 300px 우측 레일.
        레일이 없는 등록 화면에서도 같은 격자를 쓴다. 등록·수정이 같은 화면인데
        카드 폭이 300px씩 달라지면 오가는 동안 레이아웃이 튄다.
      */}
      <div className="grid grid-cols-[minmax(0,1fr)_300px] items-start gap-4">
        <div className="min-w-0">
          {showRedisplayBlocked && (
            <SanctionNotice tone="warn" title={REDISPLAY_BLOCKED_NOTICE.title}>
              {REDISPLAY_BLOCKED_NOTICE.body}
            </SanctionNotice>
          )}
          {/* 배너는 좌측 컬럼 안에 둔다 — 우측 레일까지 덮으면 카드와 좌우가 어긋난다 */}
          {banner && (
            <div
              className={cn(
                "mb-4 flex gap-2 rounded-[6px] px-3.5 py-3 text-[11px] leading-relaxed",
                banner.tone === "warn"
                  ? "bg-sz-warning-bg text-[#6b4d16]"
                  : "bg-sz-info-bg text-sz-info-text"
              )}
            >
              <span>{banner.message}</span>
            </div>
          )}

          <Form
            handleSubmit={handleSubmit}
            onSubmit={onSubmit}
            onKeyDown={handleKeyDown}
          >
            {/* 섹션 순서는 시안 B1 그대로 — 기본 정보 → 가격 → 이미지 → 옵션 → 설명 → 고시 */}
            <ProductFormCard>
              <ProductSection title="기본 정보">
                <ProductNameForm control={control} disabled={isLocked} />
                <SellerProductCodeForm control={control} disabled={isLocked} />
                <CategoryForm
                  control={control}
                  setValue={setValue}
                  getValues={getValues}
                  disabled={isLocked}
                  groupBuyLocked={categoryLocked}
                />
              </ProductSection>

              <ProductSection title="가격">
                <RegularPriceForm control={control} disabled={isLocked} />
              </ProductSection>

              <ProductSection
                required
                title="상품 이미지"
                description="권장 크기 1000×1000px(1:1 비율) · 제한 개수 대표 1개 · 커버 4개 · 제한 용량 각 1MB 이하 · 허용 확장자 JPG, PNG"
              >
                <TitleImageForm control={control} disabled={isLocked} />
                <CoverImagesForm control={control} disabled={isLocked} />
              </ProductSection>

              <ProductSection title="옵션">
                <OptionGroupsForm
                  control={control}
                  setValue={setValue}
                  disabled={isLocked}
                />
                {/*
                  재고 입력은 **모든 상태에서 항상 활성**이다(§11-9 확정).
                  잠금 계산을 폼 전체에 걸고 재고만 예외 처리하는 순서를 지켜야 한다 —
                  반대로 하면 잠금 상태에서 재고 보충 자체가 막힌다.
                */}
                <OptionCombinationsForm control={control} isLocked={isLocked} />
              </ProductSection>

              <ProductSection required title="상품 설명">
                <DescriptionForm control={control} disabled={isLocked} />
              </ProductSection>

              <NoticeSection
                control={control}
                disabled={isLocked}
                formLocked={categoryLocked}
                onOpenGuide={() => setIsGuideOpen(true)}
              />

              {/*
                시안 `.save-hint` — 저장을 누르면 무슨 일이 생기는지 경우별 예고.
                카드 **안**, 버튼 바로 위에 붙는다. 카드 밖으로 빼면 버튼과 멀어져
                누르기 직전에 읽히지 않는다.
              */}
              <p className="-mb-1.5 px-5 text-right text-[11px] text-sz-n-600">
                {isEdit
                  ? saveHint
                  : "필수 항목(*)을 모두 입력하면 [등록]이 켜져요 · 등록하면 바로 진열돼요"}
              </p>

              {/* 시안 `.btn-row` — 삭제는 좌측 끝, 취소·저장은 우측. 높이 32px · 글씨 12px */}
              <div className="flex items-center justify-end gap-2.5 p-5">
                {isEdit && (
                  /*
                    툴팁은 버튼이 아니라 감싼 span에 건다.
                    Button은 disabled일 때 pointer-events-none이라 버튼 자신에
                    title을 걸면 hover가 잡히지 않아 "왜 삭제가 막혔는지"가
                    영영 안 보인다 — 차단 이유를 알려주는 게 이 툴팁의 전부다.
                  */
                  <span
                    className="mr-auto"
                    title={deleteBlocked ? DELETE_BLOCKED_TOOLTIP : undefined}
                  >
                    <Button
                      type="button"
                      // 디자인시스템 `.btn-danger` — 채운 빨강(시안의 흰 배경 버전 대신, 11-20 사용자 결정)
                      variant="destructive"
                      disabled={deleteBlocked}
                      onClick={() => setIsDeleteOpen(true)}
                    >
                      상품 삭제
                    </Button>
                  </span>
                )}
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  className="px-3.5 text-[12px]"
                  onClick={handleClickCancel}
                >
                  취소
                </Button>
                <SaveButton
                  control={control}
                  isLoading={isLoading}
                  label={isEdit ? "저장" : "등록"}
                />
              </div>
            </ProductFormCard>
          </Form>
        </div>

        {/* 우측 레일 자리 — 내용은 수정 화면에서만(신규 등록은 아직 상태·이력이 없다) */}
        <div>
          {isEdit && productDetail && (
            <ProductStatusRail detail={productDetail} />
          )}
        </div>
      </div>

      {isDeleteOpen && productDetail && (
        <ProductDeleteModal
          productName={productDetail.name}
          isDeleting={isDeleting}
          onClose={() => setIsDeleteOpen(false)}
          onDelete={handleDelete}
        />
      )}
      {isGuideOpen && (
        <GuideModal
          control={control}
          onClose={() => setIsGuideOpen(false)}
          onApply={handleApplyNoticeForm}
        />
      )}
    </div>
  )
}

/** 고시 카드 — 머리 보조 글(sec-note) = 지금 양식 이름 */
function NoticeSection(props: {
  control: Control<ProductFormData>
  disabled: boolean
  formLocked: boolean
  onOpenGuide: () => void
}) {
  const { control, disabled, formLocked, onOpenGuide } = props
  const { categoryMap } = useGetCategory()
  const detail = useWatch({ control, name: "category.detail" })
  const form = useWatch({ control, name: "noticeForm" })
  const category = categoryNoticeInfo(detail, categoryMap)

  return (
    <ProductSection
      required
      title="상품 정보 제공 고시"
      note={
        NOTICE_FORMS_ENABLED
          ? category
            ? form
            : undefined
          : DEFAULT_NOTICE_FORM
      }
    >
      <ProductNoticeForm
        control={control}
        disabled={disabled}
        formLocked={formLocked}
        category={category}
        onOpenGuide={onOpenGuide}
      />
    </ProductSection>
  )
}

/** C2 — 지금 소분류 · 양식으로 연다 */
function GuideModal(props: {
  control: Control<ProductFormData>
  onClose: () => void
  onApply: (form: NoticeFormName) => void
}) {
  const { control, onClose, onApply } = props
  const { categoryMap } = useGetCategory()
  const detail = useWatch({ control, name: "category.detail" })
  const form = useWatch({ control, name: "noticeForm" })
  const category = categoryNoticeInfo(detail, categoryMap)
  if (!category) return null
  return (
    <NoticeFormGuideModal
      current={form}
      category={category}
      onClose={onClose}
      onApply={onApply}
    />
  )
}
