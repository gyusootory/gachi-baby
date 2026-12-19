import { KEYS } from '../lib/storageKeys';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { MessageSquare, RotateCw, Share2 } from 'lucide-react';
import { useApp } from '../lib/store';
import { useToast } from '../lib/toast';
import { formatDate } from '../lib/format';
import { todayISO } from '../lib/date';
import { fetchExtra, loadCore, type Surname } from '../lib/naming';
import { shareWith, SHARE_URL } from '../lib/share';
import { FeedbackModal, NamingNotice, ReportModal, useReportOpener, type ReportSeed } from '../components/naming/NamingExtras';
import type { BirthInput, Gender } from '../lib/naming/logic';
import { RecTab } from '../components/naming/RecTab';
import { FindTab } from '../components/naming/FindTab';
import { MineTab } from '../components/naming/MineTab';
import { SavedTab } from '../components/naming/SavedTab';
import { NamingGuide } from '../components/naming/NamingGuide';
import { makeActions } from '../components/naming/actions';
import { useSaved } from '../components/naming/saved';
import { emptyBirth } from '../components/naming/parts';
import { track } from '../lib/analytics';
import { prefillGender } from '../lib/naming/recUi';
import '../styles/modules.css';
import '../styles/naming.css';

/**
 * 아기 작명 — 가치작명소(최신본) 기능을 그대로 옮긴 화면.
 * 이름 추천 · 한자 찾기 · 이름 비교 · 저장 4개 탭.
 * 아이 프로필(성별·생일)은 읽기만 하고, 입력값·저장한 이름은 이 기기에만 둔다.
 */
const INPUT_KEY = KEYS.naming;
type Tab = 'rec' | 'find' | 'mine' | 'saved';
const TABS: { key: Tab; ic: string; label: string }[] = [
  { key: 'rec', ic: '名', label: '이름 추천' },
  { key: 'find', ic: '字', label: '한자 찾기' },
  { key: 'mine', ic: '比', label: '이름 비교' },
  { key: 'saved', ic: '藏', label: '저장' },
];

function readSur(): string {
  try {
    const v = JSON.parse(localStorage.getItem(INPUT_KEY) || '{}') as { sur?: unknown };
    return typeof v.sur === 'string' ? v.sur : '';
  } catch {
    return '';
  }
}

type Load = 'loading' | 'ready' | 'error';

