import { describe, expect, it } from 'vitest';
import type { Child } from '../src/types';
import { DEFAULT_REGION, EMPTY_FORM, REGIONS, formOf, payloadOf } from '../src/lib/childForm';
import homeSrc from '../src/pages/Home.tsx?raw';
import settingsSrc from '../src/pages/Settings.tsx?raw';
import editSheetSrc from '../src/components/ChildEditSheet.tsx?raw';
import formFieldsSrc from '../src/components/ChildFormFields.tsx?raw';
import swSrc from '../public/sw.js?raw';

/**
 * v9.1 · 홈 동그란 아기 아이콘 → 아이 정보 수정
 * - 동그란 아이콘을 누르면 지금 보고 있는 아이의 정보 수정 시트가 열리는가
 * - 바로 아래 시기 카드는 그대로 성장 스토리텔링 시트를 여는가
 * - 설정과 홈 시트가 같은 입력 칸·같은 저장 규칙을 쓰는가
 * - 저장 값이 예정일/생년월일·성별·순위를 잃지 않고 그대로 남는가
 */

const TORI: Child = {
  nickname: '토리',
  birthDate: '2027-02-02',
  isDueDate: true,
  dueDate: '2027-02-02',
  gestWeeks: 40,
  region: '남양주시',
  birthOrder: 1,
  gender: 'unknown',
};

const DURI: Child = {
  nickname: '두리',
  birthDate: '2024-05-10',
  isDueDate: false,
  dueDate: null,
  gestWeeks: 38,
  region: '서울특별시',
  birthOrder: 2,
  gender: 'girl',
};

describe('v9.1 · 아이 정보 폼 값', () => {
  it('예정일 아이를 그대로 읽고 다시 저장해도 값이 바뀌지 않는다', () => {
    const form = formOf(TORI);
    expect(form).toEqual({
      nickname: '토리',
      birthDate: '2027-02-02',
      isDueDate: true,
      gestWeeks: '40',
      region: '남양주시',
      birthOrder: 1,
      gender: 'unknown',
    });
    expect(payloadOf(form)).toMatchObject({
      nickname: '토리',
      birthDate: '2027-02-02',
      isDueDate: true,
      dueDate: '2027-02-02',
      gestWeeks: 40,
      region: '남양주시',
      birthOrder: 1,
      gender: 'unknown',
    });
  });

  it('태어난 아이는 dueDate를 비우고 성별·지역·순위를 그대로 지킨다', () => {
    const payload = payloadOf({ ...formOf(DURI), nickname: '  두리  ' });
    expect(payload.isDueDate).toBe(false);
    expect(payload.dueDate).toBeNull();
    expect(payload.nickname).toBe('두리');
    expect(payload.gender).toBe('girl');
    expect(payload.region).toBe('서울특별시');
    expect(payload.birthOrder).toBe(2);
    expect(payload.gestWeeks).toBe(38);
  });

  it('출생 주수를 비우면 만삭(40주)으로 저장한다', () => {
    expect(payloadOf({ ...EMPTY_FORM, birthDate: '2027-02-02', gestWeeks: '' }).gestWeeks).toBe(40);
  });

  it('성별을 고르지 않은 아이는 아직 몰라요(unknown)로 읽는다', () => {
    const { gender, ...rest } = TORI;
    expect(gender).toBe('unknown');
    expect(formOf(rest as Child).gender).toBe('unknown');
  });

  it('지역 목록은 가나다순이고 그 외 지역만 맨 끝, 새 아이 기본값은 서울특별시 (v9.6)', () => {
    const named = REGIONS.slice(0, -1);
    expect(named).toEqual([...named].sort((a, b) => a.localeCompare(b, 'ko')));
    expect(REGIONS.at(-1)).toBe('그 외 지역');
    // 남양주 지원금 일정이 걸려 있어 목록에는 그대로 있다
    expect(REGIONS).toContain('남양주시');
    expect(DEFAULT_REGION).toBe('서울특별시');
    expect(REGIONS).toContain(DEFAULT_REGION);
    expect(EMPTY_FORM.region).toBe('서울특별시');
  });
});

