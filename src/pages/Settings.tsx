import { useEffect, useRef, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import {
  ChevronLeft,
  ChevronRight,
  Database,
  Palette,
  Plus,
  RotateCcw,
  Save,
  Smartphone,
  Trash2,
  X,
} from 'lucide-react';
import facts from '../../data/facts.json';
import type { Child, Fact, Gender } from '../types';
import { useApp } from '../lib/store';
import { useTimeline } from '../lib/useTimeline';
import { useToast } from '../lib/toast';
import { DateSelect } from '../components/DateSelect';
import GenderChips from '../components/GenderChips';
import WidgetModal from '../components/WidgetModal';
import { MAX_CHILDREN, childLabel, defaultBirthOrder, nextOrderLabel } from '../lib/children';
import { genderOf } from '../lib/characters';
import { formatDate } from '../lib/format';

const REGIONS = [
  '남양주시',
  '서울특별시',
  '경기도(남양주 외)',
  '인천광역시',
  '부산광역시',
  '대구광역시',
  '대전광역시',
  '광주광역시',
  '그 외 지역',
];

const VERSION = '2026.12.01';
const FACTS = facts as Record<string, Fact>;

type Form = {
  nickname: string;
  birthDate: string;
  isDueDate: boolean;
  gestWeeks: string;
  region: string;
  birthOrder: 1 | 2 | 3;
  gender: Gender;
};

type Editing = { mode: 'edit'; id: string } | { mode: 'new' } | null;

const EMPTY_FORM: Form = {
  nickname: '',
  birthDate: '',
  isDueDate: true,
  gestWeeks: '40',
  region: '남양주시',
  birthOrder: 1,
  gender: 'unknown',
};

function formOf(child: Child): Form {
  return {
    nickname: child.nickname ?? '',
    birthDate: child.birthDate ?? '',
    isDueDate: Boolean(child.isDueDate),
    gestWeeks: String(child.gestWeeks ?? 40),
    region: child.region ?? '남양주시',
    birthOrder: (child.birthOrder as 1 | 2 | 3) ?? 1,
    gender: genderOf(child),
  };
}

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
  const [tab, setTab] = useState<'child' | 'device'>('child');
  const [widgetOpen, setWidgetOpen] = useState(false);
  const [dataOpen, setDataOpen] = useState(false);

  const [editing, setEditing] = useState<Editing>(null);
  const [form, setForm] = useState<Form>(() => (activeChild ? formOf(activeChild) : EMPTY_FORM));
  const askedAdd = useRef(false);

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
    const payload: Child = {
      nickname: form.nickname.trim(),
      birthDate: form.birthDate,
      isDueDate: form.isDueDate,
      dueDate: form.isDueDate ? form.birthDate : null,
      gestWeeks: Number(form.gestWeeks) || 40,
      region: form.region,
      birthOrder: form.birthOrder,
      gender: form.gender,
    };

    if (editing?.mode === 'new') {
      addChild(payload);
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
                        {kid.isDueDate ? '출생예정 ' : ''}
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

                <div className="field">
                  <label htmlFor="s-nickname">태명 또는 이름</label>
                  <input
                    id="s-nickname"
                    className="input"
                    value={form.nickname}
                    placeholder={isNew ? `예: ${nextOrderLabel(kids.length)} 태명` : '예: 토리'}
                    maxLength={12}
                    onChange={(e) => setForm({ ...form, nickname: e.target.value })}
                  />
                </div>

                <div className="field">
                  <label htmlFor="s-birth">
                    {form.isDueDate ? '출생예정일(또는 실제 생년월일)' : '생년월일'}
                  </label>
                  <DateSelect
                    value={form.birthDate}
                    onChange={(v) => setForm({ ...form, birthDate: v })}
                    minYear={new Date().getFullYear() - 8}
                    maxYear={new Date().getFullYear() + 3}
                  />
                </div>

                <div className="field">
                  <label>날짜 기준</label>
                  <div className="segmented">
                    <button
                      type="button"
                      aria-pressed={form.isDueDate}
                      onClick={() => setForm({ ...form, isDueDate: true })}
                    >
                      출생예정일
                    </button>
                    <button
                      type="button"
                      aria-pressed={!form.isDueDate}
                      onClick={() => setForm({ ...form, isDueDate: false })}
                    >
                      생년월일
                    </button>
                  </div>
                  <p className="tiny mt-2">태어난 뒤에는 실제 생년월일로 바꿔 주세요.</p>
                </div>

                <div className="field">
                  <label>성별</label>
                  <GenderChips
                    value={form.gender}
                    onChange={(gender) => setForm({ ...form, gender })}
                  />
                  <p className="tiny mt-2">
                    고른 성별로 시기별 캐릭터가 달라져요. '아직 몰라요'는 아들 그림으로 보여드리고, 나중에
                    바꿀 수 있어요.
                  </p>
                </div>

                <div className="field">
                  <label htmlFor="s-weeks">출생 주수 (미숙아 교정연령)</label>
                  <select
                    id="s-weeks"
                    className="select"
                    value={form.gestWeeks}
                    onChange={(e) => setForm({ ...form, gestWeeks: e.target.value })}
                  >
                    {Array.from({ length: 19 }, (_, i) => 24 + i).map((w) => (
                      <option key={w} value={w}>
                        {w}주{w === 40 ? ' (만삭)' : w < 37 ? ' (미숙아)' : ''}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="field">
                  <label htmlFor="s-region">거주 지역</label>
                  <select
                    id="s-region"
                    className="select"
                    value={form.region}
                    onChange={(e) => setForm({ ...form, region: e.target.value })}
                  >
                    {REGIONS.map((r) => (
                      <option key={r} value={r}>
                        {r}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="field">
                  <label>출생 순위</label>
                  <div className="segmented">
                    {[1, 2, 3].map((n) => (
                      <button
                        key={n}
                        type="button"
                        aria-pressed={form.birthOrder === n}
                        onClick={() => setForm({ ...form, birthOrder: n as 1 | 2 | 3 })}
                      >
                        {n === 1 ? '첫째' : n === 2 ? '둘째' : '셋째 이상'}
                      </button>
                    ))}
                  </div>
                  <p className="tiny mt-2">첫만남이용권 같은 지원금 금액이 순위로 달라져요.</p>
                </div>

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
                  아이 정보와 완료 체크는 이 기기 브라우저에만 저장돼요.
                </p>
              </section>
            )}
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
                    aria-pressed={(prefs.theme ?? 'system') === t}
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
                    출처 {Object.keys(FACTS).length}건 · 모든 카드에 기준일과 공식 링크가 있어요. 아이 이름·생년월일·완료
                    체크는 아이별로 나누어 이 기기 브라우저에만 저장되고 서버로 보내지 않아요.
                  </p>
                  <Link to="/about" className="btn btn-ghost btn-sm mt-3" style={{ width: '100%' }}>
                    출처·데이터 정보 보기
                  </Link>
                  <button
                    type="button"
                    className="btn btn-danger btn-sm mt-2"
                    style={{ width: '100%' }}
                    onClick={() => {
                      if (
                        window.confirm(
                          '등록한 아이 정보와 완료 체크를 모두 지울까요? 되돌릴 수 없어요.'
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
