import { describe, expect, it } from 'vitest';
import events from '../data/events.json';
import type { Child, ChildProfile, EventSeed } from '../src/types';
import { resolveAll } from '../src/lib/engine';
import { buildICS } from '../src/lib/ics';
import { icsFilename } from '../src/lib/download';
import homeSrc from '../src/pages/Home.tsx?raw';
import timelineSrc from '../src/pages/Timeline.tsx?raw';
import calendarSrc from '../src/pages/CalendarPage.tsx?raw';
import settingsSrc from '../src/pages/Settings.tsx?raw';
import aboutSrc from '../src/pages/About.tsx?raw';
import switcherSrc from '../src/components/ChildSwitcher.tsx?raw';
import swSrc from '../public/sw.js?raw';
import {
  MAX_CHILDREN,
  addChildToList,
  childLabel,
  defaultBirthOrder,
  makeProfile,
  migrateSaved,
  nextOrderLabel,
  pickActiveChild,
  removeChildFromList,
  setCheckForActive,
  toggleCheckForActive,
  updateChildInList,
  upsertActiveChild,
  type SavedState,
} from '../src/lib/children';

/**
 * v7 · 다자녀(첫째·둘째·셋째) 등록 구조
 * - 예전 단일 아이 데이터가 하나도 사라지지 않고 첫째로 옮겨지는가
 * - 아이를 더하고 바꾸고 지울 수 있는가
 * - 아이마다 완료 체크(completedIds)가 섞이지 않는가
 * - 아이마다 날짜 계산·캘린더 내보내기가 그 아이 기준인가
 */

const TORI: Child = { nickname: '토리', birthDate: '2027-02-02', isDueDate: false, birthOrder: 1 };
const DURI: Child = { nickname: '두리', birthDate: '2024-05-10', isDueDate: false, birthOrder: 2 };
const SERI: Child = { nickname: '세리', birthDate: '2020-03-15', isDueDate: false, birthOrder: 3 };
const TODAY = '2026-11-30';

/** v6.1까지 앱이 저장하던 모양 — 아이 하나 + checks */
const LEGACY = {
  child: {
    nickname: '토리',
    birthDate: '2027-02-02',
    isDueDate: true,
    dueDate: '2027-02-02',
    gestWeeks: 40,
    region: '남양주시',
    birthOrder: 1,
  },
  checks: { vac_bcg: 1764000000000, chk_1: 1764000001000 },
  prefs: { theme: 'dark', icsCats: ['BEN', 'HEA'], icsMoms: ['D-7'] },
  onboardedAt: 1764000000000,
};

function stateOf(kids: ChildProfile[], activeId: string | null = kids[0]?.id ?? null): SavedState {
  return { children: kids, activeChildId: activeId, prefs: {} };
}

describe('v7 · 예전 단일 아이 데이터 마이그레이션', () => {
  it('아이 한 명과 완료 체크가 첫째 아이로 그대로 옮겨진다', () => {
    const saved = migrateSaved(LEGACY);
    expect(saved.children).toHaveLength(1);
    const first = saved.children[0];
    expect(first.nickname).toBe('토리');
    expect(first.birthDate).toBe('2027-02-02');
    expect(first.isDueDate).toBe(true);
    expect(first.dueDate).toBe('2027-02-02');
    expect(first.gestWeeks).toBe(40);
    expect(first.region).toBe('남양주시');
    expect(first.birthOrder).toBe(1);
    // 완료 체크가 하나도 사라지지 않는다
    expect(first.completedIds).toEqual({ vac_bcg: 1764000000000, chk_1: 1764000001000 });
    expect(first.id).toBeTruthy();
    expect(saved.activeChildId).toBe(first.id);
  });

  it('환경설정·온보딩 시각도 함께 살아남는다', () => {
    const saved = migrateSaved(LEGACY);
    expect(saved.prefs).toEqual({ theme: 'dark', icsCats: ['BEN', 'HEA'], icsMoms: ['D-7'] });
    expect(saved.onboardedAt).toBe(1764000000000);
  });

  it('한 번 옮긴 데이터를 다시 읽어도 아이가 늘거나 줄지 않는다', () => {
    const once = migrateSaved(LEGACY);
    const twice = migrateSaved({ ...once, prefs: once.prefs });
    expect(twice.children).toHaveLength(1);
    expect(twice.children[0].id).toBe(once.children[0].id);
    expect(twice.children[0].completedIds).toEqual(once.children[0].completedIds);
    expect(twice.activeChildId).toBe(once.activeChildId);
  });

  it('깨졌거나 비어 있는 값이 와도 앱이 죽지 않는다', () => {
    for (const bad of [null, undefined, 0, 'x', [], {}, { child: null }, { children: 'nope' }]) {
      const saved = migrateSaved(bad as unknown);
      expect(saved.children).toEqual([]);
      expect(saved.activeChildId).toBeNull();
    }
  });

  it('날짜가 없는 아이는 목록에서 걸러 내고, 정상 아이는 남긴다', () => {
    const saved = migrateSaved({
      children: [
        { id: 'a', nickname: '깨진', birthDate: 'x' },
        { id: 'b', nickname: '두리', birthDate: '2024-05-10', completedIds: { vac_bcg: 5 } },
      ],
      activeChildId: 'a',
    });
    expect(saved.children).toHaveLength(1);
    expect(saved.children[0].nickname).toBe('두리');
    expect(saved.children[0].completedIds).toEqual({ vac_bcg: 5 });
    // 가리키던 아이가 사라졌으면 첫 아이로 돌아온다
    expect(saved.activeChildId).toBe('b');
  });

  it('아이 정보 없이 완료 기록만 남은 예전 데이터도 버리지 않는다', () => {
    const saved = migrateSaved({ child: null, checks: { vac_bcg: 9 } });
    expect(saved.children).toEqual([]);
    expect(saved.orphanChecks).toEqual({ vac_bcg: 9 });
    // 첫 아이를 등록하면 그 기록이 그 아이 것으로 이어진다
    const next = upsertActiveChild(saved, TORI);
    expect(next.children[0].completedIds).toEqual({ vac_bcg: 9 });
    expect(next.orphanChecks).toBeUndefined();
    expect(next.onboardedAt).toBeTruthy();
  });
});

