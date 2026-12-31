import toast from "@/common/lib/toast"
import Btn from "@/features/contracts/components/shared/Btn"
import SegmentedControl from "@/features/contracts/components/shared/SegmentedControl"
import ProposalDocument from "@/features/proposals/components/document/ProposalDocument"
import LinkPreview from "@/features/proposals/components/preview/LinkPreview"
import { PROPOSAL_LINK_BASE } from "@/features/proposals/constants"
import {
  PublicLinkClosedError,
  useCreateInvite,
  useOpenNewPublicLink,
  useProposalDetail,
  useProposalGuideText,
} from "@/features/proposals/hooks/useProposalQueries"
import { proposalService } from "@/features/proposals/services/proposalService"
import { PREVIEW_LINK_CODE } from "@/features/proposals/utils/editor"
import { buildGuideText } from "@/features/proposals/utils/guideText"
import {
  closedPublicLinkOf,
  closedPublicLinkText,
  publicLinkDeadlineText,
} from "@/features/proposals/utils/publicLink"
import type { ProposalSectionKey } from "@/features/proposals/utils/validate"
import type { ProposalContent } from "@/features/proposals/types"
import {
  SuspensionBlockedTip,
  useAccountSuspension,
} from "@/features/suspension"
import { cn } from "@/lib/utils"
import { useEffect, useState } from "react"

export type PreviewTab = "DOCUMENT" | "LINK" | "GUIDE"

const TAB_OPTIONS: Array<{ value: PreviewTab; label: string }> = [
  { value: "DOCUMENT", label: "문서" },
  { value: "LINK", label: "제안 링크" },
  { value: "GUIDE", label: "안내문" },
]

/** DM 한 번에 들어가는 글자 수 */
const DM_LIMIT = 1000

interface IncludedLine {
  label: string
  state: string
  off?: boolean
}

/** 왼쪽 「들어가는 내용」 — 탭마다 머리 · 1~8 · 회신 */
function includedLines(tab: PreviewTab, content: ProposalContent) {
  const lines: Array<IncludedLine> = [
    {
      label: "머리 · 제목 · 담당 · 회신 기한",
      state: tab === "GUIDE" ? "브랜드 · 담당자로" : "들어가요",
    },
    {
      label: "1 브랜드 소개",
      state: tab === "GUIDE" ? "안 들어가요" : "들어가요",
      off: tab === "GUIDE",
    },
    {
      label: "2 상품 소개",
      state:
        tab === "GUIDE"
          ? "안 들어가요"
          : content.items.some(item => item.highlights.some(l => l.trim()))
            ? "들어가요"
            : "비어서 빠져요",
      off: tab === "GUIDE",
    },
    {
      label: "3 상품 · 공구가",
      state: tab === "GUIDE" ? "한 줄로" : "들어가요",
    },
    { label: "4 진행 조건", state: tab === "GUIDE" ? "한 줄씩" : "들어가요" },
    {
      label: "5 진행 일정(예정)",
      state: tab === "GUIDE" ? "안 들어가요" : "들어가요",
      off: tab === "GUIDE",
    },
    {
      label: "6 콘텐츠 가이드",
      state: tab === "GUIDE" ? "안 들어가요" : "들어가요",
      off: tab === "GUIDE",
    },
    { label: "7 배송", state: tab === "GUIDE" ? "한 줄로" : "들어가요" },
    { label: "8 메모", state: "안 들어가요", off: true },
    {
      label: "회신",
      state:
        tab === "DOCUMENT"
          ? "QR · 링크로"
          : tab === "LINK"
            ? "[신청하고 답하기]로"
            : "링크로",
    },
  ]
  return lines
}

