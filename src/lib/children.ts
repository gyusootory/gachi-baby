import type { Child, ChildProfile, Checks, Gender, Prefs } from '../types';

/**
 * 다자녀(v7) 데이터 규칙 — 화면과 저장소가 같은 함수를 쓴다.
 * 한 기기에서 아이를 여러 명(첫째·둘째·셋째…) 등록하고,
 * 아이마다 완료 체크(completedIds)를 따로 가진다.
 */

/** 넉넉한 상한 — 셋째를 넘어 다자녀 가정도 담을 수 있게 */
export const MAX_CHILDREN = 10;

const ORDER_LABEL = [
  '첫째',
  '둘째',
  '셋째',
  '넷째',
  '다섯째',
  '여섯째',
  '일곱째',
  '여덟째',
  '아홉째',
  '열째',
];

/** 목록 순서(0부터)로 부르는 이름 — 첫째·둘째·셋째 */
export function childLabel(index: number): string {
  if (index >= 0 && index < ORDER_LABEL.length) return ORDER_LABEL[index];
  return `${index + 1}번째`;
}

/** 다음에 추가할 아이의 순서 이름 — '둘째 아이 추가하기' 같은 문구에 쓴다 */
export function nextOrderLabel(count: number): string {
  return childLabel(count);
}

/** 새 아이의 출생 순위 기본값 — 셋째 이상은 3으로 둔다(지원금 계산 기준) */
export function defaultBirthOrder(count: number): 1 | 2 | 3 {
  if (count <= 0) return 1;
  return Math.min(count + 1, 3) as 1 | 2 | 3;
}

let seq = 0;

/** 기기 안에서만 쓰는 아이 구분자 — 서버로 보내지 않는다 */
export function newChildId(now: number = Date.now()): string {
  seq = (seq + 1) % 1296;
  return `kid${now.toString(36)}${seq.toString(36).padStart(2, '0')}`;
}

export function makeProfile(child: Child, completedIds: Checks = {}, id?: string): ChildProfile {
  return { ...child, id: id ?? newChildId(), completedIds: { ...completedIds } };
}

/* ------------------------------------------------------------------ */
/* 저장된 값 읽기 · 예전(단일 아이) 구조 옮기기                        */
/* ------------------------------------------------------------------ */

export interface SavedState {
  children: ChildProfile[];
  activeChildId: string | null;
  prefs: Partial<Prefs>;
  onboardedAt?: number;
  /** 아이 정보 없이 완료 기록만 남은 예전 데이터 — 첫 아이를 등록할 때 살려 준다 */
  orphanChecks?: Checks;
}

function isISO(v: unknown): v is string {
  return typeof v === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(v);
}

function normalizeChecks(v: unknown): Checks {
  const out: Checks = {};
  if (!v || typeof v !== 'object') return out;
  for (const [k, t] of Object.entries(v as Record<string, unknown>)) {
    if (typeof t === 'number' && Number.isFinite(t)) out[k] = t;
      // 아주 예전에 true/false로 저장했더라도 완료로 살린다
    else if (t === true) out[k] = 0;
  }
  return out;
}

/**
 * 성별 읽기 — boy/girl만 그대로 살리고, 없거나 모르는 값이면 'unknown'.
 * v9 이전에 저장된 아이는 이 값이 없어 전부 'unknown'으로 조용히 옮겨진다(나머지 정보는 그대로).
 */
function normalizeGender(v: unknown): Gender {
  return v === 'boy' || v === 'girl' ? v : 'unknown';
}

/** 저장된 아이 한 명을 안전하게 읽는다. 날짜가 없으면 버린다. */
export function normalizeChild(v: unknown): Child | null {
  if (!v || typeof v !== 'object') return null;
  const src = v as Record<string, unknown>;
  if (!isISO(src.birthDate)) return null;
  const order = src.birthOrder === 2 ? 2 : src.birthOrder === 3 ? 3 : 1;
  return {
    nickname: typeof src.nickname === 'string' ? src.nickname : '',
    birthDate: src.birthDate,
    isDueDate: Boolean(src.isDueDate),
    dueDate: isISO(src.dueDate) ? src.dueDate : null,
    gestWeeks: typeof src.gestWeeks === 'number' ? src.gestWeeks : 40,
    region: typeof src.region === 'string' ? src.region : undefined,
    birthOrder: order,
    gender: normalizeGender(src.gender),
  };
}

/**
 * localStorage에서 읽은 값을 v7 구조로 옮긴다.
 * - 이미 children 배열이면 그대로 쓰되, 깨진 항목만 걸러 낸다.
 * - 예전 구조(child 하나 + checks)면 첫째 아이(children[0])로 옮겨 하나도 잃지 않는다.
 */
