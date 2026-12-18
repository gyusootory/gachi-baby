/**
 * 길일찾기 화면 로직 — 원본 gachi-taekil 앱(public/js/app.js @ f82f12e)의 계산·문구를 그대로 옮긴 순수 함수.
 * 화면(React)은 이 함수들만 불러 쓴다. 엔진(vendor/*.js)은 손대지 않는다.
 */
import {
  Taegil as T,
  TaekilBirth as B,
  type BirthCell,
  type BirthResult,
  type DayPurpose,
  type DayScore,
  type El,
  type Gender,
  type Person,
  type Pref,
  type Purpose,
  type Ymd,
} from './index';

const pad = (n: number) => String(n).padStart(2, '0');
export const WEEK = '일월화수목금토';

// ---------- 일의 종류 ----------
export type Wk = 'all' | 'off' | 'week';
/** [슬롯 id, 이름, 선택이면 1, 고정 성별] */
export type Slot = [string, string, 0 | 1, Gender?];
export interface CatDef {
  ko: string;
  ic: string;
  unit: '날' | '일시';
  h: string;
  p: string;
  slots?: Slot[];
  span?: number;
  wk?: Wk;
}
export const CATS: Purpose[] = ['birth', 'wed', 'move', 'open', 'contract'];
export const CAT: Record<Purpose, CatDef> = {
  wed: { ko: '결혼', ic: '婚', unit: '날', h: '두 사람에게 결혼하기 좋은 날을 골라 드려요', p: '두 사람의 생기복덕과 띠·일주, 황도·건제12신까지 맞춰 100점 만점으로 골라요.', slots: [['me', '본인', 0], ['partner', '예비 배우자', 0]], span: 6, wk: 'off' },
  move: { ko: '이사', ic: '移', unit: '날', h: '온 가족에게 이사하기 좋은 날을 골라 드려요', p: '손없는날만 보지 않고, 손 방향과 함께 사는 가족의 사주까지 맞춰 골라요.', slots: [['me', '본인', 0], ['partner', '배우자', 1], ['fam1', '가족', 1], ['fam2', '가족', 1]], span: 3, wk: 'all' },
  birth: { ko: '출산', ic: '産', unit: '일시', h: '아기가 태어날 날짜와 시각을 골라 드려요', p: '병원에서 안내받은 기간 안에서, 2시간 단위 시각마다 아기 사주를 계산해 부모님과의 조화까지 봐요.' },
  contract: { ko: '계약', ic: '契', unit: '날', h: '도장 찍기 좋은 계약하기 좋은 날을 골라 드려요', p: '계약하는 분의 생기복덕과 문서의 기운(인성), 정하고 붙잡는 날(定·執)을 맞춰 골라요.', slots: [['me', '계약하는 분', 0]], span: 1, wk: 'week' },
  open: { ko: '개업', ic: '開', unit: '날', h: '가게·회사 문 열기 좋은 개업하기 좋은 날을 골라 드려요', p: '대표의 생기복덕과 재물의 기운, 여는(開)·이루는(成) 날을 맞춰 골라요.', slots: [['me', '대표', 0], ['biz', '동업자', 1]], span: 3, wk: 'all' },
};
export const TAB_LABEL: Record<Purpose, string> = { birth: '출산', wed: '결혼', move: '이사', open: '개업', contract: '계약' };

/**
 * 출산 탭: 엄마·아빠 칸(가족 정보). 본인(selfRole)인 부모는 필수, 다른 부모는 선택 —
 * 원본의 '본인 필수·배우자 선택'과 같다. 성별은 칸이 정한다.
 */
export function slotsOf(cat: Purpose, selfRole: 'mom' | 'dad'): Slot[] {
  if (cat !== 'birth') return CAT[cat].slots!;
  return [
    ['mom', `엄마${selfRole === 'mom' ? ' (본인)' : ''}`, selfRole === 'mom' ? 0 : 1, 'F'],
    ['dad', `아빠${selfRole === 'dad' ? ' (본인)' : ''}`, selfRole === 'dad' ? 0 : 1, 'M'],
  ];
}
export const slotName = (label: string) => label.replace(/ \(.+\)/, '');

