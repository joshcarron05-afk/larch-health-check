// Clicks through the prototype like a tester and checks each flow behaves as
// specified. Run: node scripts/flow-test.mjs   (exits 1 on any failure)
import { createRequire } from 'node:module';
import { readFileSync, existsSync } from 'node:fs';
import { resolve, dirname, extname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import http from 'node:http';

const require = createRequire(import.meta.url);
const { chromium } = require('playwright');
const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');

const TYPES = { '.html': 'text/html', '.css': 'text/css', '.js': 'text/javascript', '.woff2': 'font/woff2' };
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

let failures = 0;
const check = (label, ok) => { if (!ok) failures++; console.log(`${ok ? 'ok  ' : 'FAIL'}  ${label}`); };

const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1200, height: 900 } });
const errors = [];
page.on('pageerror', (e) => errors.push(e.message));
page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });

// hashchange renders asynchronously, so let the app settle before reading
const settle = () => page.waitForTimeout(100);
const text = async () => { await settle(); return page.locator('#app').innerText(); };
const route = async () => { await settle(); return page.evaluate(() => location.hash); };
const saved = () => page.evaluate(() => JSON.parse(localStorage.getItem('larch-health-check-v1')));

await page.goto(url);
await page.evaluate(() => localStorage.clear());
await page.goto(url + '#/home');

// Screen 1: invitation and reminder
check('invitation says 3 months, on 31 January', (await text()).includes('Your fixed rate ends in 3 months, on 31 January'));
check('demo date shown in demo panel, real date not used', (await page.locator('#demo').innerText()).includes('31 October 2026'));
await page.click('text=Remind me later');
check('remind me later collapses the card', (await text()).includes('We’ll remind you once, on 14 November'));
await page.click('text=Simulate 2 weeks later');
check('reminder repeats once after 2 weeks', (await text()).includes('This is the one reminder'));
check('repeat reminder has no further snooze', !(await text()).includes('Remind me later'));
await page.click('text=Reset demo');

// Screen 2: questions
await page.click('text=Run my health check');
check('questions route', (await route()) === '#/questions');
check('see my outlook disabled until answered', await page.locator('[data-action="to-outlook"]').isDisabled());
await page.click('[data-q="income"][data-v="down"]');
await page.click('[data-q="costs"][data-v="energy"]');
await page.click('[data-q="costs"][data-v="none"]');
check('"None" clears other costs', JSON.stringify((await saved()).answers.costs) === '["none"]');
await page.click('[data-q="costs"][data-v="energy"]');
check('choosing a cost clears "None"', JSON.stringify((await saved()).answers.costs) === '["energy"]');
await page.click('[data-q="comfort"][data-v="tight"]');
await page.click('[data-action="to-outlook"]');

// Screen 3: outlook
const out = await text();
check('outlook figures 1,156 / 1,309 / 1,444', out.includes('€1,156') && out.includes('€1,309') && out.includes('€1,444'));
check('rises +153 and +288', out.includes('+€153') && out.includes('+€288'));
check('shares of take-home 32/36/40%', out.includes('32% of your take-home') && out.includes('36% of take-home') && out.includes('40% of take-home'));
check('"scenarios, not predictions" label', out.includes('These are scenarios, not predictions.'));
check('rate-rise caption', out.includes('An illustrative rise of 1 percentage point, not a forecast'));
check('personalised line responds to answers', out.includes('You said your income may go down and your energy bills are rising'));
await page.click('[data-action="open-assistant"]');
await page.click('[data-q="cantpay"]');
const sheet = await page.locator('#sheet').innerText();
check('assistant answers labelled as prepared examples', sheet.includes('Example answers, prepared in advance'));
check('"can\'t pay" answer points to call-back and MABS', sheet.includes('call-back') && sheet.includes('MABS'));
check('"can\'t pay" answer promises no outcome', sheet.includes('can’t tell you what the outcome would be'));
await page.click('[data-q="refix"]');
check('re-fix answer uses figures (€1,218, €91)', (await page.locator('#sheet').innerText()).includes('€1,218') && (await page.locator('#sheet').innerText()).includes('€91'));
await page.keyboard.press('Escape');
await page.click('text=See what I can do');

