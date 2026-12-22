import { useEffect, useRef, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import {
  ChevronLeft,
  ChevronRight,
  Database,
  ExternalLink,
  Info,
  Palette,
  Plus,
  RotateCcw,
  Save,
  Smartphone,
  Trash2,
  X,
} from 'lucide-react';
import facts from '../../data/facts.json';
import type { Child, Fact } from '../types';
import { useApp } from '../lib/store';
import { useTimeline } from '../lib/useTimeline';
import { useToast } from '../lib/toast';
import ChildFormFields from '../components/ChildFormFields';
import WidgetModal from '../components/WidgetModal';
import FamilySection from '../components/FamilySection';
import { MAX_CHILDREN, childLabel, defaultBirthOrder, nextOrderLabel } from '../lib/children';
import { EMPTY_FORM, formOf, payloadOf, type ChildForm } from '../lib/childForm';
import { formatDate } from '../lib/format';
import { track } from '../lib/analytics';
import { useLiveChildSave } from '../lib/useLiveChildSave';

const VERSION = '2026.12.18';
const FACTS = facts as Record<string, Fact>;

type Editing = { mode: 'edit'; id: string } | { mode: 'new' } | null;

export default function Settings() {
  const {
    children: kids,
    activeChildId,
    activeChild,
    addChild,
    updateChild,
    removeChild,
    selectChild,
    prefs,
    setPrefs,
    reset,
  } = useApp();
  const { events, today } = useTimeline();
  const toast = useToast();
  const navigate = useNavigate();
  const [params, setParams] = useSearchParams();
  const [tab, setTab] = useState<'child' | 'device'>(() => (params.get('tab') === 'device' ? 'device' : 'child'));
  const [infoOpen, setInfoOpen] = useState(false);
  const [srcOpen, setSrcOpen] = useState(false);
  const [widgetOpen, setWidgetOpen] = useState(false);
  const [dataOpen, setDataOpen] = useState(false);

  const [editing, setEditing] = useState<Editing>(null);
  const [form, setForm] = useState<ChildForm>(() => (activeChild ? formOf(activeChild) : EMPTY_FORM));
  const askedAdd = useRef(false);
  useLiveChildSave(editing?.mode === 'edit' ? editing.id : null, form);

  // 상단 전환기의 '아이 추가'로 들어오면 바로 등록 화면을 연다
  useEffect(() => {
    if (askedAdd.current) return;
    askedAdd.current = true;
    if (params.get('add') !== '1') return;
    setTab('child');
    setEditing({ mode: 'new' });
    setForm({ ...EMPTY_FORM, birthOrder: defaultBirthOrder(kids.length) });
    setParams({}, { replace: true });
  }, [kids.length, params, setParams]);

  const child = activeChild;
  if (!child) return null;

  const startAdd = () => {
    if (kids.length >= MAX_CHILDREN) return;
    setEditing({ mode: 'new' });
    setForm({ ...EMPTY_FORM, birthOrder: defaultBirthOrder(kids.length) });
  };

  const startEdit = (id: string) => {
    const target = kids.find((k) => k.id === id);
    if (!target) return;
    selectChild(id);
    setEditing({ mode: 'edit', id });
    setForm(formOf(target));
  };

  const closeEditor = () => {
    setEditing(null);
    setForm(activeChild ? formOf(activeChild) : EMPTY_FORM);
  };

  const save = () => {
    if (!form.birthDate) {
      toast('생년월일을 입력해 주세요');
      return;
    }
    const payload: Child = payloadOf(form);

    if (editing?.mode === 'new') {
      addChild(payload);
      track('child_add');
      toast('아이를 등록했어요. 이 아이 일정으로 바꿨어요.');
      setEditing(null);
      setForm({ ...form, nickname: payload.nickname });
      return;
    }
    if (editing?.mode === 'edit') {
      updateChild(editing.id, payload);
      setForm({ ...form, nickname: payload.nickname });
      toast('아이 정보를 저장했어요');
    }
  };

  const remove = (id: string) => {
    const target = kids.find((k) => k.id === id);
    if (!target || kids.length <= 1) return;
    const name = target.nickname.trim() || '우리 아이';
    if (!window.confirm(`${name}를 삭제할까요? 이 아이의 완료 체크도 함께 지워져요.`)) return;
    removeChild(id);
    setEditing(null);
    toast('아이를 삭제했어요');
  };

  const isNew = editing?.mode === 'new';

  return (
    <>
      <header className="appbar">
        <div className="flex items-center gap-2">
          <Link to="/home" className="icon-btn" aria-label="홈으로">
            <ChevronLeft size={20} />
          </Link>
          <h1>설정</h1>
        </div>
      </header>

      <main className="page" style={{ paddingTop: 4 }}>
        <div className="tabs" role="tablist" aria-label="설정 탭">
          <button
            type="button"
            role="tab"
            aria-selected={tab === 'child'}
            className={tab === 'child' ? 'is-on' : ''}
            onClick={() => setTab('child')}
          >
            아이 정보
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={tab === 'device'}
            className={tab === 'device' ? 'is-on' : ''}
            onClick={() => setTab('device')}
          >
            기기 정보
          </button>
        </div>

        {tab === 'child' ? (
          <>
            <p className="kid-summary-line">
              아이 <b className="num">{kids.length}</b>명 등록됨 · 아이마다 완료 체크와 캘린더를 따로
              챙겨요
            </p>

            <section className="card kid-list-card" aria-label="등록한 아이">
              {kids.map((kid, i) => {
                const done = Object.keys(kid.completedIds).length;
                const isActive = kid.id === activeChildId;
                const isEditing = editing?.mode === 'edit' && editing.id === kid.id;
                return (
                  <button
                    key={kid.id}
                    type="button"
                    className={`kid-item${isActive ? ' is-active' : ''}${isEditing ? ' is-editing' : ''}`}
                    aria-pressed={isActive}
                    onClick={() => startEdit(kid.id)}
                  >
                    <span className="kid-badge" aria-hidden="true">
                      {kid.nickname.trim().slice(0, 1) || '아'}
                    </span>
                    <span className="kid-item-main">
                      <span className="kid-item-top">
                        <strong>{kid.nickname.trim() || '우리 아이'}</strong>
                        <span className="kid-order-tag">{childLabel(i)}</span>
                        {isActive && <span className="kid-order-tag">보는 중</span>}
                      </span>
                      <span className="tiny num">
                        {kid.isDueDate && kid.birthDate > today ? '출생예정 ' : ''}
                        {formatDate(kid.birthDate)} · 완료 {done}개
                      </span>
                    </span>
                    <ChevronRight size={18} color="var(--text-weak)" />
                  </button>
                );
              })}
            </section>

            <button
              type="button"
              className="btn btn-secondary kid-add-btn"
              onClick={startAdd}
              disabled={kids.length >= MAX_CHILDREN}
            >
              <Plus size={17} />
              {kids.length >= MAX_CHILDREN
                ? `아이는 ${MAX_CHILDREN}명까지 등록할 수 있어요`
                : `${nextOrderLabel(kids.length)} 아이 추가하기`}
            </button>

            {editing && (
              <section className="card kid-editor" aria-label={isNew ? '아이 등록' : '아이 정보 수정'}>
                <div className="kid-editor-head">
                  <h2>
                    {isNew
                      ? `${nextOrderLabel(kids.length)} 아이 등록`
                      : `${form.nickname.trim() || '우리 아이'} 정보`}
                  </h2>
                  <button type="button" className="icon-btn" onClick={closeEditor} aria-label="닫기">
                    <X size={18} />
                  </button>
                </div>

                <ChildFormFields
                  form={form}
                  setForm={setForm}
                  nicknamePlaceholder={isNew ? `예: ${nextOrderLabel(kids.length)} 태명` : '예: 토리'}
                />

                <button type="button" className="btn btn-primary" onClick={save}>
                  <Save size={18} /> {isNew ? '이 아이 등록하기' : '저장'}
                </button>

                {editing.mode === 'edit' &&
                  (kids.length > 1 ? (
                    <button type="button" className="btn btn-danger" onClick={() => remove(editing.id)}>
                      <Trash2 size={16} /> 이 아이 삭제
                    </button>
                  ) : (
                    <p className="kid-hint">
                      아이가 한 명뿐일 때는 삭제할 수 없어요. 모두 지우려면 기기 정보 탭의 ‘모든 데이터
                      지우기’를 써 주세요.
                    </p>
                  ))}

                <p className="tiny mt-3 text-center" style={{ color: 'var(--text-weak)' }}>
                  {isNew
                    ? '아이 정보와 완료 체크는 이 기기 브라우저에만 저장돼요.'
                    : '바꾼 내용은 바로 저장되고 일정도 새 날짜로 바뀌어요. 이 기기 브라우저에만 저장돼요.'}
                </p>
              </section>
            )}
            <FamilySection />
          </>
        ) : (
          <section className="card device-card">
            <button type="button" className="set-row" onClick={() => setWidgetOpen(true)}>
              <span className="set-icon">
                <Smartphone size={18} />
              </span>
              <span className="set-main">
                <strong>위젯 설정</strong>
                <span className="tiny">
                  {child.nickname.trim() || '우리 아이'}의 오늘 할 일 보기
                </span>
              </span>
              <ChevronRight size={18} color="var(--text-weak)" />
            </button>

            <div className="set-block">
              <div className="set-row set-row-head">
                <span className="set-icon">
                  <Palette size={18} />
                </span>
                <span className="set-main">
                  <strong>화면</strong>
                  <span className="tiny">밝기 테마를 고르세요</span>
                </span>
              </div>
              <div className="segmented">
                {(['system', 'light', 'dark'] as const).map((t) => (
                  <button
                    key={t}
                    type="button"
                    aria-pressed={(prefs.theme ?? 'light') === t}
                    onClick={() => setPrefs({ theme: t })}
                  >
                    {t === 'system' ? '기기 설정' : t === 'light' ? '라이트' : '다크'}
                  </button>
                ))}
              </div>
            </div>

            <div className="set-block">
              <button
                type="button"
                className="set-row set-row-inline"
                aria-expanded={dataOpen}
                onClick={() => setDataOpen((v) => !v)}
              >
                <span className="set-icon">
                  <Database size={18} />
                </span>
                <span className="set-main">
                  <strong>데이터</strong>
                  <span className="tiny num">
                    버전 {VERSION} · 아이 {kids.length}명 · 일정 {events.length}개
                  </span>
                </span>
                <ChevronRight
                  size={18}
                  color="var(--text-weak)"
                  style={{ transform: dataOpen ? 'rotate(90deg)' : undefined, transition: 'transform .18s ease' }}
                />
              </button>

              {dataOpen && (
                <div className="set-detail">
                  <p className="tiny">
                    아이·가족 정보, 완료 체크, 저장한 길일·이름은 이 기기 브라우저에만 저장돼요. 지우면 되돌릴 수 없어요.
                  </p>
                  <button
                    type="button"
                    className="btn btn-danger btn-sm mt-2"
                    style={{ width: '100%' }}
                    onClick={() => {
                      if (
                        window.confirm(
                          '아이·가족 정보, 완료 체크, 저장한 길일·이름을 모두 지울까요? 되돌릴 수 없어요.'
                        )
                      ) {
                        reset();
                        navigate('/', { replace: true });
                      }
                    }}
                  >
                    <RotateCcw size={15} /> 모든 데이터 지우기
                  </button>
                </div>
              )}
            </div>

            <div className="set-block">
              <button
                type="button"
                className="set-row set-row-inline"
                aria-expanded={infoOpen}
                onClick={() => setInfoOpen((v) => !v)}
              >
                <span className="set-icon">
                  <Info size={18} />
                </span>
                <span className="set-main">
                  <strong>앱 정보</strong>
                  <span className="tiny num">
                    버전 {VERSION} · 개인정보 · 출처 {Object.keys(FACTS).length}건
                  </span>
                </span>
                <ChevronRight
                  size={18}
                  color="var(--text-weak)"
                  style={{ transform: infoOpen ? 'rotate(90deg)' : undefined, transition: 'transform .18s ease' }}
                />
              </button>
              {infoOpen && (
                <div className="set-detail app-info">
                  <p className="tiny">
                    <b>개인정보</b> · 회원가입이 없고, 입력한 정보는 서버로 보내지 않아요. 서비스 개선용 익명 통계(방문·기능 사용 횟수)만
                    모으고 아이 이름·생년월일·성별·지역은 담지 않아요.
                  </p>
                  <p className="tiny">
                    <b>주의</b> · 지원금·기한·접종 일정은 정책에 따라 바뀔 수 있어요. 신청 전 각 일정 카드의 공식 링크에서 꼭 확인해
                    주세요. 건강 정보는 참고용이고 진단은 의료진과 상담하세요.
                  </p>
                  <button type="button" className="text-btn tiny" aria-expanded={srcOpen} onClick={() => setSrcOpen((v) => !v)}>
                    {srcOpen ? '출처 목록 접기' : `공식 출처 ${Object.keys(FACTS).length}건 보기`}
                  </button>
                  {srcOpen && (
                    <ul className="src-list">
                      {Object.entries(FACTS).map(([id, f]) => (
                        <li key={id}>
                          <a href={f.url} target="_blank" rel="noreferrer">
                            {f.title} <ExternalLink size={11} aria-hidden="true" />
                          </a>
                          <span className="num"> · 기준 {f.verifiedAt}</span>
                        </li>
                      ))}
                    </ul>
                  )}
                  <p className="tiny" style={{ color: 'var(--text-weak)', marginTop: 10 }}>
                    서체: 경기도 「경기천년제목체」 (공공누리 제1유형)
                  </p>
                </div>
              )}
            </div>
          </section>
        )}
      </main>

      {widgetOpen && (
        <WidgetModal
          child={child}
          events={events}
          today={today}
          onClose={() => setWidgetOpen(false)}
          onToast={toast}
        />
      )}
    </>
  );
}