// ---------- 날짜 도구(원본 그대로) ----------
export const iso = (o: Ymd) => `${o.y}-${pad(o.m)}-${pad(o.d)}`;
export const parseIso = (v: string | null | undefined): Ymd | null => {
  const m = String(v || '').match(/^(\d{4})-(\d{2})-(\d{2})$/);
  return m ? { y: +m[1], m: +m[2], d: +m[3] } : null;
};
export const addDays = (o: Ymd, n: number): Ymd => T.fromJdn(T.jdn(o.y, o.m, o.d) + n);
export const addMonths = (o: Ymd, n: number): Ymd => {
  let y = o.y;
  let m = o.m + n;
  while (m > 12) {
    m -= 12;
    y++;
  }
  const last = new Date(y, m, 0).getDate();
  return addDays({ y, m, d: Math.min(o.d, last) }, -1);
};
export const nDays = (a: Ymd, b: Ymd) => T.jdn(b.y, b.m, b.d) - T.jdn(a.y, a.m, a.d) + 1;
export const md = (o: Ymd) => `${o.m}월 ${o.d}일(${WEEK[(T.jdn(o.y, o.m, o.d) + 1) % 7]})`;
export const todayYmd = (now = new Date()): Ymd => ({ y: now.getFullYear(), m: now.getMonth() + 1, d: now.getDate() });

// ---------- 사람 입력 ----------
export interface PersonForm {
  gender: Gender | '';
  cal: 'solar' | 'lunar';
  leap: boolean;
  /** 'YYYY-MM-DD' (DateSelect) */
  bdate: string;
  /** 'HH:MM' 또는 ''(모름) */
  time: string;
}
export const blankForm = (): PersonForm => ({ gender: '', cal: 'solar', leap: false, bdate: '', time: '' });

/** 1900~2050 · 양력은 실제 있는 날, 음력은 음력 표가 판단 */
export function parseBirth(v: string, lunar: boolean): Ymd | null {
  const m = String(v || '').match(/^(\d{4})\D?(\d{1,2})\D?(\d{1,2})$/);
  if (!m) return null;
  const y = +m[1];
  const mo = +m[2];
  const d = +m[3];
  if (y < 1900 || y > 2050 || mo < 1 || mo > 12 || d < 1 || d > (lunar ? 30 : 31)) return null;
  if (lunar) return { y, m: mo, d };
  if (new Date(y, mo - 1, d).getDate() !== d) return null;
  return { y, m: mo, d };
}
export function solarOfForm(x: PersonForm): Ymd | null {
  const d = parseBirth(x.bdate, x.cal === 'lunar');
  if (!d) return null;
  return x.cal === 'lunar' ? T.toSolar(d.y, d.m, d.d, x.leap) : d;
}
/** 음력으로 넣었는데 그런 날이 없을 때 이유(원본 문구) */
export function lunarWhy(x: PersonForm): string {
  const d = x.cal === 'lunar' && parseBirth(x.bdate, true);
  if (!d || T.toSolar(d.y, d.m, d.d, x.leap)) return '';
  if (x.leap && !T.toSolar(d.y, d.m, 1, true)) return `음력 ${d.y}년에는 윤${d.m}월이 없어요. 윤달 표시를 확인해 주세요`;
  return `음력 ${d.y}년 ${x.leap ? '윤' : ''}${d.m}월은 29일까지예요. 날짜를 확인해 주세요`;
}
export function toPerson(x: PersonForm, name: string): Person | null {
  const d = solarOfForm(x);
  if (!d || !x.gender) return null;
  const tm = (x.time || '').match(/^(\d{1,2}):(\d{2})/);
  return T.person({ name, gender: x.gender, y: d.y, m: d.m, d: d.d, hour: tm ? +tm[1] : null, minute: tm ? +tm[2] : 0 });
}

