import { describe, expect, it } from 'vitest';
import events from '../data/events.json';
import type { Cat, Child, EventSeed, Phase, ResolvedEvent } from '../src/types';
import { resolveAll, filterByPhase, phaseOf } from '../src/lib/engine';
import { dayItems } from '../src/lib/calendar';
import { CAT_COLOR, CAT_LABEL, CAT_ORDER, asOfLabel, timingText } from '../src/lib/format';
import {
  SHARE_TEXT,
  SHARE_TITLE,
  SHARE_URL,
  shareApp,
  shareClipboardText,
  sharePayload,
  shareToastMessage,
} from '../src/lib/share';

const seeds = events as EventSeed[];
const TORI: Child = { nickname: '토리', birthDate: '2027-02-02', isDueDate: false };
const TODAY = '2026-11-30';
const resolved: ResolvedEvent[] = resolveAll(seeds, TORI, TODAY, {});

/** v6에서 카드 아래 작은 글씨 앞에 붙는 라벨 */
const TIMING_LABELS = [
  '신청 기한',
  '신청 시기',
  '신청·사용 기한',
  '처리 시기',
  '접종 시기',
  '검진 시기',
  '발달 시기',
  '이용 시기',
  '권장 시기',
  '대상 시기',
  '참고 시기',
];

describe('v6 · 카드 시기 라벨 (요구 2)', () => {
  it('86개 일정 모두 시기 라벨을 갖고, 정해진 표현만 쓴다', () => {
    expect(seeds).toHaveLength(86);
    for (const s of seeds) {
      expect(s.timingLabel, s.id).toBeTruthy();
      expect(TIMING_LABELS, s.id).toContain(s.timingLabel);
      expect(s.ageLabel, s.id).toBeTruthy();
    }
  });

  it('표시 형식은 "라벨 · 시기"', () => {
    expect(timingText({ timingLabel: '신청 기한', ageLabel: '출생 후 1개월 이내' })).toBe(
      '신청 기한 · 출생 후 1개월 이내'
    );
    expect(timingText({ timingLabel: '권장 시기', ageLabel: '출산 전후' })).toBe('권장 시기 · 출산 전후');
    expect(timingText({ timingLabel: '대상 시기', ageLabel: '출생신고와 동시' })).toBe(
      '대상 시기 · 출생신고와 동시'
    );
    // 라벨이 없는 예전 데이터도 시기만 보여준다
    expect(timingText({ ageLabel: '출생 후 1개월' })).toBe('출생 후 1개월');
    expect(timingText({})).toBe('');
  });

  it('브리프의 세 예시가 실제 데이터와 일치한다', () => {
    const byId = new Map(seeds.map((s) => [s.id, s]));
    expect(timingText(byId.get('admin_birth_report')!)).toBe('신청 기한 · 출생 후 1개월 이내');
    expect(timingText(byId.get('admin_parental_leave')!)).toBe('권장 시기 · 출산 전후');
    expect(timingText(byId.get('admin_happybirth')!)).toBe('대상 시기 · 출생신고와 동시');
  });

  it('접종은 접종 시기, 검진은 검진 시기, 발달은 발달 시기로 붙는다', () => {
    for (const s of seeds) {
      if (s.kind === 'vaccine') expect(s.timingLabel).toBe('접종 시기');
      if (s.kind === 'checkup') expect(s.timingLabel).toBe('검진 시기');
      if (s.kind === 'milestone') expect(s.timingLabel).toBe('발달 시기');
    }
  });
});

describe('v6 · 카테고리 색 (요구 5)', () => {
  it('4개 카테고리가 서로 다른 토스풍 색을 쓴다', () => {
    const colors = CAT_ORDER.map((c) => CAT_COLOR[c]);
    expect(new Set(colors).size).toBe(4);
    expect(CAT_COLOR.ADM).toBe('#5F8394'); // v10: 베이비트렌드 팔레트
    expect(CAT_COLOR.BEN).toBe('#72926A');
    expect(CAT_COLOR.HEA).toBe('#C4603F');
    expect(CAT_COLOR.CAR).toBe('#A8813F');
  });

  it('모든 일정이 4개 카테고리 중 하나에 속하고 이름이 있다', () => {
    for (const s of seeds) {
      expect(CAT_ORDER).toContain(s.cat as Cat);
      expect(CAT_LABEL[s.cat]).toBeTruthy();
    }
  });
});