/** 「확인할 것」 — 비어서 빠지는 선택 칸 + [채우러 가기] */
function emptyChecks(content: ProposalContent) {
  const checks: Array<{
    title: string
    detail: string
    section: ProposalSectionKey
  }> = []
  if (!content.items.some(item => item.highlights.some(line => line.trim())))
    checks.push({
      title: "2 상품 소개가 비어 있어요",
      detail: "특장점을 쓴 상품만 문서 「상품 소개」에 나와요",
      section: "intro",
    })
  if (!content.achievement)
    checks.push({
      title: "대표 실적이 비어 있어요",
      detail: "1 브랜드 소개에서 「대표 실적」 줄이 빠져요",
      section: "brand",
    })
  if (!content.consumerBenefit)
    checks.push({
      title: "소비자 혜택이 비어 있어요",
      detail: "3 상품 · 공구가에서 「소비자 혜택」 줄이 빠져요",
      section: "items",
    })
  if (!content.contentGuide.emphasis)
    checks.push({
      title: "강조할 점이 비어 있어요",
      detail: "6 콘텐츠 가이드에서 그 줄이 빠져요",
      section: "content",
    })
  return checks
}

const TAB_INTRO: Record<PreviewTab, { title: string; desc: string }> = {
  DOCUMENT: {
    title: "문서(PDF)",
    desc: "PDF로 다운로드해 메일이나 DM에 붙여 보내는 문서예요.",
  },
  LINK: {
    title: "제안 링크",
    desc: "아직 가입하지 않은 인플루언서가 QR이나 링크로 열어 봐요. 로그인 없이 열려요. 입점 인플루언서도 쇼룸 스튜디오 요청함에서 이 화면과 같은 모양으로 봐요.",
  },
  GUIDE: {
    title: "안내문",
    desc: "인스타그램 DM · 문자 · 카톡에 그대로 붙여 보내는 제안 메시지예요.",
  },
}

/**
 * P3 미리보기(P3d 문서 · P3a 제안 링크 · P3c 안내문) — 작성 화면을 덮는 전체 화면.
 * 받는 사람 · 메시지는 미리보기에 나오지 않는다(12.16 대표 · 보내기 창에서만 넣음).
 * P3g — [PDF 다운로드] · [제안 링크 복사] · [안내문 복사] · [보내기]는 저장된 뒤에만 켜진다.
 */
