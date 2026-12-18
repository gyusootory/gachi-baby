/**
 * 가치작명소 화면 로직 — gachi-naming 최신본(6b12e6d) docs/index.html의 UI 스크립트를 그대로 옮긴 순수 함수들.
 * 이름 분위기·조건, 새 이름 만들기, 추천 후보 묶음, 이름 풀이 문장, 부모 사주 조화, 가족 투표 링크.
 * 모두 기기 안에서만 계산한다(서버로 보내는 것 없음).
 */
import { NAMES, NG, ONE, SYL } from './names';
import {
  KoreanLunarCalendar,
  Naming as N,
  type El,
  type Evaluation,
  type Given,
  type Hanja,
  type Ranked,
  type Saju,
  type SajuLite,
  type Surname,
} from './index';

export type Gender = 'M' | 'F' | 'U';

// ---------- 새로운 이름 후보: 이름에 잘 쓰는 앞·뒤 글자 조합 (인기 이름에 없는 것만) ----------
export const GEN: Record<Gender, string[]> = { M: [], F: [], U: [] };
(['M', 'F'] as const).forEach((g) => {
  const pop = new Set(NAMES[g]);
  const seen = new Set<string>();
  SYL[g].a.forEach((x) =>
    SYL[g].b.forEach((y) => {
      const n = x + y;
      if (x !== y && !NG.has(n) && !pop.has(n) && !seen.has(n)) {
        seen.add(n);
        GEN[g].push(n);
      }
    })
  );
  ONE[g].forEach((n) => {
    if (!pop.has(n)) GEN[g].push(n);
  });
});
GEN.U = [...new Set([...GEN.M, ...GEN.F])].filter((n) => !NAMES.U.includes(n));

export const hasBat = (c: string) => (c.charCodeAt(0) - 0xac00) % 28 !== 0;

// ---------- 이름 분위기: 한글 소리(첫소리·받침)로만 판정 · 모든 이름은 정확히 하나에 속함 ----------
export type Feel = 'light' | 'lively' | 'cozy' | 'neat' | 'flow' | 'firm';
export const FEELS: { key: Feel; label: string; ex: string; desc: string }[] = [
  { key: 'light', label: '맑고 가벼운', ex: '서아 · 연우', desc: '받침 없이 끝나고, 소리가 모두 부드러운 이름 (ㅇ·ㅎ·ㅅ·ㄴ·ㄹ·ㅁ 위주)' },
  { key: 'lively', label: '밝고 경쾌한', ex: '지우 · 건우', desc: '받침 없이 끝나고, ㄱ·ㄷ·ㅈ·ㅊ 같은 또렷한 소리가 들어간 이름' },
  { key: 'cozy', label: '부드럽고 포근한', ex: '서윤 · 하린', desc: 'ㄴ·ㅁ·ㅇ 받침으로 끝나고, 소리가 모두 부드러운 이름' },
  { key: 'neat', label: '단정하고 또렷한', ex: '도윤 · 지안', desc: 'ㄴ·ㅁ·ㅇ 받침으로 끝나고, 또렷한 소리가 들어간 이름' },
  { key: 'flow', label: '유려하게 흐르는', ex: '하율 · 한결', desc: 'ㄹ 받침으로 끝나 굴러가듯 이어지는 이름' },
  { key: 'firm', label: '힘 있고 묵직한', ex: '준혁 · 은석', desc: 'ㄱ·ㅂ·ㅅ 같은 받침으로 단단하게 끝나는 이름' },
];
export const FEEL_KO = Object.fromEntries(FEELS.map((f) => [f.key, f.label])) as Record<Feel, string>;
export const FEEL_MAX = 2;
const FIRM_CHO = new Set([0, 1, 3, 4, 7, 8, 10, 12, 13, 14, 15, 16, 17]); // ㄱㄲㄷㄸㅂㅃㅆㅈㅉㅊㅋㅌㅍ
export function feelOf(n: string): Feel | '' {
  const ds = [...n].map(N.decompose).filter((d): d is NonNullable<typeof d> => !!d);
  if (!ds.length) return '';
  const j = ds[ds.length - 1].jong;
  const firm = ds.some((d) => FIRM_CHO.has(d.cho));
  if (j === 0) return firm ? 'lively' : 'light';
  if (j === 4 || j === 16 || j === 21) return firm ? 'neat' : 'cozy'; // ㄴ ㅁ ㅇ
  if (j >= 8 && j <= 15) return 'flow'; // ㄹ (겹받침 포함)
  return 'firm';
}
// 가장 흔한 이름(남녀 각 상위 15개): '너무 흔하지 않게'에서 뺌
export const TOP_COMMON = new Set([...NAMES.M.slice(0, 15), ...NAMES.F.slice(0, 15)]);

