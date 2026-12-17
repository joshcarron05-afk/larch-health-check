// Takes a screenshot of every screen and key state of the prototype,
// for all three test profiles.
// Usage: node scripts/screenshots.mjs screenshots/v1
// Output: <dir>/aoife/, <dir>/ciaran/, <dir>/niamh/ (every screen per profile)
//         <dir>/ (About page, concept screen 6, desktop and real-phone views)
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
const KEY = 'larch-health-check-v1';

let n = 0;
// Load a fresh copy of the page with the given saved state and route
async function open(page, st, route) {
  await page.evaluate(([k, v]) => localStorage.setItem(k, v), [KEY, JSON.stringify(st)]);
  await page.goto(`${url}?n=${++n}#/${route}`);
  await page.evaluate(() => document.fonts.ready);
}
const toBottom = async (p) => p.evaluate(() => { const s = document.querySelector('#app .scroll'); s.scrollTop = s.scrollHeight; });
const scrollTo = (sel) => async (p) => p.evaluate((q) => {
  const el = document.querySelector(q); const sc = document.querySelector('#app .scroll');
  if (el && sc) sc.scrollTop = el.offsetTop - sc.offsetTop - 120;
}, sel);

// Sample answers per profile (the same ones the demo panel fills in)
const ANSWERS = {
  aoife: { income: 'down', costs: ['energy'], comfort: 'tight' },
  ciaran: { income: 'same', costs: ['none'], comfort: 'comfortable' },
  niamh: { income: 'down', costs: ['energy', 'childcare'], comfort: 'struggling' }
};

function shotsFor(id) {
  const base = (over = {}) => ({
    v: 1, profileId: id, demoDate: '2026-10-31', simulated: false, reminder: 'active',
    answers: { income: null, costs: [], comfort: null }, checkDone: false,
    share: 'private', shareSaved: false, sharedOn: null, callback: null, plan: null, ...over
  });
  const a = ANSWERS[id];
  const done = { answers: a, checkDone: true };
  const cb = { callback: { time: 'evenings', requestedOn: '2026-10-31' } };
  const plan = { plan: { option: 'refix', addedOn: '2026-10-31', done: ['compare'] } };
  const ob = { openBanking: { bank: 'alder', connectedOn: '2026-10-31' } };
  const shots = [
    // [file name, state, route, optional steps]
    ['01-home-invitation', base(), 'home'],
    ['01b-home-reminder-snoozed', base({ reminder: 'snoozed' }), 'home'],
    ['01c-home-reminder-repeat', base({ reminder: 'final', simulated: true, demoDate: '2026-11-14' }), 'home'],
    ['02-questions-empty', base(), 'questions'],
    ['02b-questions-answered', base({ answers: a }), 'questions'],
    ['02c-struggling-route', base({ answers: { ...a, comfort: 'struggling' } }), 'support'],
    ['03-outlook', base({ answers: a }), 'outlook'],
    ['03b-outlook-scrolled', base({ answers: a }), 'outlook', toBottom],
    ['03c-ask-why-going-up', base(done), 'outlook', async (p) => {
      await p.click('[data-action="open-assistant"]'); await p.click('[data-q="why"]');
    }],
    ['03d-ask-cant-pay', base(done), 'outlook', async (p) => {
      await p.click('[data-action="open-assistant"]'); await p.click('[data-q="cantpay"]');
    }],
    ['03e-outlook-sources-open', base(done), 'outlook', async (p) => {
      await p.click('.sources summary'); await toBottom(p);
    }],
    ['04-options', base(done), 'options'],
    ['04b-options-scrolled', base(done), 'options', toBottom],
    ['04c-callback-request', base(done), 'options', async (p) => {
      await p.click('[data-action="open-callback"]'); await p.click('[data-action="cb-pick"][data-v="evenings"]');
    }],
    ['04d-options-why-and-plan', base(done), 'options', async (p) => {
      await p.click('[data-action="plan-add"][data-v="refix"]');
      await p.waitForTimeout(3400); // let the toast clear
    }],
    ['04e-options-sources-open', base(done), 'options', async (p) => {
      await p.click('.sources summary'); await toBottom(p);
    }],
    ['05-who-sees-result', base(done), 'share'],
    ['05b-who-sees-result-scrolled', base(done), 'share', toBottom],
    ['05c-home-after-check', base({ ...done, shareSaved: true }), 'home'],
    ['07-bank-view-private', base({ ...done, shareSaved: true }), 'bank'],
    ['07b-bank-view-private-callback', base({ ...done, shareSaved: true, ...cb }), 'bank'],
    ['07c-bank-view-shared', base({ ...done, shareSaved: true, share: 'shared', sharedOn: '2026-10-31', ...cb }), 'bank'],
    ['08-my-plan', base({ ...done, ...plan }), 'plan'],
    ['08b-home-with-plan', base({ ...done, shareSaved: true, ...plan }), 'home'],
    // v2 only (skipped when run on the v1 checkout)
    ['01d-home-after-dont-show-again', base({ reminder: 'dismissed' }), 'home', null, 'v2'],
    ['03f-outlook-caveat-and-other-accounts', base(done), 'outlook', scrollTo('.caveat'), 'v2'],
    ['05d-who-sees-result-connected', base({ ...done, ...ob }), 'share', toBottom, 'v2'],
    ['07d-bank-view-shared-connected', base({ ...done, shareSaved: true, share: 'shared', sharedOn: '2026-10-31', ...ob }), 'bank', scrollTo('.kv'), 'v2'],
    ['09-sim-connect-consent', base(done), 'connect', null, 'v2'],
    ['09b-sim-connect-consent-scrolled', base(done), 'connect', toBottom, 'v2'],
    ['09c-sim-approve-at-alder-bank', base(done), 'connect-approve', null, 'v2'],
    ['09d-sim-outlook-connected', base({ ...done, ...ob }), 'outlook', scrollTo('.ob-card'), 'v2'],
    ['09e-sim-home-other-accounts', base({ ...done, shareSaved: true, ...ob }), 'home', null, 'v2'],
    ['09f-sim-manage-accounts', base({ ...done, shareSaved: true, ...ob }), 'accounts', null, 'v2']
  ];
  return { base, done, shots };
}