// Screen 4: options
const opts = await text();
check('re-fix saves about €91', opts.includes('Saves about €91 a month'));
check('five options at most', (await page.locator('.option').count()) === 5);
check('every option has a trade-off line', (await page.locator('.option .tradeoff').count()) === 5);
check('MABS: no need to tell us', opts.includes('You don’t need to tell us you’ve contacted them'));
await page.click('.option >> text=Request a call-back');
await page.click('[data-action="cb-pick"][data-v="evenings"]');
await page.click('[data-action="cb-confirm"]');
check('call-back saved with time only', JSON.stringify((await saved()).callback) === '{"time":"evenings","requestedOn":"2026-10-31"}');
await page.click('.sheet >> text=Done');
await page.click('text=Continue');

// Screen 5: who sees it
await settle();
check('private is the default', await page.locator('[data-v="private"][aria-checked="true"]').count() === 1);
await page.click('text=Save my choice');
check('home tile shows "Health check: Private · Change"', (await text()).includes('Health check: Private') && (await text()).includes('Change'));

// Screen 7 reflects private + call-back
await page.goto(url + '#/bank');
const bank1 = await text();
check('bank view (private) shows only call-back request', bank1.includes('A call-back was requested. No health-check details shared.'));
check('bank view (private) "Nothing appears here"', bank1.includes('Nothing appears here'));

// Change to shared, then withdraw
await page.goto(url + '#/home');
await page.click('text=Change');
await page.click('[data-v="shared"]');
await page.click('text=Save my choice');
check('home tile shows shared', (await text()).includes('Shared with support team'));
await page.goto(url + '#/bank');
check('bank view (shared) carries support-only notice', (await text()).includes('Not used for credit decisions, limits or pricing.'));
await page.goto(url + '#/home');
await page.click('text=Change');
await page.click('[data-v="private"]');
await page.click('text=Save my choice');
check('sharing withdrawn', (await page.locator('#toast').innerText()).includes('Sharing withdrawn'));

// Struggling route (Niamh)
await page.click('[data-action="profile"][data-v="niamh"]');
await page.goto(url + '#/questions');
await page.click('[data-q="comfort"][data-v="struggling"]');
check('"Struggling" goes straight to call-back and MABS', (await route()) === '#/support' && (await text()).includes('MABS'));
await page.click('text=See my outlook anyway');
check('Niamh outlook +€215', (await text()).includes('+€215'));

// Ciarán figures
await page.click('[data-action="profile"][data-v="ciaran"]');
await page.click('text=Fill this profile’s sample answers');
await page.click('[data-action="to-outlook"]');
check('Ciarán €919 → €1,000 (+€81)', (await text()).includes('€919') && (await text()).includes('€1,000') && (await text()).includes('+€81'));

// ---- Additions before v1 (D-32 to D-35) ----
await page.click('text=Reset demo');
await page.click('[data-action="profile"][data-v="aoife"]');
await page.goto(url + '#/home');
check('invitation explains why it is shown', (await text()).includes('You\u2019re seeing this because your fixed rate ends on 31 January.'));
await page.goto(url + '#/questions');
await page.click('[data-q="income"][data-v="down"]');
await page.click('[data-q="costs"][data-v="energy"]');
await page.click('[data-q="comfort"][data-v="tight"]');
await page.click('[data-action="to-outlook"]');
await settle();
check('sources panel on outlook, closed by default', (await page.locator('details.sources').count()) === 1 && !(await page.locator('details.sources').evaluate((d) => d.open)));
await page.click('.sources summary');
const src = await page.locator('details.sources').innerText();
check('sources: annuity formula and "No figure comes from AI"', src.includes('annuity') && src.includes('No figure comes from AI'));
check('sources: MABS, Central Bank (x2), CCPC links', (await page.locator('details.sources a[href^="https://www.mabs.ie"]').count()) === 1 &&
  (await page.locator('details.sources a[href^="https://www.centralbank.ie"]').count()) === 2 &&
  (await page.locator('details.sources a[href^="https://www.ccpc.ie"]').count()) === 1);