export default function Naming() {
  const { child } = useApp();
  const toast = useToast();
  const today = todayISO();

  const [load, setLoad] = useState<Load>('loading');
  const [surnames, setSurnames] = useState<Surname[]>([]);
  const fetchCore = useCallback(() => {
    setLoad('loading');
    loadCore()
      .then((s) => {
        setSurnames(s);
        setLoad('ready');
        // 관리자가 더한 한자를 받아 합친 뒤 다시 그린다(실패하면 캐시·기본 사전 그대로)
        fetchExtra().then((ok) => ok && setRev((n) => n + 1));
      })
      .catch(() => setLoad('error'));
  }, []);
  useEffect(fetchCore, [fetchCore]);
  const [rev, setRev] = useState(0);
  const [report, setReport] = useState<ReportSeed | null>(null);
  const [feedback, setFeedback] = useState(false);
  useReportOpener(setReport);
  const shareApp = async () => {
    const out = await shareWith({
      title: '가치육아 아기 작명',
      text: '사주·오행·수리까지 따져 아기 이름을 추천하고 비교해 주는 가치육아 작명 기능이에요.',
      url: `${SHARE_URL}/naming?utm_source=share`,
    });
    if (out === 'copied') toast('링크를 복사했어요 · 카톡에 붙여넣기 하세요');
    if (out === 'shared' || out === 'copied') track('module_use', { name: 'naming', mode: 'share_app' });
  };

  const [tab, setTab] = useState<Tab>('rec');
  const [sur, setSurRaw] = useState(readSur);
  const setSur = (v: string) => {
    setSurRaw(v);
    try {
      localStorage.setItem(INPUT_KEY, JSON.stringify({ sur: v }));
    } catch {
      /* 저장 못 해도 계산은 된다 */
    }
  };
  const api = useSaved(surnames);
  const act = useMemo(() => makeActions(api, toast), [api, toast]);
  const [recSeed, setRecSeed] = useState<{ n: number; gender: Gender | ''; birth: BirthInput | null; auto: boolean }>({
    n: 0,
    gender: '',
    birth: null,
    auto: false,
  });

  // 아이 성별 '아직 몰라요'·프로필 없음 → 무관(U)
  const childGender: Gender = prefillGender(child?.gender);
  const childBirth = emptyBirth(child?.birthDate ?? '');
  const born = Boolean(child && child.birthDate <= today);

  const go = (t: Tab) => {
    setTab(t);
    window.scrollTo({ top: 0 });
  };

  return (
    <>
      <header className="appbar">
        <div>
          <p className="eyebrow">가치작명소</p>
          <h1>아기 작명</h1>
        </div>
        <div className="appbar-actions nm-headbtns">
          <button type="button" className="icon-btn" aria-label="의견 남기기" onClick={() => setFeedback(true)}>
            <MessageSquare size={20} />
          </button>
          <button type="button" className="icon-btn" aria-label="아기 작명 공유하기" onClick={shareApp}>
            <Share2 size={20} />
          </button>
        </div>
      </header>
      <main className="page nm-page" style={{ paddingTop: 0 }}>
        {load === 'loading' && (
          <div role="status" aria-live="polite">
            <div className="mod-skel" style={{ height: 120 }} />
            <p className="mod-note" style={{ textAlign: 'center' }}>
              한자 사전을 불러오는 중이에요
            </p>
          </div>
        )}
        {load === 'error' && (
          <div className="mod-empty" role="alert">
            <p>한자 사전을 불러오지 못했어요.</p>
            <button type="button" className="btn btn-secondary btn-sm mt-3" onClick={fetchCore}>
              <RotateCw size={15} /> 다시 시도
            </button>
          </div>
        )}

        {load === 'ready' && (
          <>
            <NamingNotice rev={rev} />
            <nav className="nm-tabs" role="tablist" aria-label="작명 기능">
              {TABS.map((t) => (
                <button key={t.key} type="button" role="tab" aria-selected={tab === t.key} onClick={() => go(t.key)}>
                  <span className="ti" aria-hidden="true">
                    {t.ic}
                  </span>
                  <span>
                    {t.label}
                    {t.key === 'saved' && api.saved.length > 0 && <em className="cnt num">{api.saved.length}</em>}
                  </span>
                </button>
              ))}
            </nav>
            {child && tab === 'rec' && (
              <p className="mod-note nm-from-child">
                {child.nickname || '우리 아이'} 프로필에서 성별·{born ? '생일' : '출생예정일'}을 불러왔어요
                {child.birthDate ? ` (${formatDate(child.birthDate)})` : ''}
              </p>
            )}

            <div hidden={tab !== 'rec'}>
              <RecTab
                key={recSeed.n}
                surnames={surnames}
                sur={sur}
                setSur={setSur}
                initGender={recSeed.n ? recSeed.gender : childGender}
                initBirth={recSeed.birth ?? childBirth}
                autoRun={recSeed.auto}
                act={act}
                savedCount={api.saved.length}
                goSaved={() => go('saved')}
                toast={toast}
              />
            </div>
            <div hidden={tab !== 'find'}>
              <FindTab surnames={surnames} sur={sur} setSur={setSur} initBirth={childBirth} act={act} toast={toast} />
            </div>
            {tab === 'mine' && (
              <MineTab
                surnames={surnames}
                sur={sur}
                setSur={setSur}
                act={act}
                goRec={(gender, birth) => {
                  setRecSeed((s) => ({ n: s.n + 1, gender: gender || 'U', birth, auto: true }));
                  go('rec');
                }}
              />
            )}
            {tab === 'saved' && <SavedTab api={api} act={act} toast={toast} />}

            <NamingGuide />
            <p className="mod-note" style={{ textAlign: 'center' }}>
              찾는 한자가 없나요?{' '}
              <button type="button" className="nm-linkbtn" onClick={() => setReport({ where: tab })}>
                없는 한자 제보하기
              </button>
            </p>
          </>
        )}
      </main>
      {report && <ReportModal seed={report} onClose={() => setReport(null)} toast={toast} />}
      {feedback && <FeedbackModal tab={tab} onClose={() => setFeedback(false)} toast={toast} />}
    </>
  );
}
