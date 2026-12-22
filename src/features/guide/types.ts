/** guide-content.json의 메뉴 키(사진 파일 이름 `g-<key>-NN.webp`의 그 키) */
export type GuideMenuKey =
  | "home"
  | "product"
  | "proposal"
  | "conn"
  | "contract"
  | "groupbuy"
  | "order"
  | "claim"
  | "settle"
  | "perf"
  | "inq"
  | "info"

export interface GuideStep {
  title: string
  desc: string
  /** assets 폴더의 파일 이름 */
  image: string
  /** 사진 기준 % — [왼쪽, 위, 너비, 높이] · 한 장에 두 곳이면 두 개 */
  boxes: ReadonlyArray<ReadonlyArray<number>>
}

export interface GuideMenu {
  key: GuideMenuKey
  name: string
  /** 모달 머리 글자(「홈 사용 가이드」) */
  title: string
  steps: ReadonlyArray<GuideStep>
}