check('sources: "Checked" date shown', src.includes('Checked 27 November 2026'));
await page.click('text=See what I can do');
await settle();
check('every option card has a "why" line', (await page.locator('.option .why').count()) === 5);
check('refix "why" says shown first because it lowers repayment', (await page.locator('.option').first().innerText()).includes('Shown first because it lowers your monthly repayment'));
check('call-back "why" responds to "a bit tight"', (await text()).includes('Shown because you said repayments feel a bit tight.'));
check('spending "why" uses profile data', (await text()).includes('Shown because your energy spend is up 18% on last year.'));
check('sources panel on options', (await page.locator('details.sources').count()) === 1);
await page.click('[data-action="plan-add"][data-v="refix"]');
check('plan saved for chosen option', (await saved()).plan.option === 'refix');
check('option shows "In your plan"', (await page.locator('.in-plan').count()) === 1);
await page.click('.in-plan >> text=View plan');
const plan = await text();
check('plan has 3 dated steps before 31 Jan', (await page.locator('.plan-step').count()) === 3 && plan.includes('By 15 December') && plan.includes('By 15 January'));
check('plan progress 0 of 3', plan.includes('0 of 3'));
await page.locator('.plan-step').first().locator('text=Mark step done').click();
check('mark step done -> 1 of 3', (await text()).includes('1 of 3'));
check('plan says it is not shared with the bank', (await text()).includes('It isn\u2019t shared with us'));
await page.locator('.plan-step').nth(1).locator('[data-action="open-callback"]').click();
await page.click('[data-action="cb-pick"][data-v="mornings"]');
await page.click('[data-action="cb-confirm"]');
await page.click('.sheet >> text=Done');
check('requesting a call-back completes the call-back step (2 of 3)', (await text()).includes('2 of 3'));
await page.reload();
await page.goto(url + '#/home');
check('home tile shows "Your plan: 2 of 3 done" after reload', (await text()).includes('Your plan: 2 of 3 done'));
await page.click('[data-action="cancel-callback"]');
check('cancelling the call-back reopens that step (1 of 3)', (await text()).includes('Your plan: 1 of 3 done'));
await page.goto(url + '#/options');
await page.click('[data-action="plan-add"][data-v="mabs"]');
check('switching plan replaces it', (await saved()).plan.option === 'mabs' && (await saved()).plan.done.length === 0);
await page.goto(url + '#/bank');
check('bank view never shows the plan', !(await text()).includes('plan'));

// About page
const about = await browser.newPage();
await about.goto(site);
const aboutText = await about.locator('body').innerText();
check('about: links to the prototype', (await about.locator('a[href="app.html"]').count()) >= 1);
check('about: links to BUILD_LOG.md', (await about.locator('a[href="BUILD_LOG.md"]').count()) === 1);
check('about: interviewee by role only', aboutText.includes('Treasury manager') && !/AIB/.test(aboutText));
check('about: built vs concept', aboutText.includes('Working prototype') && aboutText.includes('Concept only'));
check('about: fictional-data disclaimer', aboutText.includes('Larch Bank is fictional. All figures are sample data. Not financial advice.'));
check('about: sources and checked date', (await about.locator('#about-sources a').count()) === 4 && aboutText.includes('checked 27 November 2026'));
await about.close();

// Storage blocked: the app must still work
const ctx = await browser.newContext();
const p2 = await ctx.newPage();
await p2.addInitScript(() => { Object.defineProperty(window, 'localStorage', { get() { throw new Error('blocked'); } }); });
const errs2 = [];
p2.on('pageerror', (e) => errs2.push(e.message));
await p2.goto(url);
await p2.click('text=Run my health check');
check('works with storage blocked', errs2.length === 0 && (await p2.evaluate(() => location.hash)) === '#/questions');

check('no console or page errors', errors.length === 0);
if (errors.length) console.log(errors);

await browser.close();
server.close();
console.log(failures ? `\n${failures} check(s) failed.` : '\nAll flow checks passed.');
process.exit(failures ? 1 : 0);