export type Style = 'pop' | 'mid' | 'new' | 'any';
export interface Cond {
  first: string;
  last: string;
  style: Style;
  feels: Feel[];
}
export const STYLES: { key: Style; label: string }[] = [
  { key: 'pop', label: '인기 이름 위주' },
  { key: 'mid', label: '너무 흔하지 않게' },
  { key: 'new', label: '새로운 이름 위주' },
  { key: 'any', label: '고려 안 함' },
];
export const oneHangul = (v: string) => (String(v).match(/[가-힣]/) || [''])[0];
export const condOk = (c: Cond, n: string) =>
  (!c.first || n[0] === c.first) &&
  (!c.last || n[n.length - 1] === c.last) &&
  (!c.feels.length || c.feels.includes(feelOf(n) as Feel));

/** 지금 조건(성별·첫/끝 글자·외자)에서 분위기마다 남는 이름 수 — 0이면 그 분위기는 흐리게 */
export function feelCounts(g: Gender, c: Cond, allowOne: boolean): Record<Feel, number> {
  const len = (x: string) => x.length === 2 || allowOne;
  const base = [...new Set(NAMES[g].concat(GEN[g]))].filter((x) => len(x) && condOk({ ...c, feels: [] }, x));
  const out = {} as Record<Feel, number>;
  FEELS.forEach((f) => (out[f.key] = base.filter((x) => feelOf(x) === f.key).length));
  return out;
}
export function condMatches(g: Gender, c: Cond, allowOne: boolean) {
  const len = (x: string) => x.length === 2 || allowOne;
  return [...new Set(NAMES[g].concat(GEN[g]))].filter((x) => len(x) && condOk(c, x)).length;
}
export function condSummary(c: Cond) {
  const parts = [
    c.first && `첫 ‘${c.first}’`,
    c.last && `끝 ‘${c.last}’`,
    ...c.feels.map((f) => FEEL_KO[f]),
    c.style === 'mid' && '덜 흔하게',
    c.style === 'new' && '새 이름 위주',
  ].filter(Boolean) as string[];
  return parts.length > 3 ? parts.slice(0, 3).join(' · ') + ` 외 ${parts.length - 3}` : parts.join(' · ');
}

// ---------- 생년월일 읽기 (양력·음력·윤달 → 사주) ----------
export type Cal = 'solar' | 'lunar' | 'leap';
export interface BirthInput {
  date: string; // YYYY-MM-DD (음력이면 음력 날짜)
  cal: Cal;
  time: string; // HH:MM 또는 ''
  unknown: boolean; // 시간 모름
  correct: boolean; // 서울 경도 보정(−30분)
}
export type BirthResult = Saju | { error: string } | null;
export const isErr = (b: BirthResult): b is { error: string } => !!b && 'error' in b;
export const sajuOf = (b: BirthResult): Saju | null => (b && !isErr(b) ? b : null);