describe('v6 · 캘린더 2중 필터 (요구 6)', () => {
  const combos: { status: Phase | 'all'; cat: 'ALL' | Cat }[] = [
    { status: 'all', cat: 'ALL' },
    { status: 'planned', cat: 'ALL' },
    { status: 'missed', cat: 'ALL' },
    { status: 'done', cat: 'ALL' },
    { status: 'all', cat: 'HEA' },
    { status: 'planned', cat: 'BEN' },
    { status: 'missed', cat: 'ADM' },
    { status: 'done', cat: 'CAR' },
  ];

  function apply(status: Phase | 'all', cat: 'ALL' | Cat) {
    const inCat = cat === 'ALL' ? resolved : resolved.filter((e) => e.cat === cat);
    return filterByPhase(inCat, status);
  }

  it('상태·카테고리를 조합해도 결과가 각 필터의 교집합이다', () => {
    for (const { status, cat } of combos) {
      const out = apply(status, cat);
      for (const e of out) {
        if (status !== 'all') expect(phaseOf(e)).toBe(status);
        if (cat !== 'ALL') expect(e.cat).toBe(cat);
      }
      const expected =
        resolved.filter(
          (e) => (status === 'all' || phaseOf(e) === status) && (cat === 'ALL' || e.cat === cat)
        ).length;
      expect(out.length).toBe(expected);
    }
  });

  it('오늘 기준 예정 + 놓침 = 완료를 뺀 전체', () => {
    const planned = apply('planned', 'ALL').length;
    const missed = apply('missed', 'ALL').length;
    const done = apply('done', 'ALL').length;
    expect(planned + missed + done).toBe(resolved.length);
    // 토리 출생 전(2026-11-30)에는 아직 완료가 없다
    expect(done).toBe(0);
    expect(planned).toBe(resolved.length);
  });

  it('출생 뒤 시점에서는 놓침·완료가 갈리고, 세 상태 합은 그대로 전체다', () => {
    const later = resolveAll(seeds, TORI, '2027-06-01', { vac_bcg: 1, chk_1: 1 });
    const picked = filterByPhase(later, 'missed');
    const done = filterByPhase(later, 'done');
    const planned = filterByPhase(later, 'planned');
    expect(done.map((e) => e.id).sort()).toEqual(['chk_1', 'vac_bcg']);
    expect(picked.length).toBeGreaterThan(0);
    expect(picked.length + done.length + planned.length).toBe(later.length);
    // 놓친 일은 모두 기한이 지난 미완료 일정이다
    for (const e of picked) expect(e.status).toBe('overdue');
  });

  it('필터한 일정만 날짜별 목록에 들어간다 (카테고리 예: 건강·접종)', () => {
    const health = apply('all', 'HEA');
    const day = resolved.find((e) => e.cat === 'HEA')!.fromISO;
    const items = dayItems(health, day);
    expect(items.length).toBeGreaterThan(0);
    for (const it of items) expect(it.event.cat).toBe('HEA');
    const all = dayItems(resolved, day);
    expect(all.length).toBeGreaterThanOrEqual(items.length);
  });
});

describe('v6 · 앱 공유하기 (요구 1)', () => {
  it('공유 문구·제목·주소가 정해진 값이다', () => {
    expect(SHARE_TITLE).toBe('가치육아');
    expect(SHARE_URL).toBe('https://gachi-baby.web.app');
    expect(SHARE_TEXT).toContain('임신부터 7세까지');
    expect(SHARE_TEXT).toContain('지원금 신청, 건강/접종');
    expect(sharePayload()).toEqual({ title: SHARE_TITLE, text: SHARE_TEXT, url: SHARE_URL });
  });

  it('클립보드로 넘길 때는 문구와 주소를 함께 담는다', () => {
    expect(shareClipboardText()).toBe(`${SHARE_TEXT}\n${SHARE_URL}`);
  });

  it('네이티브 공유가 없으면 복사로 대신하고 false면 실패로 알린다', async () => {
    // node 환경에는 navigator.share가 없다 → 복사 경로
    const copied = await shareApp({ copy: async () => true });
    expect(copied).toBe('copied');
    const failed = await shareApp({ copy: async () => false });
    expect(failed).toBe('failed');
  });

  it('결과별 안내 문구 — 사용자가 공유를 닫으면 조용히 넘어간다', () => {
    expect(shareToastMessage('cancelled')).toBeNull();
    expect(shareToastMessage('shared')).toBeNull();
    expect(shareToastMessage('copied')).toContain('링크를 복사했어요');
    expect(shareToastMessage('failed')).toContain('gachi-baby.web.app');
  });
});

describe('v6 · 출처 영역 간소화 (요구 3)', () => {
  it('기준 시점은 "2026년 11월 기준" 꼴로 표기한다', () => {
    expect(asOfLabel('2026-11-29')).toBe('2026년 11월 기준');
    expect(asOfLabel('2026-10-15')).toBe('2026년 10월 기준');
  });

  it('모든 일정의 출처 링크가 있다 (링크 없는 항목은 기준 시점만)', () => {
    for (const e of resolved) {
      expect(e.src.length).toBeGreaterThan(0);
      expect(e.url).toMatch(/^https:\/\//);
      expect(asOfLabel(e.verifiedAt)).toMatch(/^\d{4}년 \d{1,2}월 기준$/);
    }
  });
});
