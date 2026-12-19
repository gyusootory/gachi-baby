/**
 * 공지·운영 탭 — 공통 공지 입력 검증 · 데이터 기준 숫자 (순수 함수 · 테스트 대상)
 */
import eventsData from '../../data/events.json';

export const NOTICE_MODULES = ['baby', 'luckyday', 'naming'] as const;
export type NoticeModule = (typeof NOTICE_MODULES)[number];
export const MODULE_KO: Record<NoticeModule, string> = { baby: '가치육아', luckyday: '길일찾기', naming: '작명' };

export interface NoticeRow {
  id: number;
  created_at: string;
  title: string;
  body: string;
  enabled: boolean;
  modules: string[];
  starts_at: string | null;
  ends_at: string | null;
}
export interface NoticeInput {
  title: string;
  body: string;
  modules: string[];
  enabled: boolean;
  starts_at: string | null;
  ends_at: string | null;
}

/** 공지 입력 검증 — 오류 문구 하나 또는 null */
export function validateNotice(n: NoticeInput): string | null {
  const t = String(n.title ?? '').trim();
  if (t.length < 1 || t.length > 80) return '제목을 1~80자로 적어 주세요';
  if (String(n.body ?? '').length > 500) return '본문은 500자까지예요';
  if (!Array.isArray(n.modules) || !n.modules.length) return '대상 모듈을 하나 이상 골라 주세요';
  if (n.modules.some((m) => !(NOTICE_MODULES as readonly string[]).includes(m))) return '알 수 없는 대상 모듈이 있어요';
  if (n.starts_at && n.ends_at && Date.parse(n.starts_at) > Date.parse(n.ends_at)) return '시작이 종료보다 늦을 수 없어요';
  return null;
}
/** 저장용 본문 — 앞뒤 공백 정리, 빈 날짜는 null */
export function noticeBody(n: NoticeInput) {
  return {
    title: n.title.trim(),
    body: n.body.trim(),
    enabled: !!n.enabled,
    modules: NOTICE_MODULES.filter((m) => n.modules.includes(m)),
    starts_at: n.starts_at || null,
    ends_at: n.ends_at || null,
  };
}

/** 운영 탭 '데이터 기준' — 일정은 실제 데이터에서 세고, 나머지는 테스트(v107-admin)가 실제 값과 같은지 확인한다 */
export const DATA_BASIS = {
  events: (eventsData as unknown[]).length,
  facts: 41,
  characters: 83,
  hanjaCore: 575,
  hanjaExt: 6846,
  surnames: 115,
  version: 'v10.7',
  updated: '2026-12-19',
};
