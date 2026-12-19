import type { SajuLite, Surname } from '../../lib/naming';
import { copyText, shareWith } from '../../lib/share';
import { track } from '../../lib/analytics';
import type { CardItem } from './NameCard';
import { toSaved, type From, type SavedApi } from './saved';

export const APP_LINK = 'https://gachi-baby.web.app/naming';

/** 이름 카드의 ♡ 저장 · 공유 · 이름 복사 — 사용 횟수만 익명으로 센다(이름·한자·점수는 보내지 않음) */
export function makeActions(api: SavedApi, toast: (m: string) => void) {
  const share = async (text: string) => {
    track('module_use', { name: 'naming', mode: 'share' });
    const r = await shareWith({ title: '가치육아 아기 작명', text: `${text}\n\n가치육아에서 직접 지어 보세요 ▶`, url: APP_LINK });
    if (r === 'copied') toast('복사했어요! 카톡에 붙여넣기 하세요');
    if (r === 'failed') toast('공유를 열지 못했어요');
  };
  const copy = async (text: string) => {
    track('module_use', { name: 'naming', mode: 'copy' });
    toast((await copyText(text)) ? '이름을 복사했어요' : '복사하지 못했어요');
  };
  return {
    share,
    copy,
    props(sur: Surname, item: CardItem, sj: SajuLite | null, from: From) {
      const hz = sur.hanja + item.given.map((g) => g.ch).join('');
      const ko = sur.ko + item.given.map((g) => g.ko).join('');
      return {
        saved: api.has(hz),
        onSave: () => {
          const added = api.toggle(toSaved(sur, item.given, item.ev, sj, from, item.fam));
          track('module_use', { name: 'naming', mode: added ? 'save' : 'unsave' });
          toast(added ? '저장했어요 · 저장 탭에서 모아 볼 수 있어요' : '저장을 해제했어요');
        },
        onShare: () => share(toSaved(sur, item.given, item.ev, sj, from).share),
        onCopy: () => copy(`${ko} ${hz}`),
      };
    },
  };
}
export type CardActions = ReturnType<typeof makeActions>;
