// og-image.html을 1200×630으로 찍어 public/og-image-v10.png로 저장한다(RGB, 1MB 이하 확인).
// 사용: node scripts/brand/shot_home.mjs (홈 화면 새로 찍을 때만) → node scripts/brand/make_og.mjs
import { createRequire } from 'node:module';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { statSync } from 'node:fs';
const require = createRequire(import.meta.url);
const { chromium } = require('playwright');
const HTML = fileURLToPath(new URL('./og-image.html', import.meta.url));
const OUT = fileURLToPath(new URL('../../public/og-image-v10.png', import.meta.url));

const b = await chromium.launch();
const p = await b.newPage({ viewport: { width: 1200, height: 630 }, deviceScaleFactor: 1 });
await p.goto(pathToFileURL(HTML).href, { waitUntil: 'networkidle' });
await p.evaluate(() => document.fonts.ready);
const fonts = await p.evaluate(() => [...document.fonts].filter((f) => f.status === 'loaded').map((f) => f.family));
if (!fonts.some((f) => f.includes('GyeonggiTitle'))) throw new Error('경기천년제목체가 로드되지 않았어요: ' + fonts.join(','));
await p.screenshot({ path: OUT, omitBackground: false });
await b.close();
const kb = statSync(OUT).size / 1024;
console.log('saved', OUT, `${kb.toFixed(0)} KB`);
if (kb > 1024) throw new Error('1MB를 넘었어요');
