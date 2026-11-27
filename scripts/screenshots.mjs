// Takes a screenshot of every screen and key state of the prototype.
// Usage: node scripts/screenshots.mjs screenshots/v1
// Needs Playwright with Chromium (npm i -D playwright && npx playwright install chromium).
// Serves the site itself on a temporary local port; no other server needed.
import { createRequire } from 'node:module';
import { mkdirSync, readFileSync, existsSync } from 'node:fs';
import { resolve, dirname, extname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import http from 'node:http';

const require = createRequire(import.meta.url);
const { chromium } = require('playwright');

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const outDir = resolve(root, process.argv[2] || 'screenshots/latest');
mkdirSync(outDir, { recursive: true });

// Serve the site over a throwaway local HTTP server (as on a real host)
const TYPES = { '.html': 'text/html', '.css': 'text/css', '.js': 'text/javascript', '.woff2': 'font/woff2', '.png': 'image/png' };
const server = http.createServer((req, res) => {
  const path = decodeURIComponent(new URL(req.url, 'http://x').pathname);
  const file = join(root, path === '/' ? 'index.html' : path);
  if (!file.startsWith(root) || !existsSync(file)) { res.writeHead(404); res.end(); return; }
  res.writeHead(200, { 'Content-Type': TYPES[extname(file)] || 'application/octet-stream' });
  res.end(readFileSync(file));
});
await new Promise((r) => server.listen(0, '127.0.0.1', r));
const site = `http://127.0.0.1:${server.address().port}/`;
const url = `${site}app.html`;
let n = 0;
// Load a fresh copy of the page with the given saved state and route
async function open(page, st, route) {
  await page.evaluate(([k, v]) => localStorage.setItem(k, v), [KEY, JSON.stringify(st)]);
  await page.goto(`${url}?n=${++n}#/${route}`);
  await page.evaluate(() => document.fonts.ready);
}
const KEY = 'larch-health-check-v1';

const base = (over = {}) => ({
  v: 1, profileId: 'aoife', demoDate: '2026-10-31', simulated: false, reminder: 'active',
  answers: { income: null, costs: [], comfort: null }, checkDone: false,
  share: 'private', shareSaved: false, sharedOn: null, callback: null, ...over
});
const aoifeAnswers = { income: 'down', costs: ['energy'], comfort: 'tight' };

// [file name, state, route, optional steps]
const shots = [
  ['01-home-invitation', base(), 'home'],
  ['01b-home-reminder-snoozed', base({ reminder: 'snoozed' }), 'home'],
  ['01c-home-reminder-repeat', base({ reminder: 'final', simulated: true, demoDate: '2026-11-14' }), 'home'],
  ['02-questions-empty', base(), 'questions'],
  ['02b-questions-answered', base({ answers: aoifeAnswers }), 'questions'],
  ['02c-struggling-route', base({ profileId: 'niamh', answers: { income: 'down', costs: ['energy', 'childcare'], comfort: 'struggling' } }), 'support'],
  ['03-outlook', base({ answers: aoifeAnswers }), 'outlook'],
  ['03b-outlook-scrolled', base({ answers: aoifeAnswers }), 'outlook', async (p) => {
    await p.evaluate(() => { const s = document.querySelector('#app .scroll'); s.scrollTop = s.scrollHeight; });
  }],
  ['03c-ask-about-outlook', base({ answers: aoifeAnswers, checkDone: true }), 'outlook', async (p) => {
    await p.click('[data-action="open-assistant"]');
    await p.click('[data-q="why"]');
  }],
  ['03d-ask-cant-pay', base({ answers: aoifeAnswers, checkDone: true }), 'outlook', async (p) => {
    await p.click('[data-action="open-assistant"]');
    await p.click('[data-q="cantpay"]');
  }],
  ['04-options', base({ answers: aoifeAnswers, checkDone: true }), 'options'],
  ['04b-options-scrolled', base({ answers: aoifeAnswers, checkDone: true }), 'options', async (p) => {
    await p.evaluate(() => { const s = document.querySelector('#app .scroll'); s.scrollTop = s.scrollHeight; });
  }],
  ['04c-callback-request', base({ answers: aoifeAnswers, checkDone: true }), 'options', async (p) => {
    await p.click('[data-action="open-callback"]');
    await p.click('[data-action="cb-pick"][data-v="evenings"]');
  }],
  ['05-who-sees-result', base({ answers: aoifeAnswers, checkDone: true }), 'share'],
  ['05b-home-after-check', base({ answers: aoifeAnswers, checkDone: true, shareSaved: true }), 'home'],
  ['06-vision-concept', base(), 'vision'],
  ['07-bank-view-private', base({ answers: aoifeAnswers, checkDone: true, shareSaved: true }), 'bank'],
  ['07b-bank-view-private-callback', base({ answers: aoifeAnswers, checkDone: true, shareSaved: true, callback: { time: 'evenings', requestedOn: '2026-10-31' } }), 'bank'],
  ['07c-bank-view-shared', base({ answers: aoifeAnswers, checkDone: true, shareSaved: true, share: 'shared', sharedOn: '2026-10-31', callback: { time: 'evenings', requestedOn: '2026-10-31' } }), 'bank'],
  ['profile-ciaran-outlook', base({ profileId: 'ciaran', answers: { income: 'same', costs: ['none'], comfort: 'comfortable' } }), 'outlook'],
  ['03e-outlook-sources-open', base({ answers: aoifeAnswers }), 'outlook', async (p) => {
    await p.click('.sources summary');
    await p.evaluate(() => { const s = document.querySelector('#app .scroll'); s.scrollTop = s.scrollHeight; });
  }],
  ['04d-options-why-and-plan', base({ answers: aoifeAnswers, checkDone: true }), 'options', async (p) => {
    await p.click('[data-action="plan-add"][data-v="refix"]');
    await p.waitForTimeout(3400); // let the toast clear
  }],
  ['04e-options-sources-open', base({ answers: aoifeAnswers, checkDone: true }), 'options', async (p) => {
    await p.click('.sources summary');
    await p.evaluate(() => { const s = document.querySelector('#app .scroll'); s.scrollTop = s.scrollHeight; });
  }],
  ['08-my-plan', base({ answers: aoifeAnswers, checkDone: true, plan: { option: 'refix', addedOn: '2026-10-31', done: ['compare'] } }), 'plan'],
  ['08b-home-with-plan', base({ answers: aoifeAnswers, checkDone: true, shareSaved: true, plan: { option: 'refix', addedOn: '2026-10-31', done: ['compare'] } }), 'home'],
  ['profile-niamh-outlook', base({ profileId: 'niamh', answers: { income: 'down', costs: ['energy', 'childcare'], comfort: 'struggling' } }), 'outlook'],
];

const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 760 + 400, height: 920 }, deviceScaleFactor: 2 });
await page.goto(url);

for (const [name, st, route, steps] of shots) {
  await open(page, st, route);
  if (steps) await steps(page);
  await page.waitForTimeout(250);
  await page.locator('#phone').screenshot({ path: `${outDir}/${name}.png` });
  console.log('saved', name);
}

// About page (landing), desktop full page and phone
await page.goto(site);
await page.evaluate(() => document.fonts.ready);
await page.screenshot({ path: `${outDir}/00-about-desktop.png`, fullPage: true });
console.log('saved 00-about-desktop');

// Full page (phone + demo panel) on desktop, and a real-phone viewport
await open(page, base(), 'home');
await page.screenshot({ path: `${outDir}/desktop-with-demo-panel.png` });
console.log('saved desktop-with-demo-panel');

const mobile = await browser.newPage({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2 });
await mobile.goto(url);
await open(mobile, base({ answers: aoifeAnswers }), 'outlook');
await mobile.screenshot({ path: `${outDir}/real-phone-390.png` });
console.log('saved real-phone-390');
await mobile.goto(site);
await mobile.evaluate(() => document.fonts.ready);
await mobile.screenshot({ path: `${outDir}/00-about-phone.png`, fullPage: true });
console.log('saved 00-about-phone');

await browser.close();
server.close();