// ---------- 탭별 조건 ----------
export interface BirthOpts {
  from: string;
  to: string;
  pref: Pref;
  region: string;
  check: string;
}
export interface DayOpts {
  from: string;
  span: number;
  wk: Wk;
  dir: string;
  check: string;
}
export type Opts = BirthOpts | DayOpts;

/** 출산 기본 기간: 예정일 3주 전 ~ 하루 전(오늘 이후로), 예정일이 없으면 원본처럼 오늘+14 ~ +25 */
export function defaultOpts(cat: Purpose, t: Ymd, regionId = 'seoul', due?: string | null): Opts {
  if (cat === 'birth') {
    const dd = parseIso(due);
    const tk = iso(t);
    if (dd && iso(dd) > tk) {
      let f = addDays(dd, -21);
      if (iso(f) <= tk) f = addDays(t, 1);
      const to = addDays(dd, -1);
      if (nDays(f, to) >= 1) return { from: iso(f), to: iso(to), pref: 'all', region: regionId, check: '' };
    }
    return { from: iso(addDays(t, 14)), to: iso(addDays(t, 25)), pref: 'all', region: regionId, check: '' };
  }
  return { from: iso(t), span: CAT[cat].span!, wk: CAT[cat].wk!, dir: '', check: '' };
}

export function rangeOf(cat: Purpose, o: Opts): { from: Ymd | null; to: Ymd | null } {
  const f = parseIso(o.from);
  const t = cat === 'birth' ? parseIso((o as BirthOpts).to) : f && addMonths(f, +(o as DayOpts).span || 3);
  return { from: f, to: t };
}
/** 기간을 말로: '11월 27일(금)부터 2월 26일(금)까지, 92일을 살펴봐요' */
export function daysText(cat: Purpose, o: Opts): string {
  const { from: f, to: t } = rangeOf(cat, o);
  const d = f && t ? nDays(f, t) : 0;
  if (!f || !t || d < 1) return '';
  return cat === 'birth'
    ? `${d}일 · ${d > 31 ? '최대 31일까지 볼 수 있어요' : '7~14일을 권해요'}`
    : `${f.y}년 ${md(f)}부터 ${t.y !== f.y ? `${t.y}년 ` : ''}${md(t)}까지, ${d}일을 살펴봐요`;
}
/** 기간 검사 — 문제가 있으면 원본 안내 문구 */
export function rangeError(cat: Purpose, o: Opts): string {
  const { from: f, to: t } = rangeOf(cat, o);
  const max = cat === 'birth' ? 31 : 366;
  if (!f || !t) return '기간을 넣어 주세요';
  if (f.y < 1950 || t.y > 2050) return '1950년부터 2050년 사이의 날짜만 볼 수 있어요';
  if (nDays(f, t) < 1) return '종료일이 시작일보다 앞이에요';
  if (nDays(f, t) > max) return `기간은 최대 ${max}일까지예요`;
  return '';
}

/** 이사 방향 안내(원본 compassHtml) */
export function dirNote(dir: string): string {
  const parts = T.dirParts(dir || '');
  if (!dir) return '지도 앱에서 지금 집과 새집을 찍어 보면 새집이 어느 쪽인지 바로 보여요. 모르면 비워 둬도 결과가 나와요.';
  if (parts.length > 1) return `${dir}쪽은 ${parts.join('쪽과 ')}쪽에 걸쳐 있어서, 두 방향을 모두 살펴요(손이 둘 중 한쪽에 있어도 주의로 표시).`;
  return `${dir}쪽으로 이사해요. 그날 손이 ${dir}쪽에 있으면 피할 날로 표시해요.`;
}
export const COMPASS_ORDER = ['북서', '북', '북동', '서', '', '동', '남서', '남', '남동'];

