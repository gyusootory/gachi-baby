import { useEffect, useMemo, useState } from 'react';

const pad = (n: number) => String(n).padStart(2, '0');

function parse(value: string): { y: string; m: string; d: string } {
  if (!value) return { y: '', m: '', d: '' };
  const [y, m, d] = value.split('-');
  return { y: y ?? '', m: m ?? '', d: d ?? '' };
}

/**
 * 년·월·일 셀렉트. 네이티브 date 입력은 기기마다 동작이 달라서,
 * 생년월일처럼 한 번 정확히 넣는 값은 세 칸으로 받는다.
 */
export function DateSelect({
  value,
  onChange,
  minYear,
  maxYear,
}: {
  value: string;
  onChange: (value: string) => void;
  minYear: number;
  maxYear: number;
}) {
  const [parts, setParts] = useState(() => parse(value));

  useEffect(() => {
    setParts((prev) => {
      const joined = prev.y && prev.m && prev.d ? `${prev.y}-${prev.m}-${prev.d}` : '';
      return joined === value ? prev : parse(value);
    });
  }, [value]);

  const years = useMemo(() => {
    const out: number[] = [];
    for (let year = maxYear; year >= minYear; year -= 1) out.push(year);
    return out;
  }, [minYear, maxYear]);

  const maxDay = parts.y && parts.m ? new Date(Number(parts.y), Number(parts.m), 0).getDate() : 31;

  const update = (nextPartial: Partial<{ y: string; m: string; d: string }>) => {
    const next = { ...parts, ...nextPartial };
    if (next.d && Number(next.d) > maxDayOf(next.y, next.m)) {
      next.d = pad(maxDayOf(next.y, next.m));
    }
    setParts(next);
    if (next.y && next.m && next.d) onChange(`${next.y}-${next.m}-${next.d}`);
  };

  return (
    <div className="grid grid-cols-3 gap-2">
      <select className="select" aria-label="년" value={parts.y} onChange={(e) => update({ y: e.target.value })}>
        <option value="">년</option>
        {years.map((year) => (
          <option key={year} value={String(year)}>
            {year}년
          </option>
        ))}
      </select>
      <select
        className="select"
        aria-label="월"
        value={parts.m}
        onChange={(e) => update({ m: e.target.value })}
        disabled={!parts.y}
      >
        <option value="">월</option>
        {Array.from({ length: 12 }, (_, i) => i + 1).map((mm) => (
          <option key={mm} value={pad(mm)}>
            {mm}월
          </option>
        ))}
      </select>
      <select
        className="select"
        aria-label="일"
        value={parts.d}
        onChange={(e) => update({ d: e.target.value })}
        disabled={!parts.m}
      >
        <option value="">일</option>
        {Array.from({ length: maxDay }, (_, i) => i + 1).map((dd) => (
          <option key={dd} value={pad(dd)}>
            {dd}일
          </option>
        ))}
      </select>
    </div>
  );
}

function maxDayOf(y: string, m: string): number {
  if (!y || !m) return 31;
  return new Date(Number(y), Number(m), 0).getDate();
}
