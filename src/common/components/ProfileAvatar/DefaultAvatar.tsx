/**
 * 프로필 사진이 없거나 못 불러올 때의 기본 그림(AK-62 · 결정 7-71) — 회색 원 + 인플루언서는 사람, 브랜드는
 * 차양 가게. 테두리 · 글자 없음. 좌표는 전달 묶음 `7_그림_파일/기본_프로필` SVG 그대로다.
 */
export default function DefaultAvatar(props: { kind: "creator" | "brand" }) {
  return (
    <svg
      viewBox="0 0 28 28"
      className="block size-full rounded-full"
      aria-hidden
    >
      <circle cx="14" cy="14" r="14" fill="var(--sz-n-200)" />
      {props.kind === "creator" ? (
        <g fill="var(--sz-n-400)">
          <circle cx="14" cy="11.2" r="4.6" />
          <path d="M4.6 28c0-6.2 4.2-10 9.4-10s9.4 3.8 9.4 10z" />
        </g>
      ) : (
        <g
          fill="var(--sz-n-400)"
          transform="translate(14 14) scale(.01692) translate(-480 487.5)"
        >
          <path d="M179-120q-24 0-42-18t-18-42v-339q-28-24-37-59t2-70l43-135q8-27 28-42t46-15h553q28 0 49 15.5t29 41.5l44 135q11 35 1.5 70T840-519v339q0 24-18 42t-42 18H179Zm391-430q29 0 49-19t16-46l-25-165H510v165q0 26 17 45.5t43 19.5Zm-187 0q28 0 47.5-19t19.5-46v-165H350l-25 165q-4 26 14 45.5t44 19.5Zm-182 0q24 0 41.5-16.5T263-607l26-173H189l-46 146q-10 31 8 57.5t50 26.5Zm557 0q32 0 50.5-26t8.5-58l-46-146H671l26 173q3 24 20.5 40.5T758-550Z" />
        </g>
      )}
    </svg>
  )
}