/** 출산 선호 시간대 안내: '卯·辰·巳시 · 05:32~11:31 (서울 기준)' */
export function prefNote(pref: Pref, regionId: string): string {
  const reg = B.region(regionId);
  const cols = B.COLS[pref];
  return `${cols.map((b) => T.BRANCHES_KO[b]).join('·')}시 · ${B.clockOf(cols[0], reg).text.split('~')[0]}~${B.clockOf(cols[cols.length - 1], reg).text.split('~')[1]} (${reg.ko} 기준)`;
}

// ---------- 계산 ----------
export interface BirthRes {
  cat: 'birth';
  profiles: Person[];
  from: Ymd;
  to: Ymd;
  op: { pref: Pref; region: string };
  shared: boolean;
  data: BirthResult;
  byKey: Map<string, BirthCell>;
  check: Ymd | null;
}
export interface DayRes {
  cat: DayPurpose;
  profiles: Person[];
  from: Ymd;
  to: Ymd;
  op: { wk: Wk; dir: string };
  shared: boolean;
  days: DayScore[];
  byKey: Map<string, DayScore>;
  check: Ymd | null;
  /** 달력이 처음 보여 줄 달: 고른 요일 중 가장 좋은 날의 달 */
  calY: number;
  calM: number;
}
export type Res = BirthRes | DayRes;

export function passOf(x: DayScore, wk: Wk): boolean {
  return wk === 'all' || (wk === 'off' ? x.info.weekend || !!x.info.holiday : !x.info.weekend && !x.info.holiday);
}

export function computeBirth(profiles: Person[], from: Ymd, to: Ymd, op: { pref: Pref; region: string }, shared: boolean, check: Ymd | null = null): BirthRes {
  const data = B.analyze(profiles, from, to, op.pref, op.region);
  const byKey = new Map<string, BirthCell>();
  data.all.forEach((c) => byKey.set(`${c.date}|${c.b}`, c));
  return { cat: 'birth', profiles, from, to, op, shared, data, byKey, check };
}
export function computeDays(cat: DayPurpose, profiles: Person[], from: Ymd, to: Ymd, op: { wk: Wk; dir: string }, shared: boolean, check: Ymd | null = null): DayRes {
  const days = T.scan(cat, profiles, from, to, { dir: op.dir });
  const byKey = new Map<string, DayScore>();
  days.forEach((x) => {
    x.pass = passOf(x, op.wk);
    byKey.set(x.info.key, x);
  });
  const best = days.filter((x) => x.pass && x.grade !== '피할 날').sort((a, b) => b.total - a.total)[0];
  const cm = best ? best.info : from;
  return { cat, profiles, from, to, op, shared, days, byKey, check, calY: cm.y, calM: cm.m };
}

// ---------- 등급 ----------
export const DAY_G: Record<DayScore['grade'], number> = { 대길: 1, 길: 2, 보통: 3, 아쉬움: 4, '피할 날': 5 };
export const BIRTH_G: Record<BirthCell['grade'], number> = { top: 1, rec: 2, mid: 3, care: 5 };
export const WK_LABEL: Record<Wk, string> = { all: '모든 날', off: '주말·공휴일', week: '평일' };
export const PREF_LABEL: Record<Pref, string> = { all: '전체 시간대', am: '오전', pm: '오후' };

