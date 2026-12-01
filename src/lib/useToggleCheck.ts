import { useApp } from './store';
import { useToast } from './toast';
import { track } from './analytics';

/**
 * 완료 체크 한 번 — 홈·타임라인·캘린더·상세 시트가 같은 문구로 토글한다.
 * 누른 카드의 제목을 그대로 넣어, 여러 아이의 기록이 섞이지 않게 지금 아이에만 저장한다.
 */
export function useToggleCheck() {
  const { setCheck } = useApp();
  const toast = useToast();
  return (event: { id: string; title: string; done: boolean }) => {
    setCheck(event.id, !event.done);
    track(event.done ? 'uncheck' : 'check', { id: event.id });
    toast(event.done ? '완료를 취소했어요' : `${event.title} 완료로 표시했어요`);
  };
}