export function readBirth(b: BirthInput): BirthResult {
  const m0 = /^(\d{4})-(\d{2})-(\d{2})$/.exec(b.date);
  if (!m0) return null;
  let [y, m, d] = [Number(m0[1]), Number(m0[2]), Number(m0[3])];
  if (y < 1900 || y > 2050) return { error: '날짜를 확인해 주세요 (1900~2050년)' };
  if (b.cal === 'solar') {
    if (new Date(y, m - 1, d).getDate() !== d) return { error: `${m}월에는 ${d}일이 없어요. 날짜를 확인해 주세요` };
  } else {
    const c = new KoreanLunarCalendar();
    if (!c.setLunarDate(y, m, d, b.cal === 'leap'))
      return { error: '음력 날짜를 확인해 주세요. 그해에 그 윤달이 있는지, 그 달이 며칠까지인지 확인해 주세요.' };
    const s = c.getSolarCalendar();
    [y, m, d] = [s.year, s.month, s.day];
  }
  const t = /^(\d{1,2}):(\d{2})$/.exec(b.time);
  const known = !b.unknown && !!t;
  return N.saju({ y, m, d, hour: known ? Number(t![1]) : null, minute: known ? Number(t![2]) : null, correct: b.correct });
}

// ---------- 이름 풀이 문장: 엔진이 계산한 값(용신·발음오행·81수리·음양)을 근거로 씀 ----------
export function josa(word: string, withB: string, withoutB: string) {
  const c = word.charCodeAt(word.length - 1) - 0xac00;
  return word + (c >= 0 && c <= 11171 && c % 28 ? withB : withoutB);
}
export const elK = (e: El) => `${e}(${N.EL_KO[e]})`;
const hzJ = (g: Hanja, withB: string, withoutB: string) => `${g.ch}(${g.hun} ${g.eum})` + (hasBat(g.eum) ? withB : withoutB);
// 81수리 4격이 맡는 시기·영역 (성명학에서 널리 쓰는 구분)
export const GY_LIFE: Record<string, [string, string, string]> = {
  원격: ['초년', '~20세', '타고난 기질·성장기'],
  형격: ['청년', '20~40세', '사회 활동·일'],
  이격: ['중장년', '40~60세', '대인 관계·가정'],
  정격: ['전체운', '평생', '이름 전체의 흐름'],
};
export interface Reading {
  head: string;
  saju: string;
  sound: string;
  flaw: string;
  none: boolean;
}
export function reading(given: Given[], ev: Evaluation, sj: SajuLite | null): Reading {
  const strong: [string, string][] = [];
  // 1) 사주 보완: 어떤 글자가 어떤 기운을 채우는지
  let saju: string;
  if (sj && sj.need && sj.need.length) {
    const fill = given.map((g, k) => ({ g, e: ev.gEls[k], r: sj.need.indexOf(ev.gEls[k]) }));
    const hit = fill.filter((x) => x.r >= 0);
    const tag = (r: number) => (r === 0 ? '가장 필요한(용신)' : r === 1 ? '그다음으로 필요한(희신)' : '사주에 비어 있는');
    if (hit.length) {
      const grp: { e: El; r: number; gs: Given[] }[] = [];
      hit.forEach((x) => {
        const o = grp.find((y) => y.e === x.e);
        if (o) o.gs.push(x.g);
        else grp.push({ e: x.e, r: x.r, gs: [x.g] });
      });
      const who = (gs: Given[]) =>
        gs.length === 1
          ? hzJ(gs[0], '이', '가')
          : `${gs
              .slice(0, -1)
              .map((g) => `${g.ch}(${g.hun} ${g.eum})` + (hasBat(g.eum) ? '과' : '와'))
              .join(' ')} ${hzJ(gs[gs.length - 1], '이', '가')} 함께`;
      saju = `사주에 ${grp.map((x) => `${tag(x.r)} ${elK(x.e)} 기운을 ${who(x.gs)}`).join(', ')} 채워 줍니다.`;
      const best = hit.slice().sort((a, b) => a.r - b.r)[0];
      strong.push([`사주에 필요한 ${elK(best.e)} 기운을 채우고`, `사주에 필요한 ${elK(best.e)} 기운을 채우는`]);
    } else {
      saju = `이름 한자의 기운(${[...new Set(ev.gEls)].map(elK).join('·')})이 사주에 필요한 ${sj.need
        .slice(0, 2)
        .map(elK)
        .join('·')} 기운과 겹치지 않아, 사주 보완 효과는 크지 않습니다.`;
    }
  } else {
    saju = '생년월일을 넣지 않아 사주 보완은 평가하지 않았고, 획수와 소리 위주로 보았습니다.';
  }
  // 2) 발음오행: 성 → 이름 소리의 흐름
  const chain = ev.syl.map((x, k) => `${x}(${ev.sEls[k]})`).join(' → ');
  const clash = ev.soundRel.map((r, k) => (r === '상극' ? `${ev.syl[k]}→${ev.syl[k + 1]}` : '')).filter(Boolean);
  let sound: string;
  if (ev.soundRel.every((r) => r === '상생')) {
    sound = `${chain}: 소리의 기운이 차례로 서로 살려 주는 상생 흐름이라, 부를 때 막힘이 없습니다.`;
    strong.push(['소리가 상생으로 이어지고', '소리가 상생으로 이어지는']);
  } else if (!clash.length) sound = `${chain}: 상생과 같은 기운(비화)으로 이어져 무난하게 흐릅니다.`;
  else
    sound = `${chain}: ${ev.soundRel
      .map(
        (r, k) =>
          `${ev.syl[k]}→${ev.syl[k + 1]}${josa(ev.syl[k + 1], '은', '는').slice(1)} ${
            r === '상생' ? '서로 살려 주는 상생' : r === '비화' ? '같은 기운(비화)' : '부딪히는 상극'
          }`
      )
      .join(', ')}으로 이어집니다.`;
  // 81수리 강점
  const bad = ev.gyeok.filter((g) => g.grade === 0);
  const half = ev.gyeok.filter((g) => g.grade === 1);
  if (!bad.length && !half.length) strong.push(['81수리 4격이 모두 길하고', '81수리 4격이 모두 길한']);
  else if (!bad.length) strong.push(['흉수 없이 4격이 고르고', '흉수 없이 4격이 고른']);
  if (ev.mixed) strong.push(['음양이 고루 섞이고', '음양이 고루 섞인']);
  // 3) 아쉬운 점: 가장 크게 깎인 이유 하나를 숨기지 않고 알려 줌
  const avoidHit = sj && sj.avoid ? given.filter((_, k) => sj.avoid.includes(ev.gEls[k])) : [];
  const ownWarn = ev.warn.filter((w) => !w.startsWith('흉수'));
  let flaw = '';
  let none = false;
  if (ownWarn.length) flaw = `${ownWarn[0]} — 이 점 때문에 감점이 있었습니다.`;
  else if (bad.length) {
    const g = bad[0];
    const L = GY_LIFE[g.key];
    flaw = `${g.key} ${g.num}수(${g.name})는 흉수로 보는 수라, ${L[0]}(${L[1]}) ${L[2]} 쪽 점수가 깎였습니다.`;
  } else if (avoidHit.length)
    flaw = `${avoidHit.map((g) => `${g.ch}의 ${elK(g.el)}`).join(', ')} 기운은 사주에 이미 많은 기운이라 보완 점수가 낮습니다.`;
  else if (!ev.mixed)
    flaw = `획수가 모두 ${ev.yy[0] === '양' ? '홀수(양)' : '짝수(음)'}라 음양이 한쪽으로 치우친 점이 아쉽습니다 (음양 0/10점).`;
  else if (clash.length)
    flaw = `성과 이름 소리 사이에 상극(${clash.join(', ')})이 있어 발음오행에서 ${Math.round((15 - ev.parts.sound) * 10) / 10}점이 빠졌습니다.`;
  else if (ev.samRel.includes('상극')) flaw = `천격·인격·지격(삼원오행) 흐름에 상극이 있어 삼원오행이 ${ev.parts.sam}/10점입니다.`;
  else if (half.length) {
    const g = half[0];
    const L = GY_LIFE[g.key];
    flaw = `${g.key} ${g.num}수(${g.name})는 반길(半吉)이라 ${L[0]} 운에서 만점보다 5점 낮습니다.`;
  } else if (sj && sj.need && ev.jaNote.every((n) => n !== '용신 보완'))
    flaw = `사주에 가장 필요한 ${elK(sj.need[0])} 기운을 직접 채우는 글자는 없어 자원오행이 ${ev.parts.ja}/25점입니다.`;
  else {
    flaw = '눈에 띄는 감점 요소가 없는 고른 구성입니다.';
    none = true;
  }
  const top = strong.slice(0, 2);
  const head = !top.length ? '점수 구성이 무난한 이름' : top.length === 1 ? `${top[0][1]} 이름` : `${top[0][0]}, ${top[1][1]} 이름`;
  return { head, saju, sound, flaw, none };
}