// ---------- 결혼·이사·계약·개업 ----------
/** 날 카드의 한 줄 총평(원본 dayHeadline 분기 그대로) */
export function dayHeadline(x: DayScore, cat: DayPurpose): string {
  const K = CAT[cat].ko;
  if (x.grade === '피할 날') return `${x.hardWhy || x.warns[0] || '흉한 기운'} — ${K}에는 피하는 게 좋은 날`;
  const s: [string, string][] = [];
  if (x.sg.length && x.sg.every((z) => ['생기', '천의', '복덕'].includes(z.nm)))
    s.push(x.sg.length > 1 ? ['모두에게 생기복덕이 들고', '모두에게 생기복덕이 드는'] : [`${x.sg[0].nm}일이라 기운이 맞고`, `${x.sg[0].nm}일이라 기운이 맞는`]);
  if (cat === 'move' && x.info.sonEmpty) s.push(['손없는날이고', '손없는날인']);
  if (x.info.hdGood) s.push([`황도 ${x.info.hwangdo}일이며`, `황도 ${x.info.hwangdo}일인`]);
  if (T.PURPOSE[cat].fav.has(x.info.geonje)) {
    const m = T.GEONJE_MEAN[x.info.geonje].replace(/ 날$/, '');
    s.push([`${m}(${x.info.geonje}) 날이고`, `${m}(${x.info.geonje}) 날인`]);
  }
  if (x.tags.includes('재물의 기운')) s.push(['재물의 기운이 들고', '재물의 기운이 드는']);
  if (x.tags.includes('문서의 기운')) s.push(['문서의 기운이 들고', '문서의 기운이 드는']);
  const t = s.slice(0, 2);
  if (!t.length) return x.warns.length ? `걸리는 점이 있어 ${K}에는 아쉬운 날` : '큰 흠 없이 무난한 날';
  return t.length === 1 ? `${t[0][1]} ${K}에 좋은 날` : `${t[0][0]} ${t[1][1]} 날`;
}
/** 카드 태그: '손없는날보다…' 설명 태그는 빼고 공휴일을 붙임 */
export const dayTags = (x: DayScore) => [...x.tags.filter((t) => !t.startsWith('손없는날보다')), ...(x.info.holiday ? [x.info.holiday] : [])];

/** 추천 순위 후보(고른 요일 + 피할 날 아님) */
export function goodDays(r: DayRes): DayScore[] {
  return r.days.filter((x) => x.pass && x.grade !== '피할 날').sort((a, b) => b.total - a.total || a.info.J - b.info.J);
}
/** 피해야 할 날: 점수 낮은 순, 이유가 다른 것 최대 3개 */
export function avoidDays(r: DayRes): DayScore[] {
  const av: DayScore[] = [];
  const seen = new Set<string>();
  r.days
    .filter((x) => x.pass && x.grade === '피할 날')
    .sort((a, b) => a.total - b.total)
    .forEach((x) => {
      const w = x.hardWhy || x.warns[0];
      if (av.length < 3 && !seen.has(w)) {
        av.push(x);
        seen.add(w);
      }
    });
  return av;
}
export interface DaySummary {
  n: number;
  daegil: number;
  gil: number;
  avoid: number;
  best: DayScore | null;
  people: { name: string; animal: string; need: El[] }[];
  years: { animal: string; daejang: string; samsal: string; hit: string[] }[];
  sonEmpty: number;
}
export function daySummary(r: DayRes): DaySummary {
  const list = r.days.filter((x) => x.pass);
  const good = goodDays(r);
  const cnt = (g: DayScore['grade']) => list.filter((x) => x.grade === g).length;
  const years: DaySummary['years'] = [];
  if (r.cat === 'move') {
    const ys = new Map<number, ReturnType<typeof T.yearDirs>>();
    [r.from, r.to].forEach((d) => {
      const y = T.yearDirs(d.y, d.m, d.d);
      ys.set(y.yearB, y);
    });
    const pp = T.dirParts(r.op.dir);
    [...ys.values()].forEach((y) =>
      years.push({ animal: y.animal, daejang: y.daejang, samsal: y.samsal, hit: [pp.includes(y.daejang) ? '대장군방' : '', pp.includes(y.samsal) ? '삼살방' : ''].filter(Boolean) })
    );
  }
  return {
    n: list.length,
    daegil: cnt('대길'),
    gil: cnt('길'),
    avoid: cnt('피할 날'),
    best: good[0] ?? null,
    people: r.profiles.map((p) => ({ name: p.name, animal: T.ANIMALS[p.sj.yB], need: p.sj.need.slice(0, 2) })),
    years,
    sonEmpty: list.filter((x) => x.info.sonEmpty).length,
  };
}
/** 생각해 둔 날: 기간 안이면 순위, 밖이면 점수만 + 앞뒤 2주 안의 더 좋은 날 */
export function checkDay(r: DayRes): { x: DayScore; inRange: boolean; rank: number; total: number; better: DayScore[] } | null {
  if (!r.check) return null;
  const inR = r.byKey.get(iso(r.check));
  const good = goodDays(r);
  let x: DayScore;
  if (inR) x = inR;
  else {
    const info = T.dayInfo(r.check.y, r.check.m, r.check.d);
    x = { info, ...T.scoreDay(r.cat, r.profiles, info, { dir: r.op.dir }) };
  }
  const rank = inR ? good.indexOf(inR) + 1 : 0;
  const better = good.filter((z) => z.total > x.total + 3 && Math.abs(z.info.J - x.info.J) <= 14).slice(0, 3);
  return { x, inRange: !!inR, rank, total: good.length, better };
}
/** 결과가 걸친 달 목록 */
export function monthsOf(r: { from: Ymd; to: Ymd }): [number, number][] {
  const out: [number, number][] = [];
  for (let y = r.from.y, m = r.from.m; y < r.to.y || (y === r.to.y && m <= r.to.m); m === 12 ? (y++, (m = 1)) : m++) out.push([y, m]);
  return out;
}
export interface CalCell {
  d: number;
  key: string;
  x?: DayScore;
}
/** 달력 칸: 앞 여백 수와 날짜별 칸(기간 밖이면 x 없음) */
export function calCells(r: DayRes, y: number, m: number): { lead: number; cells: CalCell[] } {
  const last = new Date(y, m, 0).getDate();
  const lead = (T.jdn(y, m, 1) + 1) % 7;
  const cells: CalCell[] = [];
  for (let d = 1; d <= last; d++) {
    const key = iso({ y, m, d });
    cells.push({ d, key, x: r.byKey.get(key) });
  }
  return { lead, cells };
}

