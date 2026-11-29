import type { Child, ResolvedEvent } from '../types';
import { diffDays } from './date';

export interface WidgetPayload {
  nickname: string;
  ageDays: number | null;
  updatedAt: string;
  top3: { title: string; dday: number; cat: string }[];
}

/** 위젯에 필요한 최소 정보만 담는다. 생년월일·이름 원본은 넣지 않는다. */
export function buildWidgetPayload(
  child: Child,
  top3: ResolvedEvent[],
  ageDays: number | null,
  today: string
): WidgetPayload {
  return {
    nickname: child.nickname || '우리 아이',
    ageDays,
    updatedAt: today,
    top3: top3.map((e) => ({
      title: e.title,
      // 예정된 일은 '시작까지' 남은 날을 쓴다 (홈 카드와 같은 기준)
      dday: e.status === 'upcoming' ? diffDays(today, e.fromISO) : e.daysLeft,
      cat: e.cat,
    })),
  };
}

export function buildScriptableCode(payload: WidgetPayload): string {
  const json = JSON.stringify(payload, null, 2);
  return `// 가치육아 위젯 — iOS Scriptable
// 1) App Store에서 Scriptable 설치 2) 새 스크립트에 이 코드 전체를 붙여넣기
// 3) 홈 화면 길게 누르기 → 위젯 추가 → Scriptable 선택
const DATA = ${json};

const w = new ListWidget();
w.setPadding(12, 12, 12, 12);
w.backgroundColor = new Color("#FFFFFF");

const head = w.addText("가치육아 · " + DATA.nickname);
head.font = Font.boldSystemFont(11);
head.textColor = new Color("#3182F6");

if (!DATA.top3.length) {
  const empty = w.addText("오늘 할 일이 없어요");
  empty.font = Font.systemFont(13);
  empty.textColor = new Color("#6B7684");
} else {
  for (const item of DATA.top3.slice(0, 3)) {
    const line = w.addText((item.dday > 0 ? "D-" + item.dday : item.dday === 0 ? "D-day" : "지남") + "  " + item.title);
    line.font = Font.systemFont(12);
    line.textColor = new Color(item.dday <= 3 ? "#F04438" : "#191F28");
    line.lineLimit = 1;
  }
}
w.url = "https://gachi-baby.web.app/home";
Script.setWidget(w);
Script.complete();
`;
}
