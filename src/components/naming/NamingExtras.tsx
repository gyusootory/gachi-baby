import { useCallback, useEffect, useMemo, useState } from 'react';
import { X } from 'lucide-react';
import { Naming as N, extraList } from '../../lib/naming';
import { HANJA_UPDATES } from '../../lib/naming/data/updates';
import { KEYS } from '../../lib/storageKeys';
import { deviceKind, postNamingFeedback, postNamingReport } from '../../lib/naming/supabase';
import { findExisting, validateReport, type HanjaLike } from '../../lib/naming/reportInput';
import { useSheetLock } from '../../lib/useSheetLock';

/**
 * 가치작명소 원본의 '없는 한자 제보 · 의견 남기기 · 새 한자 공지'.
 * 제보는 naming_reports, 의견은 naming_feedback 테이블에 익명 INSERT 하고, 아이 정보는 담지 않는다.
 */

// ---------- 어디서든 제보 창 열기 ----------
export interface ReportSeed {
  eum?: string;
  where: string;
}
const OPEN_EVT = 'nm-open-report';
export function openReport(seed: ReportSeed) {
  window.dispatchEvent(new CustomEvent<ReportSeed>(OPEN_EVT, { detail: seed }));
}
export function useReportOpener(open: (s: ReportSeed) => void) {
  useEffect(() => {
    const on = (e: Event) => open((e as CustomEvent<ReportSeed>).detail);
    window.addEventListener(OPEN_EVT, on);
    return () => window.removeEventListener(OPEN_EVT, on);
  }, [open]);
}

/** 인라인 '제보하기' 링크 버튼 */
export function ReportLink({ eum, where, label = '없는 한자 제보하기' }: { eum?: string; where: string; label?: string }) {
  return (
    <button type="button" className="nm-linkbtn" onClick={() => openReport({ eum, where })}>
      {label}
    </button>
  );
}

function Sheet({ title, sub, onClose, children }: { title: string; sub?: string; onClose: () => void; children: React.ReactNode }) {
  useSheetLock(onClose);
  return (
    <div className="overlay" onClick={(e) => e.target === e.currentTarget && onClose()} role="dialog" aria-modal="true" aria-label={title}>
      <div className="sheet">
        <div className="sheet-handle" />
        <div className="sheet-head">
          <div>
            {sub && <p className="eyebrow">{sub}</p>}
            <h2>{title}</h2>
          </div>
          <button type="button" className="icon-btn" onClick={onClose} aria-label="닫기">
            <X size={20} />
          </button>
        </div>
        {children}
      </div>
    </div>
  );
}

// ---------- 없는 한자 제보 ----------
export function ReportModal({ seed, onClose, toast }: { seed: ReportSeed; onClose: () => void; toast: (m: string) => void }) {
  const [eum, setEum] = useState((seed.eum || '').slice(0, 1));
  const [hanja, setHanja] = useState('');
  const [hun, setHun] = useState('');
  const [err, setErr] = useState('');
  const [exists, setExists] = useState<{ found: HanjaLike[]; canForce: boolean } | null>(null);
  const [busy, setBusy] = useState(false);
  const reset = () => (setExists(null), setErr(''));

  const send = async (force: boolean) => {
    setErr('');
    const chk = validateReport(eum, hanja, hun);
    if (!chk.ok) {
      setErr(chk.error);
      toast(chk.error);
      return;
    }
    const v = chk.value;
    if (!force) {
      const ex = findExisting(v, (c) => N.byChar(c), (e) => N.candidates(e));
      if (ex.found.length) return setExists(ex);
    }
    setBusy(true);
    const ok = await postNamingReport({ eum: v.eum, hanja: v.hanja, hun: v.hun, src: seed.where || '', forced: force });
    setBusy(false);
    if (!ok) {
      const m = '제보를 보내지 못했어요. 인터넷 연결을 확인하고 다시 시도해 주세요';
      setErr(m);
      toast(m);
      return;
    }
    toast('제보해 주셔서 고마워요! 확인 후 추가할게요');
    onClose();
  };

  return (
    <Sheet title="없는 한자 제보하기" sub="찾는 한자가 없나요?" onClose={onClose}>
      <p className="mod-note">이름 전체나 개인정보는 보내지 않고, 위 글자 정보만 익명으로 전달돼요.</p>
      <div className="nm-form mt-3">
        <label className="field">
          <span>소리 (음)</span>
          <input className="input" value={eum} maxLength={1} placeholder="예: 윤" onChange={(e) => (setEum(e.target.value), reset())} />
        </label>
        <label className="field">
          <span>한자 · 아는 경우</span>
          <input className="input" value={hanja} maxLength={2} placeholder="예: 玧" onChange={(e) => (setHanja(e.target.value), reset())} />
        </label>
        <label className="field">
          <span>뜻 · 선택</span>
          <input className="input" value={hun} maxLength={12} placeholder="예: 귀막이 구슬" onChange={(e) => (setHun(e.target.value), reset())} />
        </label>
      </div>
      {err && (
        <p className="nm-err" role="alert">
          {err}
        </p>
      )}
      {exists ? (
        <div className="notice mt-3">
          <p className="notice-title">이미 앱에 있는 한자예요 🙂</p>
          <ul className="tiny">
            {exists.found.map((h) => (
              <li key={h.ch}>
                <b>{h.ch}</b> {h.hun} {h.eum} · {h.strokes}획
              </li>
            ))}
          </ul>
          <p className="tiny">‘{exists.found[0].eum}’ 소리의 한자 목록에서 고를 수 있어요.</p>
          {exists.canForce && (
            <button type="button" className="btn btn-secondary btn-sm mt-3" disabled={busy} onClick={() => send(true)}>
              찾는 글자가 아니에요 · 그래도 제보하기
            </button>
          )}
        </div>
      ) : (
        <button type="button" className="btn btn-primary mt-4" disabled={busy} onClick={() => send(false)}>
          {busy ? '보내는 중…' : '제보 보내기'}
        </button>
      )}
    </Sheet>
  );
}