// ---------- 출산 ----------
export const whenB = (c: BirthCell) => `${md(c)} ${T.BRANCHES_KO[c.b]}시`;
/** 점수 근거 한 줄(원본 partWhy 그대로) */
export function partWhy(c: BirthCell, k: string, ps: Person[]): string {
  const has = (x: string) => c.codes.filter((z) => z.c === x);
  const tx = (z: BirthCell['codes'][number]) => B.codeText(z, ps, c);
  if (k === 'balance') return [...has('MISS'), ...has('SKEW')].map(tx).join(' · ') || '다섯 기운이 빠짐없이 갖춰짐';
  if (k === 'strength') return `아기 일간을 돕는 기운의 비중 ${Math.round((c.parts.find((x) => x.k === 'strength')?.r ?? 0) * 100)}% (50%에 가까울수록 고름)`;
  if (k === 'family') return [...has('CHUNG_P'), ...has('HAP_P'), ...has('FILL_P'), ...has('DDI_P')].map(tx).join(' · ') || '부모님과 부딪힘 없음';
  if (k === 'stable') return [...has('IS_CHUNG'), ...has('WI_CHUNG'), ...has('YW_CHUNG')].map(tx).join(' · ') || '사주 안에 충 없음';
  if (k === 'yong') return has('NO_YONG').map(tx).join('') || `필요한 ${c.sj.need.slice(0, 2).map((e) => `${e}(${T.EL_KO[e]})`).join('·')} 기운이 사주 안에 있음`;
  return [...has('HD'), ...has('PA')].map(tx).join(' · ') || '흑도일 (출산 길일찾기에서는 비중이 작아요)';
}
export interface BirthSummary {
  n: number;
  top: number;
  rec: number;
  care: number;
  best: BirthCell | null;
  rich: El[];
  careWhy: string;
}
export function birthSummary(r: BirthRes): BirthSummary {
  const a = r.data;
  const ps = r.profiles;
  const cnt = (g: BirthCell['grade']) => a.all.filter((c) => c.grade === g).length;
  const freq: Partial<Record<El, number>> = {};
  a.ranking.forEach((c) => c.top.forEach((e) => (freq[e] = (freq[e] || 0) + 1)));
  const rich = (Object.entries(freq) as [El, number][]).sort((x, y) => y[1] - x[1]).slice(0, 2).map((x) => x[0]);
  const why: Record<string, number> = {};
  a.all
    .filter((c) => c.hard)
    .forEach((c) => {
      const k = c.codes.find((z) => ['CHUNG_P', 'IS_CHUNG', 'SKEW'].includes(z.c));
      if (k) {
        const w = k.c === 'CHUNG_P' ? `${B.wa(ps[k.i ?? 0].name)} 아기의 일지가 부딪히는 충` : k.c === 'IS_CHUNG' ? '아기 사주 안의 일지·시지 충' : '한 기운으로의 쏠림';
        why[w] = (why[w] || 0) + 1;
      }
    });
  const top = Object.entries(why).sort((x, y) => y[1] - x[1])[0];
  return { n: a.all.length, top: cnt('top'), rec: cnt('rec'), care: cnt('care'), best: a.ranking[0] ?? null, rich, careWhy: top ? top[0] : '충' };
}
/** 생각해 둔 날(출산): 그날 시각별 점수와 가장 좋은 시각. 기간 밖이면 그날 하루만 다시 계산 */
export function birthCheck(r: BirthRes): { cells: BirthCell[]; best: BirthCell; inRange: boolean } | null {
  if (!r.check) return null;
  const row = r.data.grid.find((g) => g.info.key === iso(r.check!));
  const cells = row ? row.cells : B.analyze(r.profiles, r.check, r.check, r.op.pref, r.op.region).all;
  if (!cells.length) return null;
  const best = cells.slice().sort((x, y) => y.total - x.total)[0];
  return { cells, best, inRange: !!row };
}