describe('v7 · 아이 추가·전환·수정·삭제', () => {
  it('첫째·둘째·셋째를 차례로 더할 수 있고 고유 id를 갖는다', () => {
    let kids: ChildProfile[] = [];
    for (const c of [TORI, DURI, SERI]) kids = addChildToList(kids, c);
    expect(kids.map((k) => k.nickname)).toEqual(['토리', '두리', '세리']);
    expect(new Set(kids.map((k) => k.id)).size).toBe(3);
    expect(kids.map((_, i) => childLabel(i))).toEqual(['첫째', '둘째', '셋째']);
  });

  it('추가는 원래 목록을 바꾸지 않는다', () => {
    const kids = addChildToList([], TORI);
    const more = addChildToList(kids, DURI);
    expect(kids).toHaveLength(1);
    expect(more).toHaveLength(2);
  });

  it('상한을 넘으면 더 늘지 않는다', () => {
    let kids: ChildProfile[] = [];
    for (let i = 0; i < MAX_CHILDREN + 3; i += 1) kids = addChildToList(kids, TORI);
    expect(kids).toHaveLength(MAX_CHILDREN);
    expect(MAX_CHILDREN).toBeGreaterThanOrEqual(3);
  });

  it('전환하면 그 아이가 activeChild가 되고, 없는 id면 첫 아이로 돌아온다', () => {
    const kids = [makeProfile(TORI, {}, 'a'), makeProfile(DURI, {}, 'b')];
    expect(pickActiveChild(kids, 'b')?.nickname).toBe('두리');
    expect(pickActiveChild(kids, 'zzz')?.id).toBe('a');
    expect(pickActiveChild([], 'a')).toBeNull();
  });

  it('15번째 추가 버튼 문구는 순서대로 바뀐다', () => {
    expect(nextOrderLabel(0)).toBe('첫째');
    expect(nextOrderLabel(1)).toBe('둘째');
    expect(nextOrderLabel(2)).toBe('셋째');
    expect(nextOrderLabel(3)).toBe('넷째');
    expect(childLabel(9)).toBe('열째');
    expect(childLabel(12)).toBe('13번째');
  });

  it('출생 순위 기본값 — 셋째부터는 3으로 둔다', () => {
    expect(defaultBirthOrder(0)).toBe(1);
    expect(defaultBirthOrder(1)).toBe(2);
    expect(defaultBirthOrder(2)).toBe(3);
    expect(defaultBirthOrder(4)).toBe(3);
  });

  it('아이 정보를 고치면 그 아이만 바뀌고 id·완료 체크는 유지된다', () => {
    const kids = [
      makeProfile(TORI, { vac_bcg: 1 }, 'a'),
      makeProfile(DURI, { chk_1: 2 }, 'b'),
    ];
    const next = updateChildInList(kids, 'a', { nickname: '토리짱', birthDate: '2027-02-10' });
    expect(next[0].nickname).toBe('토리짱');
    expect(next[0].birthDate).toBe('2027-02-10');
    expect(next[0].id).toBe('a');
    expect(next[0].completedIds).toEqual({ vac_bcg: 1 });
    expect(next[1]).toEqual(kids[1]);
    // 없는 id는 아무것도 바꾸지 않는다
    expect(updateChildInList(kids, 'nope', { nickname: 'x' })).toBe(kids);
  });

  it('아이를 지우면 그 아이만 사라지고, 마지막 한 명은 남는다', () => {
    const kids = [makeProfile(TORI, {}, 'a'), makeProfile(DURI, {}, 'b'), makeProfile(SERI, {}, 'c')];
    const next = removeChildFromList(kids, 'b');
    expect(next.map((k) => k.id)).toEqual(['a', 'c']);
    const one = removeChildFromList([makeProfile(TORI, {}, 'a')], 'a');
    expect(one).toHaveLength(1);
    expect(one[0].id).toBe('a');
  });
});

