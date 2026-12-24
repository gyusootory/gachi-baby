import { describe, expect, it } from 'vitest';
import type { Child } from '../src/types';
import sw from '../public/sw.js?raw';
import settings from '../src/pages/Settings.tsx?raw';
import editSheet from '../src/components/ChildEditSheet.tsx?raw';
import { formOf, payloadOf, sameChildInfo } from '../src/lib/childForm';
import { resolveAll, rankNow } from '../src/lib/engine';
import events from '../data/events.json';
import type { EventSeed } from '../src/types';

/** v10.7.9 — 출산예정일·생년월일을 바꾸면 저장 버튼 없이 바로 일정이 바뀐다. */

describe('v10.7.9 서비스워커', () => {
  it('서비스워커 캐시 키를 올렸다', () => {
    expect(sw).toContain("const CACHE = 'gachi-baby-v10.7.10-2026-12-24';");
  });
});

describe('v10.7.9 출산예정일 바꾸면 바로 일정 반영', () => {
  it('설정 수정 화면과 홈의 아이 정보 시트 모두 바로 저장한다', () => {
    expect(settings).toContain("useLiveChildSave(editing?.mode === 'edit' ? editing.id : null, form)");
    expect(editSheet).toContain('useLiveChildSave(child.id, form)');
  });

  it('바뀐 게 없으면 다시 쓰지 않고, 날짜가 바뀌면 다르다고 본다', () => {
    const due: Child = { nickname: '토리', birthDate: '2027-07-31', isDueDate: true, dueDate: '2027-07-31', gestWeeks: 40, region: '남양주시', birthOrder: 1, gender: 'unknown' };
    expect(sameChildInfo(due, payloadOf(formOf(due)))).toBe(true);
    expect(sameChildInfo(due, payloadOf({ ...formOf(due), birthDate: '2027-02-07' }))).toBe(false);
  });

  it('예정일을 바꾸면 맨 위 할 일도 그 주차에 맞게 바뀐다(8주 → 33주)', () => {
    const seeds = events as EventSeed[];
    const mk = (d: string): Child => ({ nickname: '토리', birthDate: d, isDueDate: true, dueDate: d, gestWeeks: 40, birthOrder: 1, gender: 'unknown' });
    const top = (d: string) => rankNow(resolveAll(seeds, mk(d), '2026-12-20', {})).slice(0, 3).map((e) => e.id);
    expect(top('2027-07-31')).not.toEqual(top('2027-02-07'));
    expect(top('2027-02-07')).toContain('pre_tdap');
  });
});

describe('v10.7.9 민간·선택 준비 항목', () => {
  const seeds = events as EventSeed[];
  const mk = (d: string, isDueDate = true): Child => ({ nickname: '토리', birthDate: d, isDueDate, dueDate: isDueDate ? d : null, gestWeeks: 40, birthOrder: 1, gender: 'unknown' });
  const opt = seeds.filter((s) => s.optional);

  it('5개, 모두 출처가 있고 금액은 넣지 않는다', () => {
    expect(opt.map((s) => s.id).sort()).toEqual(
      ['opt_birth_prep', 'opt_cord_blood', 'opt_fetal_ins_register', 'opt_fetal_insurance', 'opt_postnatal_center'].sort()
    );
    for (const s of opt) {
      expect(s.src.length, s.id).toBeGreaterThan(0);
      expect(s.amount, s.id).toBeUndefined();
    }
  });

  it('태아보험은 임신 6주부터 22주 끝까지, 1차 기형아 검사(11주)보다 먼저 시작한다', () => {
    const s = seeds.find((x) => x.id === 'opt_fetal_insurance')!;
    expect(s.window.from.d).toBe((6 - 40) * 7);
    expect(s.window.to.d).toBe((22 - 40) * 7 + 6);
    const nt = seeds.find((x) => x.id === 'pre_nt')!;
    expect(s.window.from.d!).toBeLessThan(nt.window.from.d!);
    expect(s.note).toContain('22주');
  });

  it('출산가방·카시트는 36주 전에 끝나고, 조리원은 8~16주', () => {
    expect(seeds.find((x) => x.id === 'opt_birth_prep')!.window.to.d).toBe((35 - 40) * 7 + 6);
    const c = seeds.find((x) => x.id === 'opt_postnatal_center')!;
    expect([c.window.from.d, c.window.to.d]).toEqual([(8 - 40) * 7, (16 - 40) * 7 + 6]);
  });

  it('시기가 지나도 놓침으로 세지 않는다(태어난 아이의 자녀 등재 포함)', () => {
    const born = resolveAll(seeds, mk('2026-06-01', false), '2026-12-22', {});
    expect(born.find((e) => e.id === 'opt_fetal_ins_register')).toBeUndefined();
    const newborn = resolveAll(seeds, mk('2026-12-10', false), '2026-12-22', {});
    expect(newborn.find((e) => e.id === 'opt_fetal_ins_register')?.status).toMatch(/open|closing/);
    const late = resolveAll(seeds, mk('2027-02-07'), '2026-12-22', {});
    expect(late.find((e) => e.id === 'opt_fetal_insurance')).toBeUndefined();
  });

  it('급한 정도가 같으면 공식 일정이 먼저 — 8주 위 3개는 모두 공식, 33주는 백일해가 출산가방보다 위', () => {
    const top8 = rankNow(resolveAll(seeds, mk('2027-07-31'), '2026-12-20', {})).slice(0, 3);
    expect(top8.every((e) => !e.optional)).toBe(true);
    const r33 = rankNow(resolveAll(seeds, mk('2027-02-07'), '2026-12-20', {})).map((e) => e.id);
    expect(r33.indexOf('pre_tdap')).toBeLessThan(r33.indexOf('opt_birth_prep'));
  });
});

