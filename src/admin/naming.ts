/**
 * 작명 관리 — 앱 한자 목록(HanjaDb) · 한자 추가(앱 공지) · 뜻 더하기 · 관리자 전용 한자 사전.
 * 제보 묶기(reportGroups)는 inbox.ts에 한 벌만 둔다. 계산 부분은 화면 없이 테스트한다.
 */

/** [한자, 음, 훈, 원획, 자원오행, 부수, 풀이, 인명용(1/0)] */
export type HanjaRow = [string, string, string, number, string, number, string, number?];
export interface HanjaUpdate {
  date: string;
  chars: [string, string, string][];
}
/** 관리자 화면에서 추가한 한자(메인 프로젝트 hanja_extra 표) */
export interface ExtraRow {
  id: number;
  created_at: string;
  ch: string;
  eum: string;
  hun: string;
  strokes: number;
  elem: string;
  radical: number | null;
  meaning: string | null;
  notice: boolean;
}

const kstDate = (t: string) => new Intl.DateTimeFormat('sv-SE', { timeZone: 'Asia/Seoul' }).format(new Date(t));

/** 앱 한자 목록 + 추가 기록 — 제보가 이미 처리됐는지 판정하는 데 쓴다 */
export class HanjaDb {
  rows: HanjaRow[];
  set: Set<string>;
  eumCount: Record<string, number> = {};
  addedAt: Record<string, string> = {};
  /** 앱에 원래 있던 한자(글자+음) — '뜻 더하기' 구분용 */
  baseKeys: Set<string>;
  constructor(hanja: HanjaRow[], updates: HanjaUpdate[] = []) {
    this.rows = hanja.map((h) => [...h] as HanjaRow);
    this.set = new Set(this.rows.map((h) => h[0]));
    this.baseKeys = new Set(this.rows.map((h) => h[0] + h[1]));
    this.rows.forEach((h) => (this.eumCount[h[1]] = (this.eumCount[h[1]] ?? 0) + 1));
    updates.forEach((u) => u.chars.forEach((c) => (this.addedAt[c[0]] = u.date)));
  }
  /** 서버에 추가한 한자를 합친다(새 글자는 목록에, 같은 글자·음이면 뜻을 ·로 붙임) */
  absorb(extra: ExtraRow[]) {
    for (const r of extra) {
      const h = this.rows.find((x) => x[0] === r.ch && x[1] === r.eum);
      if (!h) {
        this.rows.push([r.ch, r.eum, r.hun, r.strokes, r.elem, r.radical ?? 0, r.meaning || r.hun]);
        this.eumCount[r.eum] = (this.eumCount[r.eum] ?? 0) + 1;
      } else if (r.hun && !h[2].split('·').includes(r.hun)) h[2] = h[2] + '·' + r.hun;
      this.set.add(r.ch);
      this.addedAt[r.ch] = this.addedAt[r.ch] || kstDate(r.created_at);
    }
  }
  find(ch: string, eum?: string) {
    return this.rows.find((x) => x[0] === ch && (!eum || x[1] === eum));
  }
  /** 소리 + 뜻으로 앱 한자 찾기 ("옥돌 현"·"옥돌현"·"옥돌" → 玹) */
  findByHun(eum: string, w: string): string | null {
    let n = String(w || '').replace(/\s+/g, '');
    if (n.length > 1 && n.endsWith(eum)) n = n.slice(0, -1);
    if (!n) return null;
    const h = this.rows.find(
      (x) =>
        x[1] === eum &&
        (x[2] === n || (n.length >= 2 && (x[2].includes(n) || n.includes(x[2]) || (x[2].length >= 2 && n.slice(0, 2) === x[2].slice(0, 2)))))
    );
    return h ? h[0] : null;
  }
}

/* ------------------------------------------------------------------ */
/* 한자 사전(관리자 전용) — 글자 → 부수·원획·소리·인명용·사전 훈            */
/* ------------------------------------------------------------------ */

export interface DictEntry {
  radical: number;
  strokes: number;
  sounds: string[];
  inmyeong: boolean;
  hun: Record<string, string>;
}
export interface HanjaDict {
  get(ch: string): DictEntry | undefined;
  /** 자원오행: 직접 지정 > 부수 오행 > 원획 끝자리 오행(1·2 木 3·4 火 5·6 土 7·8 金 9·0 水) */
  elem(ch: string, d: DictEntry): { elem: string; byStroke: boolean };
}
export function makeDict(raw: string, elemOvr: Record<string, string>, elemByRad: Record<string, string>): HanjaDict {
  const map = new Map<string, DictEntry>();
  for (const l of raw.split('\n')) {
    if (!l) continue;
    const cp = l.codePointAt(0);
    if (cp == null) continue;
    const c = String.fromCodePoint(cp);
    const rest = l.slice(c.length).split(',');
    const hun = Object.fromEntries(
      rest
        .slice(4)
        .join(',')
        .split('|')
        .filter((x) => x.includes(':'))
        .map((x) => x.split(':') as [string, string])
    );
    map.set(c, { radical: Number(rest[0]), strokes: Number(rest[1]), sounds: [...(rest[2] || '')], inmyeong: rest[3] === '1', hun });
  }
  return {
    get: (ch) => map.get(ch),
    elem: (ch, d) => {
      const by = elemOvr[ch] || elemByRad[String(d.radical)] || '';
      return by ? { elem: by, byStroke: false } : { elem: ['水', '木', '木', '火', '火', '土', '土', '金', '金', '水'][(d.strokes || 0) % 10], byStroke: true };
    },
  };
}

/** 한자 한 글자인지(확장 A·통합·호환 영역) */
export const isHanja = (c: string) => /[\u3400-\u9fff\uf900-\ufaff]/.test(c);
export const firstHanja = (s: string) => [...s].find(isHanja) ?? '';

/* ------------------------------------------------------------------ */
/* 데이터 불러오기 — 관리자 번들에 함께 넣은 한자 목록·사전(앱 번들에는 들어가지 않는다)   */
/* ------------------------------------------------------------------ */

export interface NamingData {
  db: HanjaDb;
  dict: HanjaDict;
}

const evalVars = <T,>(src: string, names: string[]): T => new Function(`${src}\n;return { ${names.join(', ')} };`)() as T;

let cache: Promise<NamingData> | null = null;
export function loadNamingData(): Promise<NamingData> {
  cache ??= (async () => {
    const [dictRaw, dataRaw] = await Promise.all([import('./vendor/hanja-dict.js?raw'), import('./vendor/hanja-data.js?raw')]);
    const dv = evalVars<{ HZ_DICT: string; HZ_ELEM_OVR: Record<string, string>; HZ_ELEM_BY_RAD: Record<string, string> }>(dictRaw.default, [
      'HZ_DICT',
      'HZ_ELEM_OVR',
      'HZ_ELEM_BY_RAD',
    ]);
    const dict = makeDict(dv.HZ_DICT, dv.HZ_ELEM_OVR, dv.HZ_ELEM_BY_RAD);
    const d = evalVars<{ HANJA: HanjaRow[]; HANJA_UPDATES: HanjaUpdate[] }>(dataRaw.default, ['HANJA', 'HANJA_UPDATES']);
    return { db: new HanjaDb(d.HANJA, d.HANJA_UPDATES), dict };
  })();
  return cache;
}
