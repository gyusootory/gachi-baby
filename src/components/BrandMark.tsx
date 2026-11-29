/** 가치육아 브랜드 마크 — 앱 아이콘(딥블루 + 순백 체크 곡선)과 같은 모양을 화면용으로 그린다. */
export default function BrandMark({ size = 19 }: { size?: number }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 64 64"
      fill="none"
      aria-hidden="true"
      focusable="false"
    >
      <path
        d="M19.2 35.8 Q22.5 40.6 28 43 Q33.3 39.7 45.2 22.4"
        stroke="currentColor"
        strokeWidth={7.4}
        strokeLinecap="round"
      />
    </svg>
  );
}