describe('v9.1 · 홈 아이콘 → 아이 정보 수정', () => {
  it('동그란 아이콘은 지금 아이 정보 수정 시트를 연다', () => {
    expect(homeSrc).toContain('import ChildEditSheet');
    expect(homeSrc).toMatch(/onOpen=\{\(\) => setEditOpen\(true\)\}/);
    expect(homeSrc).toMatch(/label="아이 정보 수정"/);
    expect(homeSrc).toContain('setEditOpen');
    expect(homeSrc).toMatch(
      /editOpen && activeChild && \(\s*<ChildEditSheet child=\{activeChild\} onClose=\{\(\) => setEditOpen\(false\)\} \/>/
    );
    expect(homeSrc).toContain('const [editOpen, setEditOpen] = useState(false)');
  });

  it('아이콘의 접근성 이름이 시기 이야기가 아니라 아이 정보 수정이다', () => {
    expect(homeSrc).toContain('aria-label={label}');
    expect(homeSrc).toContain('title={label}');
    // 예전에는 링 전체가 aria-hidden 이라 버튼이 화면 낭독기에서 사라졌다
    expect(homeSrc).not.toMatch(/className="hero-ring" data-zero=\{clamped === 0\} aria-hidden/);
    expect(homeSrc).not.toContain('시기 이야기 보기');
  });

  it('바로 아래 시기 카드는 그대로 성장 스토리텔링 시트를 연다', () => {
    expect(homeSrc).toMatch(/className="hero-stage" onClick=\{\(\) => setGrowthOpen\(true\)\}/);
    expect(homeSrc).toMatch(/growthOpen && growth && \(\s*<GrowthSheet/);
    expect(homeSrc).toContain('<GrowthSheet');
  });
});

describe('v9.1 · 아이 정보 수정 시트', () => {
  it('지금 보고 있는 아이의 id로 저장하고, 저장하면 시트를 닫는다', () => {
    expect(editSheetSrc).toContain('ChildProfile');
    expect(editSheetSrc).toContain('updateChild(child.id, payloadOf(form))');
    expect(editSheetSrc).toContain("toast('아이 정보를 저장했어요')");
    expect(editSheetSrc).toContain('onClose()');
    expect(editSheetSrc).toContain('useSheetLock(onClose)');
    expect(editSheetSrc).toContain('aria-label="아이 정보 수정"');
  });

  it('날짜가 비어 있으면 저장하지 않고 알려 준다', () => {
    expect(editSheetSrc).toMatch(/if \(!form\.birthDate\) \{\s*toast\('생년월일을 입력해 주세요'\);\s*return;/);
  });

  it('설정과 같은 입력 칸을 쓴다 — 두 화면의 항목이 갈라지지 않는다', () => {
    expect(editSheetSrc).toContain('<ChildFormFields');
    expect(settingsSrc).toContain('<ChildFormFields');
    expect(settingsSrc).toContain('payloadOf(form)');
    expect(formFieldsSrc).toContain('<GenderChips');
    expect(formFieldsSrc).toContain('REGIONS');
  });

  it('이름·예정일·기준·성별·출생 주수·지역·출생 순위를 모두 고칠 수 있다', () => {
    for (const field of [
      '태명 또는 이름',
      '출생예정일(또는 실제 생년월일)',
      '날짜 기준',
      '성별',
      '출생 주수 (미숙아 교정연령)',
      '거주 지역',
      '출생 순위',
    ]) {
      expect(formFieldsSrc).toContain(field);
    }
  });
});

describe('v9.1 · 서비스워커', () => {
  it('캐시 키를 v9.1 이후로 올려 옛 홈 화면이 남지 않게 한다', () => {
    // v9.2에서 부모의 역할 카드가 붙으며 다시 올렸다 — v9.1 캐시가 남아 있으면 안 된다.
    expect(swSrc).toMatch(/const CACHE = 'gachi-baby-(?:v9\.(1|2|3|4|5|6|7|7\.1|7\.2|7\.3)-2026-12-01|v10(?:\.[1-6])?-2026-12-18|v10\.7(?:\.\d+)?-2026-12-(?:19|20|24))'/);
    expect(swSrc).not.toContain("'gachi-baby-v9-2026-12-01'");
    expect(swSrc).toContain("url.pathname.startsWith('/characters/')");
  });
});