// 이름 뜻: 글자마다 '한자 + 뜻'
export const meanOf = (g: Hanja) => (g.ext || !g.mean || /의 뜻$/.test(g.mean) ? `${g.hun}` : g.mean);

export function cardText(ko: string, hz: string, given: Given[], ev: Evaluation, head: string) {
  return (
    `[가치육아 아기 작명]\n${ko} (${hz}) · ${Math.round(ev.total)}점 ${ev.grade}\n${head}\n` +
    given.map((g) => `${g.ch} ${g.hun} ${g.eum} — ${g.mean}`).join('\n')
  );
}

// ---------- 부모 사주 (선택): 아이 이름이 부모 사주와도 잘 어울리는지 보조로 봄 ----------
export interface Parent {
  who: string;
  sj: Saju;
}
export interface FamilyFit {
  adj: number;
  text: string;
}
/** 부모 조화 점수(순위 조정용, −4~+4): 부모 사주에 필요한 기운 +, 이미 많은 기운 −, 부모 일간을 살리는 기운 + */
export function familyFit(gEls: El[], parents: Parent[]): FamilyFit | null {
  if (!parents || !parents.length) return null;
  const elJ = (e: El, a: string, b: string) => elK(e) + (hasBat(N.EL_KO[e]) ? a : b);
  let sum = 0;
  const fills: string[] = [];
  const lifts: string[] = [];
  const bad: string[] = [];
  const top: Record<string, string[]> = {};
  const oth: Record<string, string[]> = {};
  parents.forEach(({ who, sj }) => {
    const me = sj.dayMaster.el;
    new Set(gEls).forEach((e) => {
      const r = sj.need.indexOf(e);
      if (r === 0) {
        sum += 1;
        (top[who] = top[who] || []).push(elK(e));
      } else if (r > 0) {
        sum += 0.6;
        (oth[who] = oth[who] || []).push(elK(e));
      } else if (sj.avoid.includes(e)) {
        sum -= 1;
        bad.push(`${elK(e)}${hasBat(N.EL_KO[e]) ? '은' : '는'} ${who} 사주에 이미 많은 기운`);
      }
      if (N.GEN[e] === me) {
        sum += 0.3;
        lifts.push(`${who}의 일간 ${elJ(me, '을', '를')}`);
      }
    });
  });
  parents.forEach(({ who }) => {
    const ps = [top[who] && `가장 필요한 ${top[who].join('·')}`, oth[who] && `필요한 ${oth[who].join('·')}`].filter(Boolean);
    if (ps.length) fills.push(`${who} 사주에 ${ps.join('·')}`);
  });
  const u = (a: string[]) => [...new Set(a)];
  const adj = Math.max(-4, Math.min(4, Math.round(sum * 2) / 2));
  let text =
    (fills.length ? `이름 한자가 ${u(fills).join(', ')} 기운을 채워 줍니다. ` : '') +
    (lifts.length ? `${u(lifts).join(', ')} 살려 주는 상생 관계입니다. ` : '') +
    (bad.length ? `다만 ${u(bad).join(', ')}이라 조금 아쉬워요.` : '');
  if (!text) text = '부모 사주와 부딪히는 기운 없이 무난합니다.';
  return { adj, text: text.trim() };
}

