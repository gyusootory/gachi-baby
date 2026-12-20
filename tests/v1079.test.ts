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
    expect(sw).toContain("const CACHE = 'gachi-baby-v10.7.9-2026-12-20';");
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