// ---------- 저장(♥) ----------
export interface SavedItem {
  id: string;
  cat: Purpose;
  date: string;
  b: number | null;
  when: string;
  total: number;
  grade: string;
  g: number;
  line: string;
  who: string;
  at: number;
}
export const birthId = (c: BirthCell) => `birth|${c.date}|${c.b}`;
export const dayId = (cat: DayPurpose, key: string) => `${cat}|${key}|`;

export function snapshotBirth(c: BirthCell, ps: Person[], now = Date.now()): SavedItem {
  return { id: birthId(c), cat: 'birth', date: c.date, b: c.b, when: `${whenB(c)} ${c.clock.text}`, total: Math.round(c.total), grade: B.GRADE_KO[c.grade], g: BIRTH_G[c.grade], line: B.describe(c, ps).line, who: ps.map((p) => p.name).join('·'), at: now };
}
export function snapshotDay(cat: DayPurpose, x: DayScore, ps: Person[], now = Date.now()): SavedItem {
  return { id: dayId(cat, x.info.key), cat, date: x.info.key, b: null, when: md(x.info), total: Math.round(x.total), grade: x.grade, g: DAY_G[x.grade], line: dayHeadline(x, cat), who: ps.map((p) => p.name).join('·'), at: now };
}
export function parseSaved(raw: string | null): SavedItem[] {
  try {
    const v = JSON.parse(raw || '[]');
    return Array.isArray(v) ? v.filter((s) => s && typeof s.id === 'string' && CAT[s.cat as Purpose] && /^\d{4}-\d{2}-\d{2}$/.test(s.date)) : [];
  } catch {
    return [];
  }
}
/** D-day 글자: 'D-day' · 'D-3' · 'D+2' */
export function ddayOf(date: string, t: Ymd): { n: number; text: string } {
  const [y, m, d] = date.split('-').map(Number);
  const n = T.jdn(y, m, d) - T.jdn(t.y, t.m, t.d);
  return { n, text: n === 0 ? 'D-day' : n > 0 ? `D-${n}` : `D+${-n}` };
}
export function savedShareText(s: SavedItem): string {
  return `[가치육아 길일찾기] ${CAT[s.cat].ko} 날짜 후보\n${s.when} · ${s.total}점(${s.grade})\n${s.line}`;
}

