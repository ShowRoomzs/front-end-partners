import {
  K3Foot,
  K3Group,
  K3Plain,
} from "@/common/components/DetailLayout/DetailLayout"
import Btn from "@/features/contracts/components/shared/Btn"
import { CONTRACT_QUERY_KEYS } from "@/features/contracts/constants/queryKeys"
import { contractService } from "@/features/contracts/services/contractService"
import type {
  ContractDocument,
  ContractDocumentType,
} from "@/features/contracts/types"
import { formatMonthDayTime } from "@/features/contracts/utils/datetime"
import { formatFileSize } from "@/features/contracts/utils/format"
import { useQueries } from "@tanstack/react-query"

interface DocumentsCardProps {
  contractId: number
  contractNumber: string | null
  documents: Array<ContractDocument>
}

/**
 * 「계약 문서」 카드(B5 · B5b · B5r) — 서명 완료 계약서 · 감사추적인증서.
 * 운영팀이 전자계약 서비스에서 받아 올린 파일이라 자동 수신이 없다. 아직 없으면 「업로드 전」.
 */
export default function DocumentsCard(props: DocumentsCardProps) {
  const { contractId, contractNumber, documents } = props
  const rows: Array<{
    type: ContractDocumentType
    name: string
    description: string
    document: ContractDocument | undefined
  }> = [
    {
      type: "SIGNED_PDF",
      name: "서명 완료 계약서",
      description: contractNumber ?? "계약번호 미부여",
      document: documents.find(doc => doc.type === "SIGNED_PDF"),
    },
    {
      type: "AUDIT_TRAIL",
      name: "감사추적인증서",
      description: "서명자 신원 · 시각 · IP 기록",
      document: documents.find(doc => doc.type === "AUDIT_TRAIL"),
    },
  ]

  // 업로드 일시 · 용량은 문서 조회에만 있다 — 파일이 등록된 경우에만 부른다
  const metas = useQueries({
    queries: rows.map(row => ({
      queryKey: [CONTRACT_QUERY_KEYS.DETAIL, contractId, "document", row.type],
      queryFn: () => contractService.getDocument(contractId, row.type),
      enabled: row.document !== undefined,
      retry: false,
      staleTime: 60_000,
    })),
  })
  const uploadedAt = metas.find(meta => meta.data)?.data?.uploadedAt

  return (
    <K3Plain>
      <K3Group
        title="계약 문서"
        note={`운영팀이 전자계약 서비스에서 받아 등록${uploadedAt ? ` · ${formatMonthDayTime(uploadedAt)}` : ""}`}
      >
        {rows.map((row, index) => {
          const { document, name, description, type } = row
          const meta = metas[index].data
          return (
            <div
              key={type}
              className="mx-[18px] flex items-center gap-3 border-t border-sz-n-100 py-2.5"
            >
              <div className="flex h-10 w-[34px] shrink-0 items-center justify-center rounded-[4px] bg-sz-danger-bg text-[10px] font-bold text-sz-danger-text">
                PDF
              </div>
              <div className="min-w-0 flex-1">
                <div className="text-[12px] font-semibold text-sz-n-900">
                  {name}
                </div>
                <div className="mt-0.5 text-[11px] tabular-nums text-sz-n-500">
                  {description}
                  {meta
                    ? ` · ${formatFileSize(meta.sizeBytes)}`
                    : document
                      ? ""
                      : " · 업로드 전"}
                </div>
              </div>
              <Btn
                variant="secondary"
                className="h-[30px] px-3"
                disabled={!document}
                onClick={() =>
                  document &&
                  window.open(
                    meta?.downloadUrl ?? document.downloadUrl,
                    "_blank"
                  )
                }
              >
                다운로드
              </Btn>
            </div>
          )
        })}
      </K3Group>
      <K3Foot>
        분쟁 때 계약 내용과 서명 사실을 증명하는 원본이에요 · 따로 보관해 주세요
        · 파일이 없으면 운영팀에 업로드를 요청해 주세요
      </K3Foot>
    </K3Plain>
  )
}
