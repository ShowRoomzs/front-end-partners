import { isCancel, type AxiosError, type AxiosInstance } from "axios"
import toast from "@/common/lib/toast"

declare module "axios" {
  export interface AxiosRequestConfig {
    /** 네트워크 실패 토스트 id — [다시 시도]한 요청이 또 실패하면 새로 쌓지 않고 같은 토스트를 오류로 되돌린다 */
    _networkToastId?: string
  }
}

/** 응답 없이 실패(네트워크 끊김 · CORS · 타임아웃) — 서버가 답한 4xx · 5xx와 다르다 */
export const isNetworkFailure = (error: AxiosError) =>
  !error.response && !!error.config && !isCancel(error)

/** 시안 17 rev.3 T6 「공통 · 네트워크 · 서버 실패」 문구 그대로(해요체) */
export const NETWORK_FAILURE_TITLE = "저장하지 못했어요"
/** 조회(GET) 실패 — 저장한 게 없으니 「저장하지 못했어요」 대신(시안 T6에 없는 경우라 같은 말투로 새로 씀) */
export const NETWORK_LOAD_FAILURE_TITLE = "불러오지 못했어요"
export const NETWORK_FAILURE_DESCRIPTION =
  "네트워크 연결을 확인한 뒤 다시 시도해 주세요"

/**
 * 쓰기 요청의 네트워크 실패 — 오류 토스트 + [다시 시도](ui-partner-17-toast T4).
 *
 * 호출부의 요청은 사용자가 고를 때까지 끝나지 않는다:
 * - [다시 시도] → 토스트를 진행 중으로 바꾸고 같은 요청을 다시 보낸다. 그 결과가 원래 요청의 결과가 된다
 *   (입력한 내용은 화면에 그대로 남고, 성공하면 호출부의 성공 토스트가 이어서 뜬다).
 * - 닫기 · Esc → 원래 실패로 끝난다(호출부의 catch).
 * 조회(GET)는 react-query가 다시 부르므로 여기서 붙잡지 않는다.
 */
export function holdForRetry(instance: AxiosInstance, error: AxiosError) {
  const config = error.config!
  return new Promise((resolve, reject) => {
    let retrying = false
    const options = {
      description: NETWORK_FAILURE_DESCRIPTION,
      action: {
        label: "다시 시도",
        keepOpen: true,
        onClick: () => {
          retrying = true
          toast.update(id, "loading", "다시 보내고 있어요…")
          instance.request({ ...config, _networkToastId: id }).then(
            response => {
              toast.dismiss(id)
              resolve(response)
            },
            retryError => {
              // 또 네트워크 실패면 안쪽 요청이 같은 토스트를 오류로 되돌려 둔 상태다 — 거기서 끝난 결과만 넘긴다
              if (!isNetworkFailure(retryError)) {
                toast.dismiss(id)
              }
              reject(retryError)
            }
          )
        },
      },
      onDismiss: () => {
        if (!retrying) {
          reject(error)
        }
      },
    }
    const id = config._networkToastId
      ? toast.update(
          config._networkToastId,
          "error",
          NETWORK_FAILURE_TITLE,
          options
        )
      : toast.error(NETWORK_FAILURE_TITLE, options)
  })
}

/** 쓰기 요청인지 — GET · HEAD는 조회 */
export const isWriteRequest = (error: AxiosError) => {
  const method = (error.config?.method ?? "get").toLowerCase()
  return method !== "get" && method !== "head"
}