// ---------- 가족 공유 링크(생년월일 없이 일지·띠·필요한 기운만) ----------
export const PUBLIC_LUCKY_URL = 'https://gachi-baby.web.app/lucky-day';
const b64e = (s: string) => {
  const bytes = new TextEncoder().encode(s);
  let bin = '';
  bytes.forEach((b) => (bin += String.fromCharCode(b)));
  return btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
};
const b64d = (s: string) => new TextDecoder().decode(Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/')), (c) => c.charCodeAt(0)));

export function shareCode(r: Res): string {
  const P = r.profiles.map((p) => [p.name, p.gender, p.lunarYear, p.sj.dB, p.sj.yB, p.sj.need.join(''), p.sj.avoid.join(''), p.sj.dayMaster.el]);
  return b64e(JSON.stringify({ v: 2, c: r.cat, f: iso(r.from), t: iso(r.to), o: r.op, P }));
}
export function shareUrl(r: Res, base = PUBLIC_LUCKY_URL): string {
  return `${base}?r=${shareCode(r)}`;
}
export function shareMessage(r: Res): string {
  const C = CAT[r.cat];
  let tt = '';
  if (r.cat === 'birth') {
    const top = r.data.ranking[0];
    if (top) tt = `추천 1위: ${whenB(top)}(${top.clock.text}) · ${Math.round(top.total)}점`;
  } else {
    const top = goodDays(r)[0];
    if (top) tt = `추천 1위: ${md(top.info)} · ${Math.round(top.total)}점`;
  }
  return `[가치육아 길일찾기] ${C.ko} 길일 결과를 공유해요\n${tt}\n날짜별 점수와 피해야 할 ${C.unit}까지 링크에서 볼 수 있어요. (생년월일은 담기지 않은 링크예요)`;
}
/** 공유 링크를 읽어 같은 결과를 다시 계산(원본 openShared 검증 그대로). 잘못된 링크면 null */
export function openShared(code: string): Res | null {
  try {
    const o = JSON.parse(b64d(code));
    const EL = /^[木火土金水]{0,5}$/;
    const D = /^\d{4}-\d{2}-\d{2}$/;
    if (o.v !== 2 || !CAT[o.c as Purpose] || !D.test(o.f) || !D.test(o.t) || !Array.isArray(o.P) || !o.P.length || o.P.length > 4) return null;
    const profiles: Person[] = [];
    for (const a of o.P) {
      if (!Array.isArray(a) || a.length !== 8 || !/^[MF]$/.test(a[1]) || !(a[2] >= 1900 && a[2] <= 2050) || !(a[3] >= 0 && a[3] < 12) || !(a[4] >= 0 && a[4] < 12) || !a[5] || !EL.test(a[5]) || !EL.test(a[6]) || !/^[木火土金水]$/.test(a[7])) return null;
      profiles.push({ name: String(a[0]).replace(/[<>]/g, '').slice(0, 12) || '가족', gender: a[1], lunarYear: +a[2], sj: { dB: +a[3], yB: +a[4], need: [...a[5]] as El[], avoid: [...a[6]] as El[], dayMaster: { el: a[7] } } });
    }
    const f = parseIso(o.f)!;
    const t = parseIso(o.t)!;
    const n = nDays(f, t);
    if (n < 1 || n > (o.c === 'birth' ? 31 : 366)) return null;
    const q = (o.o || {}) as Record<string, string>;
    if (o.c === 'birth') {
      const pref: Pref = q.pref === 'am' || q.pref === 'pm' ? q.pref : 'all';
      return computeBirth(profiles, f, t, { pref, region: B.region(q.region).id }, true);
    }
    const wk: Wk = q.wk === 'off' || q.wk === 'week' ? q.wk : 'all';
    return computeDays(o.c as DayPurpose, profiles, f, t, { wk, dir: T.DIR8.includes(q.dir) ? q.dir : '' }, true);
  } catch {
    return null;
  }
}