const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1160, height: 920 }, deviceScaleFactor: 2 });
await page.goto(url);
const isV2 = await page.evaluate(() => !!(window.LarchProfiles && window.LarchProfiles.OTHER_BANK));

let count = 0;
for (const id of Object.keys(ANSWERS)) {
  const dir = join(outDir, id);
  mkdirSync(dir, { recursive: true });
  const shots = shotsFor(id).shots.filter((x) => x[4] !== 'v2' || isV2);
  for (const [name, st, route, steps] of shots) {
    await open(page, st, route);
    if (steps) await steps(page);
    await page.waitForTimeout(250);
    await page.locator('#phone').screenshot({ path: join(dir, `${name}.png`) });
    count++;
  }
  console.log(`saved ${shots.length} screens for ${id}`);
}

// Profile-independent: concept screen 6, About page, desktop and real-phone views
const aoife = shotsFor('aoife');
await open(page, aoife.base(), 'vision');
await page.locator('#phone').screenshot({ path: join(outDir, '06-vision-concept.png') });
await open(page, aoife.base(), 'home');
await page.screenshot({ path: join(outDir, 'desktop-with-demo-panel.png') });
await page.goto(site);
await page.evaluate(() => document.fonts.ready);
await page.screenshot({ path: join(outDir, '00-about-desktop.png'), fullPage: true });

const mobile = await browser.newPage({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2 });
await mobile.goto(url);
await open(mobile, aoife.base({ answers: ANSWERS.aoife }), 'outlook');
await mobile.screenshot({ path: join(outDir, 'real-phone-390.png') });
await mobile.goto(site);
await mobile.evaluate(() => document.fonts.ready);
await mobile.screenshot({ path: join(outDir, '00-about-phone.png'), fullPage: true });
count += 5;

await browser.close();
server.close();
console.log(`${count} screenshots in ${outDir}`);
