import { useEffect, useState } from 'react';
import { X } from 'lucide-react';
import { loadNotices, pickNotice, type AppNotice } from '../lib/notices';

/** 앱 위 얇은 공지 한 줄 — 닫으면 이 탭(세션) 동안만 숨긴다 */
const HIDE_KEY = 'gachi-baby:notice-hide';
function readHidden(): number[] {
  try {
    const v = JSON.parse(sessionStorage.getItem(HIDE_KEY) || '[]');
    return Array.isArray(v) ? v.filter((x) => typeof x === 'number') : [];
  } catch {
    return [];
  }
}

export function AppNoticeBanner({ pathname }: { pathname: string }) {
  const [list, setList] = useState<AppNotice[]>([]);
  const [hidden, setHidden] = useState<number[]>(readHidden);
  useEffect(() => {
    let alive = true;
    loadNotices().then((l) => alive && setList(l));
    return () => {
      alive = false;
    };
  }, []);
  const n = pickNotice(list, pathname, Date.now(), hidden);
  if (!n) return null;
  const close = () => {
    const next = [...hidden, n.id];
    setHidden(next);
    try {
      sessionStorage.setItem(HIDE_KEY, JSON.stringify(next));
    } catch {
      /* 이번 화면에선 닫힌다 */
    }
  };
  return (
    <div className="app-notice" role="status">
      <p>
        <b>{n.title}</b>
        {n.body && <span> · {n.body}</span>}
      </p>
      <button type="button" className="icon-btn" onClick={close} aria-label="공지 닫기">
        <X size={16} />
      </button>
    </div>
  );
}