describe('v7 · 아이마다 독립적인 완료 체크', () => {
  const kids = [makeProfile(TORI, {}, 'a'), makeProfile(DURI, {}, 'b')];

  it('첫째를 완료해도 둘째는 그대로다', () => {
    const s1 = setCheckForActive(stateOf(kids, 'a'), 'vac_bcg', true, 100);
    expect(s1.children[0].completedIds).toEqual({ vac_bcg: 100 });
    expect(s1.children[1].completedIds).toEqual({});

    const s2 = setCheckForActive(s1, 'chk_1', true, 200);
    expect(s2.children[0].completedIds).toEqual({ vac_bcg: 100, chk_1: 200 });
    expect(s2.children[1].completedIds).toEqual({});
  });

  it('아이를 바꾸면 그 아이의 체크만 보인다', () => {
    const s1 = setCheckForActive(stateOf(kids, 'a'), 'vac_bcg', true, 100);
    const onB = setCheckForActive({ ...s1, activeChildId: 'b' }, 'vac_bcg', true, 300);
    expect(onB.children[0].completedIds).toEqual({ vac_bcg: 100 });
    expect(onB.children[1].completedIds).toEqual({ vac_bcg: 300 });
  });

  it('완료 취소는 그 아이 기록에서만 지운다', () => {
    const s1 = setCheckForActive(stateOf(kids, 'a'), 'vac_bcg', true, 100);
    const off = setCheckForActive(s1, 'vac_bcg', false);
    expect(off.children[0].completedIds).toEqual({});
    expect(pickActiveChild(off.children, off.activeChildId)?.completedIds).toEqual({});
  });

  it('토글은 지금 아이의 상태를 뒤집는다', () => {
    const s1 = toggleCheckForActive(stateOf(kids, 'a'), 'vac_bcg', 100);
    expect(pickActiveChild(s1.children, s1.activeChildId)?.completedIds.vac_bcg).toBe(100);
    const s2 = toggleCheckForActive(s1, 'vac_bcg', 200);
    expect(pickActiveChild(s2.children, s2.activeChildId)?.completedIds.vac_bcg).toBeUndefined();
    // 다른 아이는 여전히 비어 있다
    expect(s2.children[1].completedIds).toEqual({});
  });

  it('아이가 없으면 체크해도 아무 일도 일어나지 않는다', () => {
    const empty: SavedState = { children: [], activeChildId: null, prefs: {} };
    expect(setCheckForActive(empty, 'vac_bcg', true)).toBe(empty);
    expect(toggleCheckForActive(empty, 'vac_bcg')).toBe(empty);
  });
});

