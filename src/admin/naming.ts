import type { StatRow } from './stats';

/**
 * 가치작명소 전용 관리 — 없는 한자 제보 판정 · 한자 추가(앱 공지) · 뜻 더하기.
 * 가치작명소 관리자(admin.html)의 규칙을 그대로 옮겼다. 계산 부분은 화면 없이 테스트한다.
 */

/** [한자, 음, 훈, 원획, 자원오행, 부수, 풀이, 인명용(1/0)] */
export type HanjaRow = [string, string, string, number, string, number, string, number?];
export interface HanjaUpdate {
  date: string;
  chars: [string, string, string][];
}
/** 관리자 화면에서 추가한 한자(서버 hanja_extra 표) */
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

export type ReportState = 'wait' | 'done' | 'reject' | 'added' | 'had';
export interface ReportGroup {
  key: string;
  eum: string;
  hanja: string;
  hun: string[];
  where: string[];
  n: number;
  last: string;
  force: boolean;
  state: ReportState;
  /** 추가됨·원래 있음일 때 해당 한자 */
  chars: string;
  addedDate: string;
}

/**
 * 없는 한자 제보를 '소리|한자'로 묶어 상태를 정한다.
 *  - 한자가 모두 앱에 있으면 추가됨(추가 기록이 있을 때) / 원래 있음(목록에서 뺀다)
 *  - 소리+뜻만 적은 제보는 같은 소리·같은 뜻 한자가 있으면 추가된 것으로 본다('다른 글자예요'로 보낸 제보 제외)
 *  - 관리자가 고른 처리 완료(key) · 처리 불가('x:'+key)
 */
export function reportGroups(rows: StatRow[], db: HanjaDb, done: Set<string>): ReportGroup[] {
  const map = new Map<string, Omit<ReportGroup, 'state' | 'chars' | 'addedDate' | 'hun' | 'where'> & { hun: Set<string>; where: Set<string> }>();
  for (const r of rows) {
    if (r.event !== 'hanja_report') continue;
    const m = r.meta ?? {};
    const eum = String(m.eum ?? '');
    const hanja = String(m.hanja ?? '');
    const key = (eum || '?') + '|' + hanja;
    const g = map.get(key) ?? { key, eum, hanja, hun: new Set<string>(), where: new Set<string>(), n: 0, last: r.created_at, force: false };
    g.n++;
    if (m.force) g.force = true;
    if (m.hun) g.hun.add(String(m.hun));
    if (m.where) g.where.add(String(m.where));
    if (r.created_at > g.last) g.last = r.created_at;
    map.set(key, g);
  }
  const ORDER: Record<ReportState, number> = { wait: 0, done: 1, reject: 1.5, added: 2, had: 3 };
  const out: ReportGroup[] = [];
  for (const g of map.values()) {
    const k = g.eum + '|' + g.hanja;
    const okOf = (cs: string): Pick<ReportGroup, 'state' | 'chars' | 'addedDate'> => {
      const add = [...cs].filter((c) => db.addedAt[c]);
      return add.length ? { state: 'added', chars: cs, addedDate: db.addedAt[add[0]] } : { state: 'had', chars: cs, addedDate: '' };
    };
    let st: Pick<ReportGroup, 'state' | 'chars' | 'addedDate'> | null = null;
    if (g.hanja && [...g.hanja].every((c) => db.set.has(c))) st = okOf(g.hanja);
    else if (!g.hanja && g.eum && g.hun.size && !g.force) {
      const found = [...g.hun].map((w) => db.findByHun(g.eum, w));
      if (found.every(Boolean)) st = okOf([...new Set(found)].join(''));
    }
    if (!st) st = done.has(k) ? { state: 'done', chars: '', addedDate: '' } : done.has('x:' + k) ? { state: 'reject', chars: '', addedDate: '' } : { state: 'wait', chars: '', addedDate: '' };
    out.push({ ...g, hun: [...g.hun], where: [...g.where], ...st });
  }
  return out
    .filter((g) => g.state !== 'had')
    .sort((a, b) => ORDER[a.state] - ORDER[b.state] || b.n - a.n || (b.last > a.last ? 1 : -1));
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
/* 데이터 불러오기 — 가치작명소 최신 한자 목록을 먼저, 안 되면 함께 들어 있는 사본  */
/* ------------------------------------------------------------------ */

export interface NamingData {
  db: HanjaDb;
  dict: HanjaDict;
  /** 'live' = gachi-naming.web.app 최신본 · 'bundled' = 관리자에 함께 넣은 사본 */
  source: 'live' | 'bundled';
}

const evalVars = <T,>(src: string, names: string[]): T =>
  new Function(`${src}\n;return { ${names.join(', ')} };`)() as T;

/** 다른 도메인의 스크립트는 fetch 대신 <script>로 읽고, 전역 const 는 Function 으로 꺼낸다 */
function loadLiveData(timeoutMs = 4000): Promise<{ HANJA: HanjaRow[]; HANJA_UPDATES: HanjaUpdate[] } | null> {
  return new Promise((resolve) => {
    const read = () => {
      try {
        return new Function('return typeof HANJA !== "undefined" && typeof HANJA_UPDATES !== "undefined" ? { HANJA, HANJA_UPDATES } : null')() as {
          HANJA: HanjaRow[];
          HANJA_UPDATES: HanjaUpdate[];
        } | null;
      } catch {
        return null;
      }
    };
    const had = read();
    if (had) return resolve(had);
    const s = document.createElement('script');
    const t = window.setTimeout(() => resolve(null), timeoutMs);
    s.src = 'https://gachi-naming.web.app/hanja-data.js?v=' + new Date().toISOString().slice(0, 10);
    s.onload = () => {
      clearTimeout(t);
      resolve(read());
    };
    s.onerror = () => {
      clearTimeout(t);
      resolve(null);
    };
    document.head.appendChild(s);
  });
}

let cache: Promise<NamingData> | null = null;
export function loadNamingData(): Promise<NamingData> {
  cache ??= (async () => {
    const [live, dictRaw] = await Promise.all([loadLiveData(), import('./vendor/hanja-dict.js?raw')]);
    const dv = evalVars<{ HZ_DICT: string; HZ_ELEM_OVR: Record<string, string>; HZ_ELEM_BY_RAD: Record<string, string> }>(dictRaw.default, [
      'HZ_DICT',
      'HZ_ELEM_OVR',
      'HZ_ELEM_BY_RAD',
    ]);
    const dict = makeDict(dv.HZ_DICT, dv.HZ_ELEM_OVR, dv.HZ_ELEM_BY_RAD);
    if (live && Array.isArray(live.HANJA) && live.HANJA.length > 100) return { db: new HanjaDb(live.HANJA, live.HANJA_UPDATES), dict, source: 'live' as const };
    const dataRaw = await import('./vendor/hanja-data.js?raw');
    const d = evalVars<{ HANJA: HanjaRow[]; HANJA_UPDATES: HanjaUpdate[] }>(dataRaw.default, ['HANJA', 'HANJA_UPDATES']);
    return { db: new HanjaDb(d.HANJA, d.HANJA_UPDATES), dict, source: 'bundled' as const };
  })();
  return cache;
}