export function migrateSaved(raw: unknown): SavedState {
  const out: SavedState = { children: [], activeChildId: null, prefs: {} };
  if (!raw || typeof raw !== 'object') return out;

  const src = raw as Record<string, unknown>;
  const prefs = src.prefs && typeof src.prefs === 'object' ? (src.prefs as Partial<Prefs>) : {};
  const onboardedAt = typeof src.onboardedAt === 'number' ? src.onboardedAt : undefined;
  out.prefs = prefs;
  out.onboardedAt = onboardedAt;

  if (Array.isArray(src.children)) {
    const seen = new Set<string>();
    for (const item of src.children) {
      const child = normalizeChild(item);
      if (!child) continue;
      const rawId =
        item && typeof (item as Record<string, unknown>).id === 'string'
          ? ((item as Record<string, unknown>).id as string)
          : '';
      const id = rawId && !seen.has(rawId) ? rawId : newChildId();
      seen.add(id);
      const checks = normalizeChecks((item as Record<string, unknown>)?.completedIds);
      const cal = normalizeChecks((item as Record<string, unknown>)?.calendarIds);
      const profile = makeProfile(child, checks, id);
      out.children.push(Object.keys(cal).length ? { ...profile, calendarIds: cal } : profile);
    }
    const wanted = typeof src.activeChildId === 'string' ? src.activeChildId : null;
    out.activeChildId = out.children.some((c) => c.id === wanted)
      ? wanted
      : out.children[0]?.id ?? null;
    if (out.children.length) return out;
  }

  // v6 이하 — 아이 한 명 + 그 아이의 완료 체크
  const legacyChild = normalizeChild(src.child);
  const legacyChecks = normalizeChecks(src.checks);
  if (legacyChild) {
    const profile = makeProfile(legacyChild, legacyChecks);
    out.children = [profile];
    out.activeChildId = profile.id;
  } else if (Object.keys(legacyChecks).length) {
    out.orphanChecks = legacyChecks;
  }
  return out;
}

/* ------------------------------------------------------------------ */
/* 목록 다루기 (입력은 건드리지 않는다)                                */
/* ------------------------------------------------------------------ */

export function addChildToList(list: ChildProfile[], child: Child): ChildProfile[] {
  if (list.length >= MAX_CHILDREN) return list;
  return [...list, makeProfile(child)];
}

export function updateChildInList(
  list: ChildProfile[],
  id: string,
  patch: Partial<Child>
): ChildProfile[] {
  let changed = false;
  const next = list.map((c) => {
    if (c.id !== id) return c;
    changed = true;
    return { ...c, ...patch, id: c.id, completedIds: c.completedIds };
  });
  return changed ? next : list;
}

/** 마지막 한 명은 지우지 않는다 — 아이 없는 상태로 떨어지지 않게 */
export function removeChildFromList(list: ChildProfile[], id: string): ChildProfile[] {
  if (list.length <= 1) return list;
  const next = list.filter((c) => c.id !== id);
  return next.length === list.length ? list : next;
}

export function pickActiveChild(list: ChildProfile[], activeId: string | null): ChildProfile | null {
  return list.find((c) => c.id === activeId) ?? list[0] ?? null;
}

/** 선택된 아이 하나만 바꾼 새 상태를 만든다 */
export function patchActiveChild(
  state: SavedState,
  fn: (profile: ChildProfile) => ChildProfile
): SavedState {
  if (!state.activeChildId) return state;
  let found = false;
  const children = state.children.map((c) => {
    if (c.id !== state.activeChildId) return c;
    found = true;
    return fn(c);
  });
  return found ? { ...state, children } : state;
}

/** 지금 보고 있는 아이의 완료 체크만 바꾼다 — 다른 아이 기록은 그대로 */
export function setCheckForActive(
  state: SavedState,
  eventId: string,
  done: boolean,
  at: number = Date.now()
): SavedState {
  return patchActiveChild(state, (p) => {
    const next = { ...p.completedIds };
    if (done) next[eventId] = at;
    else delete next[eventId];
    return { ...p, completedIds: next };
  });
}

/** 캘린더로 보낸 항목 표시 — 개별 추가·한 번에 등록 모두 같은 자리에 남긴다 */
export function markCalendarForActive(
  state: SavedState,
  eventIds: string[],
  at: number = Date.now()
): SavedState {
  if (!eventIds.length) return state;
  return patchActiveChild(state, (p) => {
    const next = { ...(p.calendarIds ?? {}) };
    for (const id of eventIds) next[id] = at;
    return { ...p, calendarIds: next };
  });
}

export function toggleCheckForActive(
  state: SavedState,
  eventId: string,
  at: number = Date.now()
): SavedState {
  const active = pickActiveChild(state.children, state.activeChildId);
  const done = Boolean(active?.completedIds[eventId]);
  return setCheckForActive(state, eventId, !done, at);
}

/**
 * 아이 정보 저장 — 아이가 없으면 첫째로 만들어 넣고, 있으면 지금 아이 정보를 고친다.
 * (온보딩과 설정의 '저장'이 함께 쓴다)
 */
export function upsertActiveChild(state: SavedState, child: Child): SavedState {
  const active = pickActiveChild(state.children, state.activeChildId);
  // 목록은 있는데 선택된 아이가 비어 있으면 첫 아이를 선택해 둔다
  const base: SavedState =
    active && state.activeChildId !== active.id ? { ...state, activeChildId: active.id } : state;
  if (!active) {
    const profile = makeProfile(child, state.orphanChecks ?? {});
    return {
      ...state,
      children: [profile],
      activeChildId: profile.id,
      orphanChecks: undefined,
      onboardedAt: state.onboardedAt ?? Date.now(),
    };
  }
  const next = patchActiveChild(base, (p) => ({
    ...p,
    ...child,
    id: p.id,
    completedIds: p.completedIds,
  }));
  return { ...next, onboardedAt: next.onboardedAt ?? Date.now() };
}
