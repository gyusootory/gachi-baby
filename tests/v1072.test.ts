import { describe, expect, it } from 'vitest';
import { DONE_LEAVE_MS, DONE_SHIFT_MS, bumpDone, flyToDone, reduceMotion } from '../src/lib/doneMotion';
import css from '../src/styles/babytrend.css?raw';
import home from '../src/pages/Home.tsx?raw';

describe('v10.7.2 홈 완료 체크 움직임', () => {
  it('브라우저가 아닐 때도 터지지 않는다', () => {
    expect(reduceMotion()).toBe(false);
    expect(() => flyToDone(null, null)).not.toThrow();
    expect(() => bumpDone(null)).not.toThrow();
  });
  it('CSS 애니메이션 시간과 코드 시간이 같다', () => {
    expect(css).toContain(`card-done-out ${DONE_LEAVE_MS}ms`);
    expect(css).toContain(`card-shift-up ${DONE_SHIFT_MS}ms`);
  });
  it('움직임 줄이기 설정에서는 애니메이션을 끈다', () => {
    expect(css).toMatch(/prefers-reduced-motion: reduce\)\s*\{\s*\.top-card\.is-leaving/);
  });
  it('홈 카드 체크는 바로 지우지 않고 completeTop을 거친다', () => {
    expect(home).toContain('onToggleCheck={(btn) => completeTop(e, btn, i)}');
    expect(home).toContain('ref={doneLinkRef}');
  });
});

import { EMPTY_FORM, payloadOf } from '../src/lib/childForm';
import { normalizeChild } from '../src/lib/children';
import fields from '../src/components/ChildFormFields.tsx?raw';
import onboarding from '../src/pages/Onboarding.tsx?raw';

describe('v10.7.2 출생 주수는 이미 태어난 아기만', () => {
  it('입력 칸은 생년월일(태어난 아기)일 때만 보인다', () => {
    expect(fields).toContain('{!form.isDueDate && (');
    expect(onboarding).toContain("{mode === 'birth' && (");
  });
  it('출생예정일이면 주수를 골라 두었어도 40주(교정 없음)로 저장한다', () => {
    const due = payloadOf({ ...EMPTY_FORM, birthDate: '2027-03-01', isDueDate: true, gestWeeks: '32' });
    expect(due.gestWeeks).toBe(40);
    const born = payloadOf({ ...EMPTY_FORM, birthDate: '2026-10-01', isDueDate: false, gestWeeks: '32' });
    expect(born.gestWeeks).toBe(32);
  });
  it('예전에 예정일 아기에 넣어 둔 주수는 읽을 때 40주로 본다', () => {
    expect(normalizeChild({ birthDate: '2027-03-01', isDueDate: true, dueDate: '2027-03-01', gestWeeks: 30 })?.gestWeeks).toBe(40);
    expect(normalizeChild({ birthDate: '2026-10-01', isDueDate: false, gestWeeks: 30 })?.gestWeeks).toBe(30);
  });
});
