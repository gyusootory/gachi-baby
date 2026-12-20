// =====================================================================
// 가치택일 출산 택일 엔진: 후보 기간의 날짜 × 시진(2시간)마다 "그 시각에 태어난 아기의 사주"를 채점
// 부모 정보는 일지·띠·필요한 기운(용신)만 씀 → 공유 링크에 생년월일 없이 같은 결과를 다시 계산할 수 있음
// =====================================================================
(function (root) {
  'use strict';
  const T = root.Taegil;
  const { ELS, EL_KO, GEN, CTRL, BRANCHES, BRANCHES_KO, isChung, isHap, isSamhap } = T;

  // 시·도 (도청 소재지 경도) — 진태양시 보정: (135° − 경도) × 4분
  const REGIONS = [
    ['seoul', '서울', 126.98], ['busan', '부산', 129.08], ['daegu', '대구', 128.60], ['incheon', '인천', 126.71],
    ['gwangju', '광주', 126.85], ['daejeon', '대전', 127.38], ['ulsan', '울산', 129.31], ['sejong', '세종', 127.29],
    ['gyeonggi', '경기', 127.01], ['gangwon', '강원', 127.73], ['chungbuk', '충북', 127.49], ['chungnam', '충남', 126.66],
    ['jeonbuk', '전북', 127.15], ['jeonnam', '전남', 126.46], ['gyeongbuk', '경북', 128.73], ['gyeongnam', '경남', 128.68],
    ['jeju', '제주', 126.53],
  ].map(([id, ko, lon]) => ({ id, ko, lon, corr: Math.round((135 - lon) * 4) }));
  const region = id => REGIONS.find(r => r.id === id) || REGIONS[0];

  // 시진 열: 卯(3)~酉(9). 오전 = 卯辰巳, 오후 = 午未申酉
  const COLS = { all: [3, 4, 5, 6, 7, 8, 9], am: [3, 4, 5], pm: [6, 7, 8, 9] };
  const hm = m => `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`;
  // 시진 b의 시계 시각(분): 그 지역 평균태양시 (2b−1)시 시작 = 시계 + 경도 보정
  // 날짜(y,m,d)를 주면 '출생 권장 범위'도 계산: 균시차까지 넣은 진태양시로 봐도 같은 시진인 구간에서 양 끝 10분씩 더 뺀 범위
  // → 경도만 보정하는 만세력, 균시차까지 보정하는 만세력, 30분 일괄 보정 만세력 어느 쪽으로 봐도 시주가 같음
  const EDGE = 10;
  function clockOf(b, reg, y, m, d) {
    const start = (2 * b - 1) * 60 + reg.corr, end = start + 119;
    const c = { start, end, text: `${hm(start)}~${hm(end)}` };
    if (y) {
      const eot = T.equationOfTime(T.jdn(y, m, d) - 0.5 + 3 / 24);   // 그날 한국 정오의 균시차(분, 하루 변화 0.5분 미만)
      const lo = start + Math.max(0, -eot), hi = start + 120 - Math.max(0, eot);
      c.from = Math.ceil(lo) + EDGE; c.to = Math.floor(hi) - 1 - EDGE; c.eot = Math.round(eot * 10) / 10;
    } else { c.from = start + 20; c.to = end - 20; }
    c.safe = `${hm(c.from)}~${hm(c.to)}`; c.mid = Math.round((c.from + c.to) / 2);
    return c;
  }
  // 한국 시계 시각(분) → UT 율리우스일
  const jdAt = (y, m, d, min) => T.jdn(y, m, d) - 0.5 + (min / 60 - T.koreaOffset(y, m, d, Math.floor(min / 60), min % 60).off) / 24;

  // 등급: 최상 · 추천 · 보통 · 주의
  const GRADE = [['top', '최상', 85], ['rec', '추천', 75], ['mid', '보통', -1]];   // '주의'는 충·쏠림 같은 이유가 있을 때만
  const GRADE_KO = { top: '최상', rec: '추천', mid: '보통', care: '주의' };

  // parents: [{ name, sj: { dB, yB, need } }] (첫 사람 = 엄마/당사자)
  function scoreSlot(parents, y, m, d, b, reg, info) {
    const ck = clockOf(b, reg, y, m, d);
    const sj = T.saju({ y, m, d, hour: Math.floor(ck.mid / 60), minute: ck.mid % 60, lon: reg.lon });
    const P = sj.pillars, raw = sj.raw, codes = [];
    const [yB, mB, dB, hB] = P.map(p => p.b);
    const parts = [];
    let hard = false;
    // 절기 경계: 이 시진 안에서 월(입춘이면 해도)이 바뀌는 순간이 있는지 — 정밀 절기 표 기준(오차 1분 안)
    const jq = T.jieBetween(jdAt(y, m, d, ck.start), jdAt(y, m, d, ck.end + 1));
    if (jq) {
      const at = Math.round((jq.jd - jdAt(y, m, d, 0)) * 1440);   // 그날 0시부터 분
      if (at >= ck.from - 5 && at <= ck.to + 5) { codes.push({ c: 'JEOL', name: jq.name, ipchun: jq.ipchun, at }); hard = true; ck.safe = ''; }   // 권장 범위 안에서 사주가 바뀌므로 권장 범위 없음
      else codes.push({ c: 'JEOL_NEAR', name: jq.name, ipchun: jq.ipchun, at, after: at < ck.from });
    }

    // ① 오행 균형 25
    const missing = ELS.filter(e => raw[e] === 0), maxN = Math.max(...ELS.map(e => raw[e])), top = ELS.filter(e => raw[e] === maxN);
    let A = 25 - [0, 6, 14, 20, 20][Math.min(missing.length, 4)] - (maxN >= 5 ? 10 : maxN === 4 ? 4 : 0);
    if (missing.length) codes.push({ c: 'MISS', els: missing });
    if (maxN >= 5) { codes.push({ c: 'SKEW', el: top[0], n: maxN }); hard = true; }
    parts.push({ k: 'balance', ko: '오행 균형', max: 25, pt: Math.max(0, A) });

    // ② 강약 중화 20 (월지 가중치 2)
    const me = sj.dayMaster.el, mother = ELS.find(e => GEN[e] === me);
    const tot = ELS.reduce((a, e) => a + sj.count[e], 0) - 1, sup = sj.count[me] - 1 + sj.count[mother];
    const r = sup / tot;
    parts.push({ k: 'strength', ko: '강약 중화', max: 20, pt: Math.round(20 * Math.max(0, 1 - Math.abs(r - 0.5) * 2.2) * 10) / 10, r });

    // ③ 부모와의 조화 25
    let hsum = 0;
    parents.forEach((pp, i) => {
      let v = 0.6;
      if (isChung(dB, pp.sj.dB)) { v = 0; codes.push({ c: 'CHUNG_P', i }); hard = true; }
      else if (isHap(dB, pp.sj.dB)) { v += 0.25; codes.push({ c: 'HAP_P', i, kind: '육합' }); }
      else if (isSamhap(dB, pp.sj.dB)) { v += 0.15; codes.push({ c: 'HAP_P', i, kind: '삼합' }); }
      if (isChung(yB, pp.sj.yB)) { v -= 0.15; codes.push({ c: 'DDI_P', i }); }
      if (top.includes(pp.sj.need[0])) { v += 0.15; codes.push({ c: 'FILL_P', i, el: pp.sj.need[0] }); }
      else if (top.includes(pp.sj.need[1])) { v += 0.1; codes.push({ c: 'FILL_P', i, el: pp.sj.need[1] }); }
      hsum += Math.max(0, Math.min(1, v));
    });
    parts.push({ k: 'family', ko: '부모와의 조화', max: 25, pt: Math.round(hsum / parents.length * 25 * 10) / 10 });

    // ④ 원국 안정 15: 아기 사주 안의 충
    let D = 15;
    if (isChung(dB, hB)) { D -= 8; codes.push({ c: 'IS_CHUNG' }); hard = true; }
    if (isChung(mB, dB)) { D -= 5; codes.push({ c: 'WI_CHUNG' }); }
    if (isChung(yB, mB)) { D -= 2; codes.push({ c: 'YW_CHUNG' }); }
    parts.push({ k: 'stable', ko: '원국 안정', max: 15, pt: D });

    // ⑤ 용신 확보 10
    const E = (raw[sj.need[0]] > 0 ? 6 : 0) + (sj.need[1] && raw[sj.need[1]] > 0 ? 4 : 0);
    if (raw[sj.need[0]] === 0) codes.push({ c: 'NO_YONG', el: sj.need[0] });
    parts.push({ k: 'yong', ko: '용신 확보', max: 10, pt: E });

    // ⑥ 날 기운 5 (출산 택일에서는 보조 지표)
    const F = info.geonje === '破' ? 0 : info.hdGood ? 5 : 2.5;
    if (info.geonje === '破') codes.push({ c: 'PA' });
    if (info.hdGood) codes.push({ c: 'HD', name: info.hwangdo });
    parts.push({ k: 'day', ko: '날 기운', max: 5, pt: F });

    let total = Math.round(parts.reduce((a, x) => a + x.pt, 0) * 10) / 10;
    if (hard) total = Math.min(total, 49);   // 주의(충·쏠림)는 점수와 상관없이 49점 아래로
    const grade = hard ? 'care' : GRADE.find(g => total >= g[2])[0];
    return { date: info.key, y, m, d, b, clock: ck, info, sj, pillars: P.map(p => p.stem + p.branch), raw, total, grade, hard, parts, codes, top };
  }

  // 후보 기간 전체 → 격자 · 피할 일시 · 순위
  function analyze(parents, from, to, pref, regionId) {
    const reg = region(regionId), cols = COLS[pref] || COLS.all;
    const grid = [];
    for (let J = T.jdn(from.y, from.m, from.d), E = T.jdn(to.y, to.m, to.d); J <= E; J++) {
      const t = T.fromJdn(J), info = T.dayInfo(t.y, t.m, t.d);
      grid.push({ info, cells: cols.map(b => scoreSlot(parents, t.y, t.m, t.d, b, reg, info)) });
    }
    const all = grid.flatMap(r => r.cells);
    const ranking = all.filter(c => !c.hard).sort((a, b) => b.total - a.total || a.date.localeCompare(b.date) || a.b - b.b).slice(0, 10);
    // 피할 일시: 주의(충·쏠림) 중 점수 낮은 순, 같은 날이 겹치지 않게 최대 3곳
    const avoid = []; const seen = new Set();
    all.filter(c => c.hard).sort((a, b) => a.total - b.total).forEach(c => { if (avoid.length < 3 && !seen.has(c.date)) { avoid.push(c); seen.add(c.date); } });
    if (avoid.length < 2) all.filter(c => !c.hard && !avoid.includes(c)).sort((a, b) => a.total - b.total).slice(0, 2 - avoid.length).forEach(c => avoid.push(c));
    return { reg, cols, grid, all, ranking, avoid };
  }

  // ---------- 풀이 문장 (계산값 → 읽기 쉬운 말) ----------
  const elK = e => `${e}(${EL_KO[e]})`;
  const bat = w => { const c = String(w).charCodeAt(String(w).length - 1) - 0xAC00; return c >= 0 && c <= 11171 && c % 28 !== 0; };
  const wa = w => w + (bat(w) ? '과' : '와');
  const ig = w => w + (bat(w) ? '이' : '가');
  const brk = (b, pick) => `${BRANCHES[b]}(${BRANCHES_KO[b]})` + (pick ? (bat(BRANCHES_KO[b]) ? pick[0] : pick[1]) : '');
  function codeText(c, parents, cell) {
    const P = i => parents[i].name;
    const bk = b => `${BRANCHES[b]}(${BRANCHES_KO[b]})`;
    switch (c.c) {
      case 'CHUNG_P': return `${P(c.i)}의 일지 ${brk(parents[c.i].sj.dB, ['과', '와'])} 아기 일지 ${brk(cell.sj.dB, ['이', '가'])} 정면으로 부딪히는 충`;
      case 'HAP_P': return `${wa(P(c.i))} 아기의 일지가 ${c.kind}을 이뤄 서로 끌어 주는 관계`;
      case 'DDI_P': return `${P(c.i)}의 띠와 아기의 띠가 충 (띠는 기간 안에서 모두 같아 순위에는 영향이 적어요)`;
      case 'FILL_P': return `아기 사주에 넉넉한 ${elK(c.el)} 기운이 ${P(c.i)}에게 필요한 기운`;
      case 'MISS': return `${c.els.map(elK).join('·')} 기운이 비어 있음`;
      case 'SKEW': return `${elK(c.el)} 기운이 여덟 글자 중 ${c.n}개로 한쪽에 쏠림`;
      case 'IS_CHUNG': return `아기 사주 안에서 일지와 시지가 충`;
      case 'WI_CHUNG': return `아기 사주 안에서 월지와 일지가 충`;
      case 'YW_CHUNG': return `아기 사주 안에서 연지와 월지가 충`;
      case 'NO_YONG': return `아기에게 가장 필요한 ${elK(c.el)} 기운이 사주에 없음`;
      case 'PA': return `破일(깨지는 날)`;
      case 'HD': return `황도 ${c.name}일`;
      case 'JEOL': return `이 시진 안 ${hm(c.at)}에 절기 ${c.name}${bat(c.name) ? '이' : '가'} 시작돼 태어나는 분에 따라 ${c.ipchun ? '연주·월주' : '월주'}가 달라져요`;
      case 'JEOL_NEAR': return `이 시진 ${hm(c.at)}에 절기 ${c.name}${bat(c.name) ? '이' : '가'} 시작되지만, 권장 범위는 모두 그 ${c.after ? '뒤' : '앞'}라 사주가 같아요`;
    }
    return '';
  }
  function describe(cell, parents) {
    const has = k => cell.codes.filter(c => c.c === k);
    const good = [], care = [];
    const p = Object.fromEntries(cell.parts.map(x => [x.k, x]));
    if (!has('MISS').length && !has('SKEW').length) good.push('다섯 기운이 빠짐없이 고루 갖춰져 있어요');
    if (p.strength.pt >= 16) good.push(`아기 일간 ${cell.sj.dayMaster.el}(${EL_KO[cell.sj.dayMaster.el]})${bat(EL_KO[cell.sj.dayMaster.el]) ? "이" : "가"} 너무 세지도 약하지도 않은 중화에 가까워요`);
    has('HAP_P').forEach(c => good.push(codeText(c, parents, cell) + '예요'));
    has('FILL_P').forEach(c => good.push(codeText(c, parents, cell) + '이에요'));
    if (p.stable.pt === 15) good.push('사주 안에서 서로 부딪히는 자리가 없어 안정적이에요');
    if (p.yong.pt === 10) good.push(`아기에게 필요한 ${cell.sj.need.slice(0, 2).map(elK).join('·')} 기운이 사주 안에 있어요`);
    ['JEOL', 'CHUNG_P', 'IS_CHUNG', 'SKEW', 'WI_CHUNG', 'MISS', 'NO_YONG', 'DDI_P', 'PA'].forEach(k => has(k).forEach(c => care.push(codeText(c, parents, cell))));
    let line;
    if (cell.hard) line = `${care[0]} — 피하는 것이 좋은 일시`;
    else {
      const a = [];   // [이어지는 말, 꾸미는 말]
      const hp = has('HAP_P')[0], fp = has('FILL_P')[0];
      if (hp) a.push([`${wa(parents[hp.i].name)} 일지가 ${hp.kind}을 이루고`, `${wa(parents[hp.i].name)} 일지가 ${hp.kind}을 이루는`]);
      if (!has('MISS').length && !has('SKEW').length) a.push(['다섯 기운이 고루 갖춰지고', '다섯 기운이 고루 갖춰진']);
      if (fp) a.push([`${parents[fp.i].name}에게 필요한 ${EL_KO[fp.el]} 기운을 품고`, `${parents[fp.i].name}에게 필요한 ${EL_KO[fp.el]} 기운을 품은`]);
      if (p.strength.pt >= 16) a.push(['강약이 고르고', '강약이 고른']);
      if (p.stable.pt === 15) a.push(['부딪힘 없이 안정되고', '부딪힘 없이 안정된']);
      line = !a.length ? '큰 흠 없이 무난한 일시' : a.length === 1 ? `${a[0][1]} 일시` : `${a[0][0]} ${a[1][1]} 일시`;
    }
    return { line, good, care };
  }
  // 실생활 팁: 예약 시각 · 경계 · 부족한 기운
  function tips(cell) {
    const k = cell.clock, jc = cell.codes.find(c => c.c === 'JEOL');
    if (jc) return [`이 시진은 ${hm(jc.at)}(절기 ${jc.name} 시작) 앞뒤로 ${jc.ipchun ? '연주·월주' : '월주'}가 달라져 출생 권장 범위를 드리지 않아요. 같은 날 다른 시진이나 다른 날을 골라 주세요.`,
      `위에 보이는 사주는 ${hm(k.mid)}에 태어난 경우예요. ${hm(jc.at)} ${k.mid < jc.at ? '뒤' : '앞'}에 태어나면 ${jc.ipchun ? '연주·월주' : '월주'}가 바뀌어요.`];
    const t = [`아기가 태어나는 시각(출생 시각)이 ${k.safe} 사이면 이 사주예요. 시진(${k.text}) 끝 가까이는 만세력마다 계산 방식이 조금씩 달라 가운데 범위를 권해요.`,
      `수술 시작과 출생 시각은 마취·준비 시간만큼 차이가 나요. 출생 시각이 이 범위에 들도록 담당 의료진과 시작 시각을 맞춰 주세요. ${hm(k.end + 1)}부터는 시주가 바뀌어요.`];
    const jn = cell.codes.find(c => c.c === 'JEOL_NEAR');
    if (jn) t.push(codeText(jn) + '.');
    const miss = cell.codes.find(c => c.c === 'MISS');
    const want = miss ? miss.els : cell.sj.need.slice(0, 1);
    t.push(`아기에게 ${want.map(elK).join('·')} 기운이 ${miss ? '비어 있어' : '가장 필요해'}요. 이름 한자의 오행으로 보완하는 방법이 흔히 쓰여요. 가치육아 '작명' 탭에서 바로 찾아볼 수 있어요.`);
    return t;
  }

  root.TaekilBirth = { wa, REGIONS, region, COLS, clockOf, GRADE_KO, scoreSlot, analyze, describe, codeText, tips, hm };
})(typeof window !== 'undefined' ? window : globalThis);
