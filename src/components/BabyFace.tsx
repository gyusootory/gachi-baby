/**
 * 가치육아 v5 아기 캐릭터 — 앱 아이콘(icon-512-v5)과 같은 모양을 화면용 SVG 로 그린다.
 * 좌표는 아이콘 생성 스크립트(_v5_assets/baby.py)와 같은 비율을 100 기준으로 옮긴 것.
 */
export default function BabyFace({
  size = 28,
  className,
  tight = false,
}: {
  size?: number;
  className?: string;
  /** 얼굴에 딱 맞게 잘라 보여줄지 — 배지·아바타용. 기본은 아이콘 비율 그대로. */
  tight?: boolean;
}) {
  return (
    <svg
      width={size}
      height={size}
      viewBox={tight ? '21.7 22.9 56 56' : '0 0 100 100'}
      fill="none"
      aria-hidden="true"
      focusable="false"
      className={className}
    >
      {/* 귀 · 얼굴 */}
      <ellipse cx="25.9" cy="54.8" rx="3.3" ry="3.1" fill="#FFE8D5" />
      <ellipse cx="73.5" cy="54.8" rx="3.3" ry="3.1" fill="#FFE8D5" />
      <ellipse cx="50" cy="54.8" rx="23.8" ry="22.8" fill="#FFE8D5" />
      {/* 볼 터치 */}
      <ellipse cx="34.8" cy="61.2" rx="3.4" ry="1.8" fill="#FFA89E" opacity="0.42" />
      <ellipse cx="65.2" cy="61.2" rx="3.4" ry="1.8" fill="#FFA89E" opacity="0.42" />
      {/* 정수리 머리 컬 */}
      <path
        d="M49.7 32.6Q49.2 26.2 56.6 25.8"
        stroke="#6C4E38"
        strokeWidth="3.3"
        strokeLinecap="round"
      />
      <path
        d="M56.6 25.8Q57.1 28.4 54.7 28.7"
        stroke="#6C4E38"
        strokeWidth="1.4"
        strokeLinecap="round"
      />
      {/* 눈 · 입 */}
      <circle cx="40.5" cy="54.2" r="1.95" fill="#382E27" />
      <circle cx="59.5" cy="54.2" r="1.95" fill="#382E27" />
      <path
        d="M47 66.1Q50 71.2 53 66.1"
        stroke="#382E27"
        strokeWidth="1.35"
        strokeLinecap="round"
      />
    </svg>
  );
}
