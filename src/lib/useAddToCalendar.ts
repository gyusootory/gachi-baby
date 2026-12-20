import { useApp } from './store';
import { useToast } from './toast';
import { todayISO } from './date';
import { registerCalendar } from './register';

/**
 * v10.7.9 — 항목 하나만 기기 캘린더에 넣는다(완료 체크처럼 카드·행·상세마다 같은 동작).
 * 같은 항목을 다시 넣어도 캘린더 파일의 UID가 같아서 대부분의 캘린더 앱은 겹치지 않고 고쳐 쓴다.
 * 넣은 기록은 지금 아이에만 남는다(서버로 보내지 않음).
 */
export function useAddToCalendar() {
  const { child, prefs, calendarIds, markCalendar } = useApp();
  const toast = useToast();
  const add = (event: Parameters<typeof registerCalendar>[0][number]) => {
    if (!child) return;
    const again = Boolean(calendarIds[event.id]);
    registerCalendar([event], child, prefs.icsMoms ?? ['D-7', 'D-1'], todayISO());
    markCalendar([event.id]);
    toast(
      again
        ? `${event.title} 일정을 다시 준비했어요. 같은 일정이면 겹치지 않아요.`
        : `${event.title} 일정을 준비했어요. 열린 화면에서 ‘추가’만 누르면 끝이에요.`
    );
  };
  return { add, isAdded: (id: string) => Boolean(calendarIds[id]) };
}
