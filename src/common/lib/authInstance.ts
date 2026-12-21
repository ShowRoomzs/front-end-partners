import { COOKIE_NAME } from "@/common/constants/cookie"
import { cookie, removeAuthCookie } from "@/common/lib/cookie"
import axios, { isAxiosError } from "axios"
import toast from "@/common/lib/toast"
import {
  holdForRetry,
  isNetworkFailure,
  isWriteRequest,
  NETWORK_FAILURE_DESCRIPTION,
  NETWORK_LOAD_FAILURE_TITLE,
} from "@/common/lib/networkFailureToast"

// 호출부에서 { suppressErrorToast: true }를 넘기면 이 인스턴스의 전역 에러 토스트를 끈다.
// (로그인/회원가입처럼 에러를 필드 인라인·배너로 직접 표현하는 화면 전용)
declare module "axios" {
  export interface AxiosRequestConfig {
    suppressErrorToast?: boolean
  }
}

export const authInstance = axios.create({
  baseURL: `${import.meta.env.VITE_API_URL}/v1`,
})

authInstance.interceptors.response.use(
  res => res,
  error => {
    const suppressErrorToast = error.config?.suppressErrorToast === true
    const hasAccessToken = !!cookie.get(COOKIE_NAME.ACCESS_TOKEN)
    if (error.response?.status === 401 && hasAccessToken) {
      removeAuthCookie(COOKIE_NAME.ACCESS_TOKEN)
      removeAuthCookie(COOKIE_NAME.REFRESH_TOKEN)
      // 세션 만료는 토스트가 아니라 로그인 화면으로(ui-partner-17-toast T4)
      if (!suppressErrorToast && window.location.pathname !== "/login") {
        window.location.replace("/login")
      }
      return
    }
    if (isAxiosError(error) && !suppressErrorToast) {
      if (isNetworkFailure(error)) {
        if (isWriteRequest(error)) {
          return holdForRetry(authInstance, error)
        }
        toast.error(NETWORK_LOAD_FAILURE_TITLE, {
          description: NETWORK_FAILURE_DESCRIPTION,
        })
      } else {
        toast.error(error.response?.data?.message)
      }
    }
    return Promise.reject(error)
  }
)