describe('v7 · 아이마다 날짜 계산·캘린더 내보내기', () => {
  const seeds = events as EventSeed[];
  const toriEvents = resolveAll(seeds, TORI, TODAY, {});
  const duriEvents = resolveAll(seeds, DURI, TODAY, {});

  it('같은 일정도 아이 생년월일 기준으로 날짜가 다르다', () => {
    const toriBirth = toriEvents.find((e) => e.id === 'admin_birth_report')!;
    const duriBirth = duriEvents.find((e) => e.id === 'admin_birth_report')!;
    expect(toriBirth.fromISO).toBe('2027-02-02');
    expect(duriBirth.fromISO).toBe('2024-05-10');
    expect(toriBirth.fromISO).not.toBe(duriBirth.fromISO);
  });

  it('첫째의 완료 체크는 둘째 일정에 번지지 않는다', () => {
    const s = setCheckForActive(stateOf([makeProfile(TORI, {}, 'a'), makeProfile(DURI, {}, 'b')], 'a'), 'vac_bcg', true);
    const a = resolveAll(seeds, s.children[0], TODAY, s.children[0].completedIds);
    const b = resolveAll(seeds, s.children[1], TODAY, s.children[1].completedIds);
    expect(a.find((e) => e.id === 'vac_bcg')!.done).toBe(true);
    expect(b.find((e) => e.id === 'vac_bcg')!.done).toBe(false);
  });

  it('셋째(이미 태어난 아이)는 놓침·완료가 갈리고 첫째(태어날 아이)는 예정만 있다', () => {
    const seri = resolveAll(seeds, SERI, TODAY, {});
    const tori = resolveAll(seeds, TORI, TODAY, {});
    expect(seri.some((e) => e.status === 'overdue')).toBe(true);
    expect(tori.every((e) => e.status !== 'overdue')).toBe(true);
  });

  it('캘린더 파일은 아이마다 이름·UID가 다르다', () => {
    const a = makeProfile(TORI, {}, 'kidA');
    const b = makeProfile(DURI, {}, 'kidB');
    const icsA = buildICS(resolveAll(seeds, a, TODAY, {}), a, ['D-7']);
    const icsB = buildICS(resolveAll(seeds, b, TODAY, {}), b, ['D-7']);
    expect(icsA).toContain('가치육아 · 토리');
    expect(icsB).toContain('가치육아 · 두리');
    const uid = (ics: string) => (ics.match(/UID:[^\r\n]+/) ?? [''])[0];
    expect(uid(icsA)).not.toBe(uid(icsB));
    expect(uid(icsA)).toContain('20270202-kidA');
  });

  it('같은 생일(쌍둥이)이라도 아이 id가 다르면 UID가 겹치지 않는다', () => {
    const twinA = makeProfile({ ...TORI, nickname: '첫째' }, {}, 'kidA');
    const twinB = makeProfile({ ...TORI, nickname: '둘째' }, {}, 'kidB');
    const uid = (ics: string) => (ics.match(/UID:[^\r\n]+/) ?? [''])[0];
    const one = resolveAll(seeds, twinA, TODAY, {}).slice(0, 1);
    expect(uid(buildICS(one, twinA))).toContain('kidA');
    expect(uid(buildICS(one, twinB))).toContain('kidB');
    expect(uid(buildICS(one, twinA))).not.toBe(uid(buildICS(one, twinB)));
  });

  it('캘린더 파일 이름에 아이 이름이 들어간다', () => {
    expect(icsFilename('토리', '2026-11-30')).toBe('가치육아_토리_육아일정_20261130.ics');
    expect(icsFilename('', '2026-11-30')).toBe('가치육아_우리 아이_육아일정_20261130.ics');
    expect(icsFilename('두/리', '2026-11-30')).toBe('가치육아_두리_육아일정_20261130.ics');
  });
});

describe('v7 · 화면 연결', () => {
  it('홈·타임라인·캘린더 모두 상단 아이 전환기를 둔다', () => {
    for (const src of [homeSrc, timelineSrc, calendarSrc]) {
      expect(src).toContain("import ChildSwitcher from '../components/ChildSwitcher'");
      expect(src).toContain('<ChildSwitcher');
    }
  });

  it('전환기는 첫째·둘째·셋째 이름표와 아이 추가 진입을 그린다', () => {
    expect(switcherSrc).toContain('childLabel(i)');
    expect(switcherSrc).toContain('/settings?add=1');
    expect(switcherSrc).toContain('role="tablist"');
    expect(switcherSrc).toContain('selectChild(kid.id)');
  });

  it('설정 아이 정보 탭은 아이 목록·추가·수정·삭제를 모두 제공한다', () => {
    expect(settingsSrc).toContain('등록한 아이');
    expect(settingsSrc).toContain('nextOrderLabel(kids.length)');
    expect(settingsSrc).toContain('addChild(payload)');
    expect(settingsSrc).toContain('updateChild(editing.id, payload)');
    expect(settingsSrc).toContain('removeChild(id)');
    expect(settingsSrc).toContain('아이가 한 명뿐일 때는 삭제할 수 없어요');
  });

  it('정보 탭 최근 변경에 다자녀를 적는다', () => {
    expect(aboutSrc).toContain('첫째·둘째·셋째까지 여러 아이 등록');
  });

  it('서비스워커 캐시 키가 v7 이후 버전으로 올라가 있다', () => {
    // v7에서 만든 v7 키는 v8(시기별 성장 스토리텔링), v9(3D 캐릭터), v9.1(아이 정보 수정)에서 다시 올렸다.
    expect(swSrc).toMatch(/const CACHE = 'gachi-baby-v(7|8|9|9\.1|9\.2|9\.3|9\.4|9\.5|9\.6|9\.7|9\.7\.1|9\.7\.2|9\.7\.3|10|10\.1|10\.2|10\.3|10\.4|10\.5)-2026-/);
  });
});