describe('v10.7.10 일정 상세 공유', () => {
  it('공유 글에는 일정 정보·공식 링크만 있고, 우리 아이 날짜·이름은 없다', async () => {
    const { eventShareText } = await import('../src/lib/share');
    const ev = (events as EventSeed[]).find((e) => e.id === 'pre_voucher')!;
    const text = eventShareText({ ...ev, fromISO: '2026-05-31', toISO: '2027-01-31', nickname: '토리' } as never);
    expect(text).toContain('[가치육아] 임신·출산 진료비 바우처 신청');
    expect(text).toContain('받을 수 있어요: 100만원');
    expect(text).toContain(`공식 안내: ${ev.url}`);
    expect(text).not.toMatch(/2026|2027|토리|D-\d/);
  });

  it('선택 항목은 (선택) 표시, 상세 화면 닫기 옆에 공유 버튼', async () => {
    const { eventShareText } = await import('../src/lib/share');
    const ev = (events as EventSeed[]).find((e) => e.id === 'opt_fetal_insurance')!;
    expect(eventShareText(ev).split('\n')[0]).toBe('[가치육아] 태아보험(어린이보험) 알아보기·가입 (선택)');
    const detail = (await import('../src/components/EventDetailModal.tsx?raw')).default;
    expect(detail).toContain('aria-label={`${event.title} 공유하기`}');
    expect(detail).toContain("track('event_share'");
  });
});

describe('v10.7.10 공유 링크 — 탭은 그 탭 첫 화면, 일정은 그 일정 상세', () => {
  it('탭 공유 주소', async () => {
    const { pageShareUrl, eventShareUrl, eventShareText } = await import('../src/lib/share');
    expect(pageShareUrl('/home')).toBe('https://gachi-baby.web.app/home');
    expect(pageShareUrl('/naming')).toBe('https://gachi-baby.web.app/naming');
    expect(pageShareUrl('/lucky-day')).toBe('https://gachi-baby.web.app/lucky-day');
    expect(pageShareUrl('/calendar')).toBe('https://gachi-baby.web.app/calendar');
    expect(pageShareUrl('/settings')).toBe('https://gachi-baby.web.app');
    expect(pageShareUrl()).toBe('https://gachi-baby.web.app');
    expect(eventShareUrl('pre_voucher')).toBe('https://gachi-baby.web.app/event/pre_voucher');
    const ev = (events as EventSeed[]).find((e) => e.id === 'pre_voucher')!;
    expect(eventShareText(ev)).toContain('가치육아에서 자세히 보기');
  });

  it('/event/:id 경로·홈 ?e= 열기·상세 공유 주소가 연결돼 있다', async () => {
    const app = (await import('../src/App.tsx?raw')).default;
    const home = (await import('../src/pages/Home.tsx?raw')).default;
    const detail = (await import('../src/components/EventDetailModal.tsx?raw')).default;
    const bar = (await import('../src/components/AppbarActions.tsx?raw')).default;
    expect(app).toContain('<Route path="/event/:id" element={<EventShared />} />');
    expect(home).toContain("useState<string | null>(() => params.get('e'))");
    expect(detail).toContain('url: eventShareUrl(event.id)');
    expect(bar).toContain('shareApp({ pathname })');
  });
});
