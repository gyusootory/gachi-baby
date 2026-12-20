/**
 * v10.7.2 — 홈 '지금 당장 할 일'에서 완료 체크했을 때의 움직임.
 * 카드가 갑자기 사라지지 않고 ① 완료 모양으로 바뀌고 ② 옆으로 빠지며
 * ③ 체크 표시가 위쪽 '완료' 칸으로 날아가 ④ 완료 숫자가 톡 튄다.
 * 움직임 줄이기 설정을 켠 기기에서는 모두 건너뛴다.
 */

/** 카드가 완료 모양을 보여 주고 빠지는 데 걸리는 시간(ms) — CSS card-done-out과 같다 */
export const DONE_LEAVE_MS = 720;
/** 아래 카드가 빈자리로 올라오는 시간(ms) — CSS card-shift-up과 같다 */
export const DONE_SHIFT_MS = 320;

export function reduceMotion(): boolean {
  try {
    return typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  } catch {
    return false;
  }
}

const center = (el: Element) => {
  const r = el.getBoundingClientRect();
  return { x: r.left + r.width / 2, y: r.top + r.height / 2 };
};

/** 체크 버튼 자리에서 '완료' 칸으로 초록 체크 표시가 날아간다 */
export function flyToDone(from: Element | null | undefined, to: Element | null | undefined): void {
  if (!from || !to || reduceMotion()) return;
  const a = center(from);
  const b = center(to);
  const dot = document.createElement('span');
  dot.className = 'done-fly';
  dot.setAttribute('aria-hidden', 'true');
  dot.innerHTML =
    '<svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="3.2" stroke-linecap="round" stroke-linejoin="round"><path d="M20 6 9 17l-5-5"/></svg>';
  dot.style.left = `${a.x}px`;
  dot.style.top = `${a.y}px`;
  document.body.appendChild(dot);
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  if (typeof dot.animate !== 'function') {
    dot.remove();
    return;
  }
  const anim = dot.animate(
    [
      { transform: 'translate(-50%, -50%) scale(0.6)', opacity: 0 },
      { transform: 'translate(-50%, -50%) scale(1.15)', opacity: 1, offset: 0.15 },
      // 살짝 위로 휘었다가 '완료' 칸으로 내려앉는다
      { transform: `translate(calc(-50% + ${dx * 0.55}px), calc(-50% + ${dy * 0.55 - 40}px)) scale(1)`, opacity: 1, offset: 0.6 },
      { transform: `translate(calc(-50% + ${dx}px), calc(-50% + ${dy}px)) scale(0.5)`, opacity: 0.2 },
    ],
    { duration: 650, delay: 200, easing: 'cubic-bezier(.45,0,.25,1)', fill: 'both' }
  );
  const done = () => dot.remove();
  anim.onfinish = done;
  anim.oncancel = done;
}

/** '완료' 칸 숫자가 톡 튀며 초록으로 반짝인다 */
export function bumpDone(el: Element | null | undefined): void {
  if (!el || reduceMotion() || typeof (el as HTMLElement).animate !== 'function') return;
  (el as HTMLElement).animate(
    [
      { transform: 'scale(1)' },
      { transform: 'scale(1.12)', boxShadow: '0 0 0 4px rgba(46, 160, 110, 0.22)', offset: 0.35 },
      { transform: 'scale(1)' },
    ],
    { duration: 480, easing: 'cubic-bezier(.3,1.4,.5,1)' }
  );
}
