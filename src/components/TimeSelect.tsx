const pad = (n: number) => String(n).padStart(2, '0');

/**
 * 태어난 시각 — 시·분 셀렉트 두 칸. 아이폰 사파리의 네이티브 time 입력은
 * 칸 밖으로 넘치고 비어 있을 때 아무 글자도 안 보여서, DateSelect처럼 셀렉트로 받는다.
 * value: 'HH:MM' 또는 '' (모름)
 */
export function TimeSelect({
  value,
  onChange,
  label = '태어난 시각',
  disabled,
}: {
  value: string;
  onChange: (value: string) => void;
  label?: string;
  disabled?: boolean;
}) {
  const m = /^(\d{1,2}):(\d{2})$/.exec(value);
  const h = m ? String(Number(m[1])) : '';
  const mi = m ? m[2] : '';
  return (
    <div className="time-select">
      <select
        className="select"
        aria-label={`${label} 시`}
        value={h}
        disabled={disabled}
        onChange={(e) => onChange(e.target.value === '' ? '' : `${pad(Number(e.target.value))}:${mi || '00'}`)}
      >
        <option value="">시 (모름)</option>
        {Array.from({ length: 24 }, (_, i) => (
          <option key={i} value={String(i)}>
            {i < 12 ? '오전' : '오후'} {i % 12 === 0 ? 12 : i % 12}시
          </option>
        ))}
      </select>
      <select
        className="select"
        aria-label={`${label} 분`}
        value={mi}
        disabled={disabled || h === ''}
        onChange={(e) => onChange(`${pad(Number(h))}:${e.target.value}`)}
      >
        <option value="">분</option>
        {Array.from({ length: 60 }, (_, i) => (
          <option key={i} value={pad(i)}>
            {i}분
          </option>
        ))}
      </select>
    </div>
  );
}
