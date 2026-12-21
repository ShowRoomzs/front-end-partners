import { COOKIE_NAME } from "@/common/constants/cookie"
import { cookie, setAuthCookie } from "@/common/lib/cookie"
import { authService } from "@/features/auth/services/authService"
import axios from "axios"
import toast from "@/common/lib/toast"
import {
  holdForRetry,
  isNetworkFailure,
  isWriteRequest,
  NETWORK_FAILURE_DESCRIPTION,
  NETWORK_LOAD_FAILURE_TITLE,
} from "@/common/lib/networkFailureToast"

export const apiInstance = axios.create({
  baseURL: `${import.meta.env.VITE_API_URL}/v1`,
})
apiInstance.interceptors.request.use(config => {
  const accessToken = cookie.get(COOKIE_NAME.ACCESS_TOKEN)
  if (accessToken) {
    config.headers.Authorization = `Bearer ${accessToken}`
  }
  return config
})

/*
  동시에 여러 요청이 401을 받아도 갱신 요청은 하나만 나가도록 진행 중인 약속을 공유한다.
  화면 하나가 요약·목록·상세를 한꺼번에 불러서, 공유하지 않으면 만료 직후 갱신이 6~7번 겹친다.
  서버는 만료 3일 전부터 갱신 때 리프레시 토큰을 새로 발급하므로, 겹친 갱신은 첫 번째만 통하고
  나머지는 이미 바뀐 토큰을 보내 실패한다(그 요청들이 401로 끝난다).
*/
let refreshing: Promise<string> | null = null

function refreshAccessToken(refreshToken: string) {
  refreshing ??= authService
    .refresh(refreshToken)
    .then(({ accessToken, refreshToken: nextRefreshToken }) => {
      setAuthCookie(COOKIE_NAME.ACCESS_TOKEN, accessToken)
      setAuthCookie(COOKIE_NAME.REFRESH_TOKEN, nextRefreshToken)
      return accessToken
    })
    .finally(() => {
      refreshing = null
    })
  return refreshing
}

apiInstance.interceptors.response.use(
  res => res,
  async error => {
    const config = error.config ?? {}

    if (error.response?.status === 401) {
      const refreshToken = cookie.get(COOKIE_NAME.REFRESH_TOKEN)

      /*
        `_retry`가 없으면 갱신 후 재요청이 또 401일 때 갱신→재요청이 무한히 돈다.
        한 요청당 한 번만 갱신을 시도한다.
      */
      if (!refreshToken || config._retry) {
        return Promise.reject(error)
      }
      config._retry = true

      try {
        await refreshAccessToken(refreshToken)
        return await apiInstance(config)
      } catch {
        // 갱신 실패는 인터셉터 밖으로 흘리지 않는다 —
        // 여기서 던지면 원래 401이 갱신 에러로 바뀌어 원인을 못 찾는다
        return Promise.reject(error)
      }
    }

    // 호출부가 실패를 직접 화면에 그리는 요청은 토스트를 건너뛴다(중복 알림 방지)
    if (config.suppressErrorToast === true) {
      return Promise.reject(error)
    }

    /*
      네트워크 끊김·CORS·타임아웃이면 response 자체가 없다.
      쓰기 요청은 [다시 시도]를 붙여 붙잡아 둔다(ui-partner-17-toast T4) — 조회는 react-query가 다시 부른다.
    */
    if (isNetworkFailure(error)) {
      if (isWriteRequest(error)) {
        return holdForRetry(apiInstance, error)
      }
      toast.error(NETWORK_LOAD_FAILURE_TITLE, {
        description: NETWORK_FAILURE_DESCRIPTION,
      })
      return Promise.reject(error)
    }

    toast.error(error.response?.data?.message)
    return Promise.reject(error)
  }
)