// ---------- 의견 남기기 ----------
export function FeedbackModal({ tab, onClose, toast }: { tab: string; onClose: () => void; toast: (m: string) => void }) {
  const [msg, setMsg] = useState('');
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);
  const send = async () => {
    const m = msg.trim();
    if (m.length < 2) return setErr('의견을 적어 주세요');
    setErr('');
    setBusy(true);
    const coarse = typeof matchMedia === 'function' && matchMedia('(pointer: coarse)').matches;
    const ok = await postNamingFeedback({ msg: m.slice(0, 500), tab, device: deviceKind(coarse, navigator.userAgent) });
    setBusy(false);
    if (!ok) return setErr('지금은 보낼 수 없어요. 인터넷 연결을 확인하고 다시 시도해 주세요');
    toast('소중한 의견 고마워요! 꼭 읽어 볼게요');
    onClose();
  };
  return (
    <Sheet title="의견 남기기" sub="불편한 점·바라는 점" onClose={onClose}>
      <label className="field">
        <textarea aria-label="의견" className="input nm-textarea" value={msg} maxLength={500} rows={5} placeholder="자유롭게 적어 주세요. 개인정보는 적지 말아 주세요." onChange={(e) => setMsg(e.target.value)} />
      </label>
      <p className="tiny num" style={{ textAlign: 'right' }}>
        {msg.length} / 500
      </p>
      {err && (
        <p className="nm-err" role="alert">
          {err}
        </p>
      )}
      <button type="button" className="btn btn-primary mt-3" disabled={busy} onClick={send}>
        {busy ? '보내는 중…' : '보내기'}
      </button>
    </Sheet>
  );
}

// ---------- 새 한자 공지 ----------
type Upd = { date: string; chars: [string, string, string][] };
const kstDate = (iso: string) => {
  const t = Date.parse(iso);
  return Number.isNaN(t) ? '' : new Date(t + 9 * 3600e3).toISOString().slice(0, 10);
};
/** 원본 HANJA_UPDATES + 관리자 추가 한자(공지 끔 제외)를 날짜별로 묶는다 */
export function noticeUpdates(base: Upd[], extra: { ch: string; eum: string; hun: string; notice?: boolean; created_at?: string }[]): Upd[] {
  const map = new Map<string, [string, string, string][]>();
  base.forEach((u) => map.set(u.date, u.chars.slice()));
  extra.forEach((r) => {
    if (r.notice === false || !r.created_at) return;
    const d = kstDate(r.created_at);
    if (!d) return;
    const arr = map.get(d) ?? [];
    if (!arr.some((c) => c[0] === r.ch)) arr.push([r.ch, r.eum, r.hun]);
    map.set(d, arr);
  });
  return [...map.entries()].map(([date, chars]) => ({ date, chars })).sort((a, b) => (a.date < b.date ? 1 : -1));
}
export const noticeSig = (u: Upd) => `${u.date}:${u.chars.map((c) => c[0]).sort().join('')}`;

export function NamingNotice({ rev }: { rev: number }) {
  const list = useMemo(() => noticeUpdates(HANJA_UPDATES, extraList()), [rev]);
  const latest = list[0];
  const [off, setOff] = useState(() => {
    try {
      return localStorage.getItem(KEYS.namingNoticeOff) || '';
    } catch {
      return '';
    }
  });
  const [open, setOpen] = useState(false);
  const close = useCallback(() => {
    if (!latest) return;
    const s = noticeSig(latest);
    setOff(s);
    try {
      localStorage.setItem(KEYS.namingNoticeOff, s);
    } catch {
      /* 못 저장해도 이번엔 닫힌다 */
    }
  }, [latest]);
  if (!latest || off === noticeSig(latest)) return null;
  // 최근 1주일 안에 더해진 글자는 '더 보기'로 함께 보여 준다
  const weekAgo = new Date(Date.parse(latest.date) - 6 * 864e5).toISOString().slice(0, 10);
  const recent = list.filter((u) => u.date >= weekAgo);
  const fmt = (c: [string, string, string]) => `${c[0]}(${c[2]} ${c[1]})`;
  return (
    <div className="nm-notice" role="status">
      <p>
        <b>새 한자 추가</b> <span className="num">{latest.date.slice(5).replace('-', '.')}</span> · {latest.chars.map(fmt).join(', ')}
      </p>
      {open && recent.length > 1 && (
        <ul>
          {recent.slice(1).map((u) => (
            <li key={u.date}>
              <span className="num">{u.date.slice(5).replace('-', '.')}</span> · {u.chars.map(fmt).join(', ')}
            </li>
          ))}
        </ul>
      )}
      <div className="nm-notice-act">
        {recent.length > 1 && (
          <button type="button" className="nm-linkbtn" onClick={() => setOpen((v) => !v)} aria-expanded={open}>
            {open ? '접기' : '이번 주 더 보기'}
          </button>
        )}
        <button type="button" className="icon-btn" onClick={close} aria-label="공지 닫기">
          <X size={16} />
        </button>
      </div>
    </div>
  );
}
