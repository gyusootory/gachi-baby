import { beforeAll, describe, expect, it } from 'vitest';
import { Naming as N, loadCore, type Surname } from '../src/lib/naming';
import { NAMES, NG } from '../src/lib/naming/names';
import {
  GEN,
  buildPool,
  condOk,
  familyFit,
  feelOf,
  readBirth,
  readParents,
  reading,
  sajuOf,
  voteLink,
  isErr,
} from '../src/lib/naming/logic';
import namingSrc from '../src/pages/Naming.tsx?raw';
import luckySrc from '../src/pages/LuckyDay.tsx?raw';
import storeSrc from '../src/lib/store.tsx?raw';
import indexHtml from '../index.html?raw';
import swSrc from '../public/sw.js?raw';
import modulesCss from '../src/styles/modules.css?raw';

let surnames: Surname[] = [];
const kim = () => surnames.find((s) => s.ko === '김' && s.hanja === '金')!;
beforeAll(async () => {
  surnames = await loadCore();
});

describe('v10.1 가치작명소 최신본 기능 이식', () => {
  it('4개 탭: 이름 추천 · 한자 찾기 · 이름 비교 · 저장', () => {
    for (const t of ['이름 추천', '한자 찾기', '이름 비교', '저장']) expect(namingSrc).toContain(`'${t}'`);
  });
  it('무관 성별 이름 목록과 새 이름 조합(GEN)', () => {
    expect(NAMES.U.length).toBe(new Set([...NAMES.M, ...NAMES.F]).size);
    expect(GEN.M.length).toBeGreaterThan(300);
    expect(GEN.F.length).toBeGreaterThan(250);
    for (const n of GEN.M) expect(NAMES.M.includes(n) || NG.has(n)).toBe(false);
  });
  it('이름 분위기 6가지 (칩 예시와 같음)', () => {
    expect([feelOf('서아'), feelOf('지우'), feelOf('서윤'), feelOf('도윤'), feelOf('하율'), feelOf('준혁')]).toEqual([
      'light',
      'lively',
      'cozy',
      'neat',
      'flow',
      'firm',
    ]);
    expect(condOk({ first: '서', last: '', style: 'pop', feels: ['cozy'] }, '서윤')).toBe(true);
    expect(condOk({ first: '서', last: '', style: 'pop', feels: ['cozy'] }, '하윤')).toBe(false);
  });
  it('음력·윤달 생일을 양력으로 바꿔 사주를 계산', () => {
    const solar = sajuOf(readBirth({ date: '2025-12-12', cal: 'solar', time: '', unknown: true, correct: true }))!;
    const lunar = sajuOf(readBirth({ date: '2025-10-23', cal: 'lunar', time: '', unknown: true, correct: true }))!;
    expect(lunar.input).toEqual(solar.input);
    expect(isErr(readBirth({ date: '2026-02-30', cal: 'solar', time: '', unknown: true, correct: true }))).toBe(true);
    expect(isErr(readBirth({ date: '2026-03-01', cal: 'leap', time: '', unknown: true, correct: true }))).toBe(true);
  });
  it('이름 추천 상위 5개가 원본 가치작명소와 같다 (김金 · 남 · 2026.3.21)', () => {
    const sj = sajuOf(readBirth({ date: '2026-03-21', cal: 'solar', time: '', unknown: false, correct: true }))!;
    const { pool } = buildPool({ sur: kim(), gender: 'M', sj, cond: { first: '', last: '', style: 'pop', feels: [] }, allowOne: false, hang: null, parents: [] });
    expect(pool.slice(0, 5).map((x) => x.hangul + x.given.map((g) => g.ch).join(''))).toEqual(['로운露澐', '태영泰永', '태연泰演', '동현東泫', '동하東河']);
  });
  it('항렬자: 끝 글자 俊이 모든 후보에 고정', () => {
    const sj = sajuOf(readBirth({ date: '2026-05-05', cal: 'solar', time: '13:05', unknown: false, correct: true }))!;
    const { pool } = buildPool({ sur: kim(), gender: 'M', sj, cond: { first: '', last: '', style: 'pop', feels: [] }, allowOne: false, hang: { eum: '준', ch: '俊', pos: 1 }, parents: [] });
    expect(pool.length).toBeGreaterThan(5);
    for (const x of pool) expect(x.given[1].ch).toBe('俊');
  });
  it('부모 사주: 조화 점수 −4~+4 · 하나도 안 넣으면 안내', () => {
    const r = readParents(true, { date: '1990-03-21', time: '', cal: 'solar' }, { date: '', time: '', cal: 'solar' });
    expect(r.parents.map((p) => p.who)).toEqual(['아빠']);
    const f = familyFit(['水', '木'], r.parents)!;
    expect(f.adj).toBeGreaterThanOrEqual(-4);
    expect(f.adj).toBeLessThanOrEqual(4);
    expect(readParents(true, { date: '', time: '', cal: 'solar' }, { date: '', time: '', cal: 'solar' }).error).toMatch(/한 분 이상/);
  });
  it('풀이 문장: 한 줄 요약 + 사주 보완·소리 흐름·아쉬운 점', () => {
    const sj = sajuOf(readBirth({ date: '2026-03-21', cal: 'solar', time: '', unknown: true, correct: true }))!;
    const x = N.rankHanja(kim(), ['서', '윤'], sj, null, true)[0];
    const rd = reading(x.given, x.ev, sj);
    expect(rd.head).toMatch(/이름$/);
    expect(rd.saju).toMatch(/기운/);
    expect(rd.sound).toMatch(/→/);
    expect(rd.flaw.length).toBeGreaterThan(5);
  });
  it('가족 투표 링크: 가치작명소 투표 화면 · 생년월일 없음', () => {
    const { id, url } = voteLink([
      { surKo: '김', surHz: '金', hz: '瑞允', ko: '서윤', score: 90, need: '水木', avoid: '' },
      { surKo: '김', surHz: '金', hz: '河潤', ko: '하윤', score: 88, need: '水木', avoid: '' },
    ]);
    expect(id).toMatch(/^[a-z0-9]{10}$/);
    expect(url.startsWith('https://gachi-naming.web.app/?vote=')).toBe(true);
    const d = new URL(url).searchParams.get('d')!;
    const json = new TextDecoder().decode(Uint8Array.from(atob(d.replace(/-/g, '+').replace(/_/g, '/')), (c) => c.charCodeAt(0)));
    expect(JSON.parse(json)[0]).toEqual(['김', '金', '瑞允', '서윤', 90, '水木', '']);
    expect(json).not.toMatch(/20\d\d/);
  });
});

describe('v10.1 화면 개선', () => {
  it('아이폰에서 넘치던 시각 입력(type=time)을 시·분 셀렉트로 바꿨다', () => {
    expect(luckySrc).not.toContain('type="time"');
    expect(namingSrc).not.toContain('type="time"');
    expect(luckySrc).toContain('<TimeSelect');
    expect(modulesCss).toContain('grid-template-columns: minmax(0, 1fr) minmax(0, 1fr);');
  });
  it('기본 테마는 라이트 · 예전 기기 설정(시스템) 기본값은 라이트로 한 번 옮김', () => {
    expect(storeSrc).toContain("theme: 'light',");
    expect(storeSrc).toContain('?.themeV !== 2');
    expect(indexHtml).toContain("if (p.themeV !== 2 && theme === 'system') theme = 'light';");
  });
  it('캐시 키 v10.1', () => {
    expect(swSrc).toMatch(/const CACHE = 'gachi-baby-v10\.[1234]-2026-12-18';/);
  });
});
