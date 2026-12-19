/**
 * 없는 한자 제보 — 입력 정리·검증·'이미 있는 한자' 판정 (원본 가치작명소 제보 규칙 그대로, 순수 함수).
 * 소리(음)나 한자 중 하나만 있어도 보낼 수 있다. 둘 다 비면 막는다.
 */
export const REPORT_NEED = '소리(음)나 한자 중 하나는 입력해 주세요';

export interface ReportInput {
  eum: string;
  hanja: string;
  hun: string;
}
export type ReportCheck = { ok: true; value: ReportInput } | { ok: false; error: string; value: ReportInput };

/** 입력 정리: 음 1글자·한자만 2글자까지·뜻 12자까지. 한글 음이 아니면 빈 값으로 보낸다 */
export function validateReport(eum: string, hanja: string, hun: string): ReportCheck {
  const e = String(eum || '').trim().slice(0, 1);
  const h = [...String(hanja || '')].filter((c) => /[\u3400-\u9fff\uf900-\ufaff]/.test(c)).join('').slice(0, 2);
  const t = String(hun || '').trim().slice(0, 12);
  const validEum = /^[가-힣]$/.test(e);
  const value = { eum: validEum ? e : '', hanja: h, hun: t };
  if (!validEum && !h) return { ok: false, error: REPORT_NEED, value };
  return { ok: true, value };
}

export interface HanjaLike {
  ch: string;
  eum: string;
  hun: string;
  strokes: number;
}
/**
 * 이미 앱에 있는 한자 찾기 — 한자를 적었으면 그 글자들, 아니면 음+뜻이 맞는 글자.
 * `canForce`: 한자를 적지 않았을 때만 '찾는 글자가 아니에요 · 그래도 제보하기'를 보여 준다.
 */
export function findExisting(
  v: ReportInput,
  byChar: (c: string) => HanjaLike | undefined,
  candidates: (eum: string) => HanjaLike[]
): { found: HanjaLike[]; canForce: boolean } {
  let found: HanjaLike[] = [];
  if (v.hanja) found = [...v.hanja].map((c) => byChar(c)).filter((x): x is HanjaLike => !!x);
  else if (v.eum && v.hun) {
    let w = v.hun.replace(/\s+/g, '');
    if (w.length > 1 && w.endsWith(v.eum)) w = w.slice(0, -1);
    found = candidates(v.eum).filter((h) => h.eum === v.eum && (h.hun === w || (w.length >= 2 && (h.hun.includes(w) || w.includes(h.hun)))));
  }
  return { found, canForce: !v.hanja };
}
