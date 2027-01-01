import { useEffect } from "react"

const STUDIO_LOGIN_URL = "https://studio.showroomz.co.kr/login"

/** 옛 크리에이터 가입 주소(/register/creator) — 인플루언서는 쇼룸 스튜디오에서 로그인한다 */
export default function StudioLoginRedirect() {
  useEffect(() => {
    window.location.replace(STUDIO_LOGIN_URL)
  }, [])

  return null
}
