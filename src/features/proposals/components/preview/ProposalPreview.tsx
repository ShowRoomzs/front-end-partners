import { ModalShell } from "@/common/components/ModalShell/ModalShell"
import Btn from "@/features/contracts/components/shared/Btn"
import LinkPreview from "@/features/proposals/components/preview/LinkPreview"
import ClosedLinkNotice from "@/features/proposals/components/send/ClosedLinkNotice"
import {
  PublicLinkClosedError,
  useCopyInvite,
  useOpenNewPublicLink,
  useProposalDetail,
  useProposalGuideText,
} from "@/features/proposals/hooks/useProposalQueries"
import { PREVIEW_LINK_CODE } from "@/features/proposals/utils/editor"
import { buildGuideText } from "@/features/proposals/utils/guideText"
import { closedPublicLinkOf } from "@/features/proposals/utils/publicLink"
import type {
  ProposalContent,
  ProposalExternalMethod,
} from "@/features/proposals/types"
import {
  SuspensionBlockedTip,
  useAccountSuspension,
} from "@/features/suspension"
import { cn } from "@/lib/utils"

/** DM 한 번에 들어가는 글자 수 */
const DM_LIMIT = 1000

/**
 * P3a 미리보기 — 작성 화면 위의 창 하나(920px)에 제안 링크(왼쪽)와 안내문(오른쪽)을 나란히 보여 준다.
 * [링크 복사] · [안내문 복사]는 공용 링크로 나가고, 저장된 뒤에만 켜진다(P3g). 공용 링크를 닫았으면 꺼지고
 * [새 링크 만들기]가 보인다(P3l).
 */
export default function ProposalPreview(props: {
  content: ProposalContent
  proposalId: number | null
  isSaved: boolean
  /** 지금 진열 중인 상품 — 여기 없는 상품은 상세가 열리지 않는다 */
  displayedProductIds: Set<number>
  /** [보내기] · [저장하고 보내기]를 누를 수 있는가 */
  canSend: boolean
  onClose: () => void
  onSend: () => void
}) {
  const {
    content,
    proposalId,
    isSaved,
    displayedProductIds,
    canSend,
    onClose,
    onSend,
  } = props
  // 저장된 제안서는 서버가 만든 안내문(보낼 때와 같은 글) · 저장 전엔 화면에서 만든 글
  const serverGuide = useProposalGuideText(isSaved ? proposalId : null)
  const guideText =
    (isSaved ? serverGuide.data?.text : null) ??
    buildGuideText(content, { code: PREVIEW_LINK_CODE })
  const { data: detail } = useProposalDetail(proposalId)
  const copyInvite = useCopyInvite()
  const openNewLink = useOpenNewPublicLink()
  const { isSuspended } = useAccountSuspension()
  const closedLink = isSaved ? closedPublicLinkOf(detail) : null
  const hasNotice = !isSaved || closedLink !== null
  const copyingChannel = copyInvite.isPending
    ? copyInvite.variables.channel
    : null

  const copyButton = (channel: ProposalExternalMethod, label: string) => (
    <Btn
      className="h-7 shrink-0 px-2.5"
      disabled={hasNotice || proposalId === null || copyInvite.isPending}
      isLoading={copyingChannel === channel}
      onClick={async () => {
        if (proposalId === null) return
        try {
          await copyInvite.mutateAsync({ proposalId, channel })
        } catch (error) {
          // 다른 창에서 링크를 닫았다 — 버튼이 꺼지고 안내 줄이 보인다
          if (error instanceof PublicLinkClosedError) return
          // 서버 오류 문구는 apiInstance가 띄운다
        }
      }}
    >
      {label}
    </Btn>
  )
  /** 시안 580px(안내 줄이 있으면 530px) — 낮은 화면에서는 창이 넘치지 않게 줄인다 */
  const paneClass = cn(
    "overflow-hidden rounded-[12px]",
    hasNotice
      ? "h-[min(530px,calc(100vh-356px))]"
      : "h-[min(580px,calc(100vh-306px))]"
  )

  return (
    <ModalShell
      isOpen
      title={`미리보기 · ${content.title.trim() || "제목 없는 제안서"}`}
      width={920}
      onClose={onClose}
      bodyClassName="px-5 py-[18px]"
      footer={
        <>
          <Btn onClick={onClose}>닫기</Btn>
          <SuspensionBlockedTip blocked={isSuspended}>
            <Btn
              variant="primary"
              disabled={!canSend || isSuspended}
              onClick={onSend}
            >
              {isSaved ? "보내기" : "저장하고 보내기"}
            </Btn>
          </SuspensionBlockedTip>
        </>
      }
    >
      {!isSaved ? (
        <ClosedLinkNotice
          className="mb-3.5"
          text="저장하면 복사하고 보낼 수 있어요"
        />
      ) : (
        closedLink &&
        proposalId !== null && (
          <ClosedLinkNotice
            className="mb-3.5"
            text="공용 링크를 닫아서 지금은 복사할 수 없어요"
            isPending={openNewLink.isPending}
            onOpenNew={() => openNewLink.mutate(proposalId)}
          />
        )
      )}
      <div className="grid grid-cols-[390px_minmax(0,1fr)] gap-6">
        <div className="min-w-0">
          <div className="mb-3 flex min-h-10 items-center justify-between">
            <b className="text-[13px] font-semibold text-sz-n-900">제안 링크</b>
            {copyButton("LINK", "링크 복사")}
          </div>
          <div
            className={cn(
              paneClass,
              "border border-sz-n-300 bg-white shadow-[0_1px_3px_rgba(0,0,0,.08)]"
            )}
          >
            <LinkPreview
              content={content}
              displayedProductIds={displayedProductIds}
            />
          </div>
        </div>
        <div className="min-w-0">
          <div className="mb-3 flex min-h-10 items-center justify-between">
            <div>
              <b className="block text-[13px] leading-[1.4] font-semibold text-sz-n-900">
                안내문
              </b>
              <span className="text-[12px] text-sz-n-600">
                DM · 문자 · 카톡에 그대로 붙여 보내요
                {guideText.length > DM_LIMIT &&
                  ` · ${guideText.length.toLocaleString("ko-KR")}자라 DM 한 번(1,000자)에 다 들어가지 않아요`}
              </span>
            </div>
            {copyButton("GUIDE_TEXT", "안내문 복사")}
          </div>
          <pre
            className={cn(
              paneClass,
              "m-0 overflow-y-auto border border-sz-n-200 bg-sz-n-50 px-[18px] py-4 font-[inherit] text-[12px] leading-[1.75] break-words whitespace-pre-wrap text-sz-n-900"
            )}
          >
            {guideText}
          </pre>
        </div>
      </div>
    </ModalShell>
  )
}
