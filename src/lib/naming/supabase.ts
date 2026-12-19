/**
 * 작명 데이터 클라이언트 — 메인 Supabase 프로젝트 하나(analytics.ts의 SUPABASE_URL·SUPABASE_KEY)만 쓴다.
 * ① 관리자가 추가한 한자(hanja_extra) 공개 읽기 ② 없는 한자 제보(naming_reports) ③ 사용자 의견(naming_feedback) 익명 INSERT.
 * 이름·생년월일·점수는 절대 담지 않는다. 실패해도 throw하지 않고 null/false만 돌려준다.
 */
import { SUPABASE_KEY, SUPABASE_URL } from '../analytics';

export interface HanjaExtraRow {
  ch: string;
  eum: string;
  hun: string;
  strokes: number;
  elem: string;
  radical: number | null;
  meaning: string | null;
  notice: boolean;
  created_at: string;
}

type Loc = { protocol: string; hostname: string };
interface Opts {
  fetchImpl?: typeof fetch;
  loc?: Loc;
}

/** 실서비스(https)인지 — 로컬·미리보기·저작 도구 호스트에서는 서버로 보내지 않는다(통계 끄기와는 별개) */
export function realService(loc: Loc | undefined = typeof location !== 'undefined' ? location : undefined): boolean {
  if (!loc) return false;
  return loc.protocol === 'https:' && !/claude|anthropic|localhost/.test(loc.hostname);
}

const rest = (table: string) => `${SUPABASE_URL}/rest/v1/${table}`;
const pickFetch = (o?: Opts): typeof fetch | null => o?.fetchImpl ?? (typeof fetch === 'function' ? fetch : null);
const locOf = (o?: Opts) => (o && 'loc' in o ? o.loc : undefined);

/** ① 관리자 추가 한자 — 공개 읽기. 실패·비배열·비https → null */
export async function fetchHanjaExtra(opts?: Opts): Promise<HanjaExtraRow[] | null> {
  if (!realService(locOf(opts) ?? (typeof location !== 'undefined' ? location : undefined))) return null;
  const f = pickFetch(opts);
  if (!f) return null;
  try {
    const r = await f(`${rest('hanja_extra')}?select=ch,eum,hun,strokes,elem,radical,meaning,notice,created_at&order=created_at.asc`, {
      headers: { apikey: SUPABASE_KEY },
    });
    if (!r.ok) return null;
    const rows = (await r.json()) as unknown;
    return Array.isArray(rows) ? (rows as HanjaExtraRow[]) : null;
  } catch {
    return null;
  }
}

async function insert(table: string, body: Record<string, unknown>, opts?: Opts): Promise<boolean> {
  if (!realService(locOf(opts) ?? (typeof location !== 'undefined' ? location : undefined))) return false;
  const f = pickFetch(opts);
  if (!f) return false;
  try {
    const r = await f(rest(table), {
      method: 'POST',
      body: JSON.stringify(body),
      headers: { apikey: SUPABASE_KEY, 'Content-Type': 'application/json', Prefer: 'return=minimal' },
    });
    return r.ok;
  } catch {
    return false;
  }
}

/** ② 없는 한자 제보 — 익명 INSERT. payload 키는 정확히 { eum, hanja, hun, src, forced } */
export function postNamingReport(
  data: { eum: string; hanja: string; hun: string; src: string; forced?: boolean },
  opts?: Opts
): Promise<boolean> {
  return insert(
    'naming_reports',
    {
      eum: String(data.eum || '').slice(0, 2),
      hanja: String(data.hanja || '').slice(0, 2),
      hun: String(data.hun || '').slice(0, 12),
      src: String(data.src || '').slice(0, 20),
      forced: !!data.forced,
    },
    opts
  );
}

/** ③ 사용자 의견 — 익명 INSERT. payload 키는 정확히 { msg, tab, device }, msg는 500자로 자른다 */
export function postNamingFeedback(data: { msg: string; tab: string; device: 'mobile' | 'pc' }, opts?: Opts): Promise<boolean> {
  return insert(
    'naming_feedback',
    {
      msg: String(data.msg || '').slice(0, 500),
      tab: String(data.tab || '').slice(0, 20),
      device: data.device === 'mobile' ? 'mobile' : 'pc',
    },
    opts
  );
}

/** 의견을 보낸 기기 — 터치 위주(휴대폰·태블릿)면 mobile, 아니면 pc */
export function deviceKind(coarse: boolean, ua: string): 'mobile' | 'pc' {
  return coarse || /Mobi|Android|iPhone|iPad/i.test(ua) ? 'mobile' : 'pc';
}
