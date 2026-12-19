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
