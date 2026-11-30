import type { Gender } from '../types';

/**
 * 가치육아 v9 — 성별 고르기 칩 (아직 몰라요 · 아들 · 딸)
 * 온보딩과 설정의 아이 정보에서 같은 모양으로 쓴다.
 * 고른 값은 시기별 캐릭터(딸 `girl_`, 그 외 `boy_`)를 고르는 데만 쓰인다.
 */
const OPTIONS: { value: Gender; label: string }[] = [
  { value: 'unknown', label: '아직 몰라요' },
  { value: 'boy', label: '아들' },
  { value: 'girl', label: '딸' },
];

export default function GenderChips({
  value,
  onChange,
  label = '아이 성별',
}: {
  value: Gender;
  onChange: (gender: Gender) => void;
  label?: string;
}) {
  return (
    <div className="segmented" role="group" aria-label={label}>
      {OPTIONS.map((o) => (
        <button
          key={o.value}
          type="button"
          aria-pressed={value === o.value}
          onClick={() => onChange(o.value)}
        >
          {o.label}
        </button>
      ))}
    </div>
  );
}
