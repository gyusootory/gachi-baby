// 새 크림 톤 홈 화면을 390×844로 찍어 OG 이미지의 폰 목업에 넣는다.
// 사용: npm run build && npx vite preview --port 4173 (다른 창) → node scripts/brand/shot_home.mjs
// 출력: scripts/brand/source/home-shot.jpg (780×1688, 2배 해상도)
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
const require = createRequire(import.meta.url);
const { chromium } = require('playwright');
const OUT = fileURLToPath(new URL('./source/home-shot.jpg', import.meta.url));
const BASE = process.env.BASE_URL || 'http://localhost:4173';

// 예시 아이(가상): 8개월 남아 — 개인 정보 아님. 지난 일정은 모두 챙긴 상태로(공유 이미지에 '놓침'이 보이지 않게)
const DONE = ["admin_birth_report", "admin_happybirth", "admin_health_ins", "admin_card", "admin_passport", "admin_daycare_wait", "ben_first_meeting", "ben_parent_pay", "ben_child_allow", "ben_electric", "ben_gas_check", "ben_daycare_fee", "vac_hepb1", "vac_bcg", "vac_hepb2", "vac_6in1_1", "vac_rota1", "vac_6in1_2", "vac_rota2", "vac_6in1_3", "vac_rota3", "vac_hepb3", "chk_1", "chk_2", "care_daycare_start", "care_extended", "dev_solid", "ben_local_check", "ben_reform_2027", "dev_roll"];
const SEED = JSON.stringify({
  children: [{ id: 'og', nickname: '가치', birthDate: '2026-04-10', isDueDate: false, dueDate: null, gestWeeks: 40, birthOrder: 1, gender: 'boy', region: '서울특별시', completedIds: Object.fromEntries(DONE.map((id) => [id, 1765000000000])) }],
  activeChildId: 'og',
  prefs: { theme: 'light' },
});

const b = await chromium.launch();
const ctx = await b.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, serviceWorkers: 'block', colorScheme: 'light' });
await ctx.route(/supabase/, (r) => r.abort());
const p = await ctx.newPage();
await p.clock.setFixedTime(new Date('2026-12-18T10:00:00+09:00'));
await p.addInitScript((s) => {
  localStorage.setItem('gachi-baby:no-track', '1');
  localStorage.setItem('gachi-baby:v1', s);
}, SEED);
await p.goto(`${BASE}/home`, { waitUntil: 'networkidle' });
await p.evaluate(() => document.fonts.ready);
await p.waitForTimeout(600);
await p.screenshot({ path: OUT, type: 'jpeg', quality: 90 });
await b.close();
console.log('saved', OUT);