export type Item = Ranked & { hangul: string; fam?: FamilyFit | null; alts?: Ranked[]; pop?: boolean; real?: boolean };
export const famKey = (x: Item) => x.ev.total + (x.fam ? x.fam.adj : 0);

// ---------- 이름 추천 후보 묶음 ----------
export interface Hang {
  eum: string;
  ch: string;
  pos: 0 | 1;
}
export interface PoolOpts {
  sur: Surname;
  gender: Gender;
  sj: Saju;
  cond: Cond;
  allowOne: boolean;
  hang: Hang | null;
  parents: Parent[];
}
export function buildPool(o: PoolOpts): { pool: Item[]; note: string } {
  const { sur, gender, sj, cond: c, allowOne } = o;
  const condOn = !!(c.first || c.last || c.feels.length);
  const len = (n: string) => n.length === 2 || allowOne;
  const popular = NAMES[gender].filter(len);
  const newer = GEN[gender].filter(len);
  // 흔한 정도: 인기 이름 위주 / 너무 흔하지 않게 / 새로운 이름 위주 / 고려 안 함
  let names = (
    c.style === 'any'
      ? popular.concat(newer)
      : c.style === 'new'
        ? newer
        : c.style === 'mid'
          ? popular.filter((n) => !TOP_COMMON.has(n)).concat(newer)
          : popular
  ).filter((n) => condOk(c, n));
  let widened = false;
  // 조건에 맞는 인기 이름이 적으면 새로운 이름까지 자동으로 넓힘
  if (c.style === 'pop' && condOn && names.length < 20) {
    names = names.concat(newer.filter((n) => condOk(c, n)));
    widened = true;
  }
  const h = o.hang ? N.byChar(o.hang.ch) : undefined;
  const hs = o.hang && h ? { h, pos: o.hang.pos, say: o.hang.eum || h.eum } : null;
  let fixed: (Hanja | null)[] | null = null;
  let realSet: Set<string> | null = null;
  if (hs) {
    const other = new Set<string>();
    const src = c.style !== 'pop' || widened ? NAMES[gender].concat(GEN[gender]) : NAMES[gender];
    src.forEach((n) => {
      if (n.length === 2) other.add(n[1 - hs.pos]);
    });
    names = [...other]
      .filter((x) => x !== hs.say)
      .map((x) => (hs.pos === 0 ? hs.say + x : x + hs.say))
      .filter((n) => !NG.has(n) && condOk(c, n));
    // 그 성별에서 실제로 쓰는 이름에 있는 조합을 우선 · 10개보다 적을 때만 그 밖의 조합까지
    const known = new Set([...NAMES[gender], ...GEN[gender]]);
    const real = names.filter((n) => known.has(n));
    if (real.length >= 10) names = real;
    else realSet = new Set(real);
    fixed = hs.pos === 0 ? [hs.h, null] : [null, hs.h];
  }
  const parts = [
    c.first && `첫 글자 ‘${c.first}’`,
    c.last && `끝 글자 ‘${c.last}’`,
    c.feels.length && c.feels.map((f) => `‘${FEEL_KO[f]}’`).join(' 또는 '),
    c.style === 'mid' && '너무 흔하지 않게',
    c.style === 'new' && '새로운 이름 위주',
  ].filter(Boolean);
  const note =
    (parts.length ? ' · 조건: ' + parts.join(', ') : '') +
    (o.parents.length ? ' · 부모 사주 함께 고려' : '') +
    (widened ? ' · 조건에 맞는 인기 이름이 적어 새로운 이름까지 넓혔어요' : '');
  const popSet = new Set(NAMES[gender]);
  let pool = names
    .map((n): Item | null => {
      const r = N.rankHanja(sur, n.split(''), sj, fixed, true);
      if (!r.length) return null;
      let best = r[0];
      let fam: FamilyFit | null = null;
      if (o.parents.length) {
        // 같은 이름의 상위 한자 조합 가운데 부모 사주와 더 어울리는 것을 고름
        const cc = r
          .slice(0, 30)
          .map((x) => ({ x, f: familyFit(x.ev.gEls, o.parents)! }))
          .sort((a, b) => b.x.ev.total + b.f.adj - (a.x.ev.total + a.f.adj))[0];
        best = cc.x;
        fam = cc.f;
      }
      return { hangul: n, ...best, fam, alts: r.filter((x) => x !== best).slice(0, 3), pop: popSet.has(n), real: !realSet || realSet.has(n) };
    })
    .filter((x): x is Item => !!x)
    .sort((a, b) => Number(b.real) - Number(a.real) || (widened && !hs ? Number(b.pop) - Number(a.pop) : 0) || famKey(b) - famKey(a));
  // 다양하게: 같은 첫 글자로 시작하는 이름은 앞쪽에 2개까지만 (항렬자로 첫 글자가 고정된 경우 제외)
  if (!(hs && hs.pos === 0) && !c.first) {
    const cnt: Record<string, number> = {};
    const front: Item[] = [];
    const back: Item[] = [];
    pool.forEach((x) => {
      const k = x.hangul[0];
      ((cnt[k] = (cnt[k] || 0) + 1) <= 2 ? front : back).push(x);
    });
    pool = front.concat(back);
  }
  return { pool, note };
}