export default function ProposalPreview(props: {
  content: ProposalContent
  proposalId: number | null
  isSaved: boolean
  initialTab?: PreviewTab
  onClose: () => void
  onSend: () => void
  onGoToSection: (section: ProposalSectionKey) => void
}) {
  const {
    content,
    proposalId,
    isSaved,
    initialTab = "DOCUMENT",
    onClose,
    onSend,
    onGoToSection,
  } = props
  const [tab, setTab] = useState<PreviewTab>(initialTab)
  const code = PREVIEW_LINK_CODE
  // 저장된 제안서는 서버가 만든 안내문(보낼 때와 같은 글) · 저장 전엔 화면에서 만든 글
  const serverGuide = useProposalGuideText(isSaved ? proposalId : null)
  const guideText = serverGuide.data?.text ?? buildGuideText(content, { code })
  const createInvite = useCreateInvite()
  const openNewLink = useOpenNewPublicLink()
  const { data: detail } = useProposalDetail(proposalId)
  // P3l — 여기 버튼은 모두 공용 링크로 나가므로 닫아 두면 끄고 [새 링크 만들기]를 보인다
  const closedLink = closedPublicLinkOf(detail)
  const { isSuspended } = useAccountSuspension()
  const [isRunning, setIsRunning] = useState(false)
  const checks = emptyChecks(content)

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") onClose()
    }
    document.addEventListener("keydown", onKey)
    document.body.style.overflow = "hidden"
    return () => {
      document.removeEventListener("keydown", onKey)
      document.body.style.overflow = "unset"
    }
  }, [onClose])

  const copy = async (text: string, done: string, deadline?: string | null) => {
    try {
      await navigator.clipboard.writeText(text)
      toast.neutral(done, {
        description: publicLinkDeadlineText(deadline) ?? undefined,
      })
    } catch {
      toast.error("복사하지 못했어요")
    }
  }
  /** 공용 링크(받는 사람 없음)로 초대를 만든다 — 서버가 PDF · 링크 · 안내문을 같은 코드로 준다 */
  const publicInvite = (channel: "PDF" | "LINK" | "GUIDE_TEXT") =>
    createInvite.mutateAsync({
      proposalId: proposalId!,
      body: { handle: null, message: null, channel },
    })
  const runAction = async (run: () => Promise<void>) => {
    if (proposalId === null || isRunning) return
    setIsRunning(true)
    try {
      await run()
    } catch (error) {
      // 다른 창에서 링크를 닫았다 — 버튼이 꺼지고 아래에 안내가 보인다
      if (error instanceof PublicLinkClosedError) return
      // 서버 오류 문구는 apiInstance가 띄운다
    } finally {
      setIsRunning(false)
    }
  }
  const action = (() => {
    if (tab === "DOCUMENT")
      return {
        label: "PDF 다운로드",
        run: async () => {
          const invite = await publicInvite("PDF")
          await proposalService.downloadInvitePdf(
            invite.code,
            `${content.brand.brandName}_${content.title}_제안서.pdf`
          )
          toast.neutral("PDF를 다운로드했어요")
        },
        foot: "A4 · 상품이 많으면 쪽이 늘고, 표는 줄 단위로 다음 쪽에 이어져요",
      }
    if (tab === "LINK")
      return {
        label: "제안 링크 복사",
        run: async () => {
          const invite = await publicInvite("LINK")
          await copy(invite.url, "링크를 복사했어요", invite.replyDeadlineAt)
        },
        foot: "받는 사람을 넣어 보내면 해당 인플루언서 전용 링크가 만들어져, 링크가 열렸는지와 가입 신청이 들어왔는지 볼 수 있어요",
      }
    return {
      label: "안내문 복사",
      run: async () => {
        const invite = await publicInvite("GUIDE_TEXT")
        await copy(
          invite.guideText?.text ?? guideText,
          "안내문을 복사했어요",
          invite.replyDeadlineAt
        )
      },
      foot: `${guideText.length.toLocaleString()}자 · 인스타그램 DM 한 번(1,000자)에 ${
        guideText.length <= DM_LIMIT ? "들어가요" : "다 들어가지 않아요"
      } · 보낼 때 받는 사람 이름과 메시지가 첫 문단 뒤에 붙어요`,
    }
  })()

  return (
    <div className="fixed inset-0 z-50 overflow-y-auto bg-sz-n-200 pb-10">
      <div className="sticky top-0 z-10 flex h-14 items-center gap-4 border-b border-sz-n-300 bg-white px-6">
        <div className="min-w-0 truncate text-[13px] font-semibold text-sz-n-900">
          {content.title || "제목 없음"}
          <span className="ml-2 text-[12px] font-normal text-sz-n-500">
            미리보기
          </span>
        </div>
        <div className="ml-auto">
          <SegmentedControl
            options={TAB_OPTIONS}
            value={tab}
            onChange={setTab}
          />
        </div>
        <div className="ml-auto flex gap-2">
          <Btn onClick={onClose}>닫기</Btn>
          <Btn variant="primary" disabled={!isSaved} onClick={onSend}>
            보내기
          </Btn>
        </div>
      </div>

      <div className="grid grid-cols-[320px_minmax(0,1fr)] items-start gap-6 px-6 pt-5">
        <div className="sticky top-[72px] rounded-[8px] border border-sz-n-200 bg-white px-[18px] py-4">
          <h4 className="m-0 mb-1 text-[16px] font-semibold text-sz-n-900">
            {TAB_INTRO[tab].title}
          </h4>
          <div className="mb-3.5 text-[12px] leading-[1.55] text-sz-n-600">
            {TAB_INTRO[tab].desc}
          </div>

          <div className="mt-4 mb-1.5 text-[12px] font-semibold text-sz-n-900">
            들어가는 내용
          </div>
          <ul className="m-0 list-none rounded-[6px] border border-sz-n-200 p-0">
            {includedLines(tab, content).map(line => (
              <li
                key={line.label}
                className="flex h-[30px] items-center justify-between gap-2 border-b border-sz-n-100 px-2.5 text-[12px] text-sz-n-900 last:border-b-0"
              >
                <span className="truncate">{line.label}</span>
                <em
                  className={cn(
                    "shrink-0 not-italic",
                    line.off ? "text-sz-n-400" : "text-sz-n-600"
                  )}
                >
                  {line.state}
                </em>
              </li>
            ))}
          </ul>

          {checks.length > 0 && (
            <>
              <div className="mt-4 mb-1.5 flex justify-between text-[12px] font-semibold text-sz-n-900">
                확인할 것
                <span className="font-medium tabular-nums text-sz-n-500">
                  {checks.length}
                </span>
              </div>
              <ul className="m-0 list-none p-0">
                {checks.map(check => (
                  <li
                    key={check.title}
                    className="border-b border-sz-n-100 py-2 text-[12px] leading-[1.55] last:border-b-0"
                  >
                    <b className="block font-semibold text-sz-n-900">
                      {check.title}
                    </b>
                    <span className="block text-sz-n-600">{check.detail}</span>
                    <button
                      type="button"
                      className="mt-0.5 text-[11px] text-sz-accent-600 hover:underline"
                      onClick={() => onGoToSection(check.section)}
                    >
                      채우러 가기
                    </button>
                  </li>
                ))}
              </ul>
            </>
          )}

          <div className="mt-3 text-[11px] text-sz-n-500">
            받는 사람 · 메시지는 [보내기]에서 넣어요. 미리보기에는 나오지 않아요
          </div>
          <div className="mt-4 flex flex-col gap-2">
            <Btn
              className="w-full"
              disabled={!isSaved || proposalId === null || closedLink !== null}
              isLoading={isRunning}
              onClick={() => void runAction(action.run)}
            >
              {action.label}
            </Btn>
            {!isSaved && (
              <div className="text-[11px] font-medium text-sz-n-700">
                저장한 뒤 다운로드할 수 있어요
              </div>
            )}
            {isSaved && proposalId !== null && closedLink && (
              <>
                <div
                  role="status"
                  className="text-[11px] font-medium text-sz-n-700"
                >
                  {closedPublicLinkText(closedLink.closedAt)}. 새 링크를 만들면{" "}
                  {tab === "DOCUMENT" ? "다운로드할" : "복사할"} 수 있어요
                </div>
                <SuspensionBlockedTip blocked={isSuspended}>
                  <Btn
                    className="w-full"
                    disabled={isSuspended}
                    isLoading={openNewLink.isPending}
                    onClick={() => openNewLink.mutate(proposalId)}
                  >
                    새 링크 만들기
                  </Btn>
                </SuspensionBlockedTip>
              </>
            )}
          </div>
          <div className="mt-3 border-t border-sz-n-100 pt-3 text-[11px] leading-[1.6] text-sz-n-500">
            {action.foot}
          </div>
        </div>

        <div className="min-w-0">
          {tab === "DOCUMENT" && (
            <div className="flex justify-center">
              <ProposalDocument content={content} linkCode={code} />
            </div>
          )}
          {tab === "LINK" && (
            <div className="flex flex-col items-center gap-2.5 pt-1">
              <span className="text-[11px] text-sz-n-500">
                {PROPOSAL_LINK_BASE}
                {code} · 휴대폰 화면 비율 · 스크롤해서 끝까지 볼 수 있어요
              </span>
              <div className="h-[844px] w-[390px] overflow-hidden rounded-[12px] border border-sz-n-300 bg-white shadow-[0_1px_3px_rgba(0,0,0,.08)]">
                <LinkPreview content={content} />
              </div>
            </div>
          )}
          {tab === "GUIDE" && (
            <div className="mx-auto w-[620px]">
              <div className="mb-2 flex items-center justify-between text-[12px] text-sz-n-600">
                <span>
                  <b className="font-semibold text-sz-n-900">안내문</b>{" "}
                  {guideText.length.toLocaleString()}자 · 받는 사람 · 메시지
                  빼고
                </span>
              </div>
              <pre className="m-0 rounded-[8px] border border-sz-n-200 bg-white px-[18px] py-4 font-[inherit] text-[12px] leading-[1.75] whitespace-pre-wrap text-sz-n-900">
                {guideText}
              </pre>
              <div className="mt-2 text-[11px] text-sz-n-500">
                보낼 때 채워지는 자리 · 받는 사람을 비우면 「안녕하세요.」,
                메시지를 비우면 그 문단이 빠져요
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  )
}