/** 같은 사주·성씨에서 만들 수 있는 이름 후보 (이름 비교용) */
export function makePool(sur: Surname, gender: Gender | '', sj: Saju): Item[] {
  return NAMES[gender || 'U']
    .filter((n) => n.length === 2)
    .map((n) => {
      const r = N.rankHanja(sur, n.split(''), sj, null, true);
      return r.length ? { hangul: n, ...r[0] } : null;
    })
    .filter((x): x is Item => !!x)
    .sort((a, b) => b.ev.total - a.ev.total);
}

// ---------- 가족 투표 링크 (가치작명소 투표 화면으로 연결) ----------
// 링크에는 이름·한자·점수·사주에 필요한/많은 기운(오행 글자)만 담음 — 생년월일·성별은 넣지 않음.
// 투표는 가치작명소(gachi-naming.web.app)에서 받는다. 가치육아는 아무것도 서버로 보내지 않는다.
export const VOTE_BASE = 'https://gachi-naming.web.app/';
export interface VoteRow {
  surKo: string;
  surHz: string;
  hz: string;
  ko: string;
  score: number;
  need: string;
  avoid: string;
}
const b64e = (str: string) =>
  btoa(String.fromCharCode(...new TextEncoder().encode(str)))
    .replace(/\+/g, '-')
    .replace(/\//g, '_')
    .replace(/=+$/, '');
export function voteLink(rows: VoteRow[], rand: () => number = () => crypto.getRandomValues(new Uint32Array(1))[0] / 2 ** 32) {
  const abc = 'abcdefghijklmnopqrstuvwxyz0123456789';
  const id = Array.from({ length: 10 }, () => abc[Math.floor(rand() * 36) % 36]).join('');
  const d = b64e(JSON.stringify(rows.map((r) => [r.surKo, r.surHz, r.hz, r.ko, r.score, r.need, r.avoid])));
  return { id, url: `${VOTE_BASE}?vote=${id}&d=${d}` };
}

// ---------- 부모 사주 읽기 ----------
export interface ParentBirth {
  date: string;
  time: string;
  cal: Cal;
}
/** 켠 경우 한 분 이상·날짜가 맞는지 검사하고, 계산된 부모 사주 목록을 돌려줌 */
export function readParents(on: boolean, dad: ParentBirth, mom: ParentBirth): { parents: Parent[]; error: string } {
  if (!on) return { parents: [], error: '' };
  const parents: Parent[] = [];
  let error = '';
  ([['아빠', dad], ['엄마', mom]] as const).forEach(([who, p]) => {
    if (!p.date) return;
    const b = readBirth({ date: p.date, cal: p.cal, time: p.time, unknown: !p.time, correct: true });
    if (isErr(b)) error = error || `${who}: ${b.error}`;
    else if (b) parents.push({ who, sj: b });
  });
  if (!error && !parents.length) error = '부모 중 한 분 이상의 생년월일을 넣어 주세요 (넣지 않으려면 체크를 풀어 주세요)';
  return { parents: error ? [] : parents, error };
}
