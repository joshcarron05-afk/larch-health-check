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
// No API calls: every request must go to the local test server (v2, D-40)
const offsite = [];
page.on('request', (r) => { const h = new URL(r.url()).hostname; if (h !== '127.0.0.1') offsite.push(r.url()); });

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
check('bank view (shared) carries support-only notice, with no credit-decision claim', (await text()).includes('Shared by the customer for support only.') && !(await text()).includes('credit decisions'));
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

// ---------------------------------------------------------------------
// v2 changes after feedback (D-37 to D-40)
// ---------------------------------------------------------------------
const pick = async (id) => { await page.goto(url + '#/home'); await settle(); if (!(await page.locator(`[data-action="profile"][data-v="${id}"][aria-checked="true"]`).count())) await page.click(`[data-action="profile"][data-v="${id}"]`); await page.click('text=Reset demo'); };
const runCheck = async () => { await page.click('[data-action="fill-sample"]'); await page.click('[data-action="to-outlook"]'); await settle(); };

// D-38 (F3): invitation comes before the usual letter; "Don't show me this again"
await pick('aoife');
const inv = await text();
check('v2 invitation: comes before our usual letter', inv.includes('This comes before our usual letter about your fixed rate ending'));
check('v2 invitation: "Don\'t show me this again" next to "Remind me later"', inv.includes('Remind me later') && inv.includes('Don’t show me this again'));
await page.click('text=Don’t show me this again');
check('v2 don\'t show again: invitation gone, tile offers the check', !(await text()).includes('Run my health check') && (await text()).includes('Mortgage health check: not run') && (await saved()).reminder === 'dismissed');
await page.click('text=Simulate 2 weeks later');
check('v2 don\'t show again: no reminder 2 weeks later', !(await text()).includes('This is the one reminder'));
await page.click('text=Reset demo');
await page.click('text=Remind me later');
await page.click('text=Simulate 2 weeks later');
check('v2 final reminder offers "Don\'t show again"', (await text()).includes('Don’t show again'));
await page.click('text=Reset demo');

// D-39 (F11): outlook caveat
await runCheck();
const out2 = await text();
check('v2 outlook caveat line', out2.includes('These scenarios can be wrong. If anything changes, talk to us or MABS.'));

// D-40 (F7, W3): optional open-banking SIMULATION
check('v2 OB card offered below scenarios, marked optional', out2.includes('Add accounts you hold elsewhere for a fuller picture (optional)'));
check('v2 OB card labelled Simulation', (await page.locator('.ob-card .sim-pill').count()) === 1);
check('v2 OB card comes after the scenarios', await page.evaluate(() => { const c = document.querySelector('.ob-card'), s = document.querySelector('.caveat'); return !!(c && s && (s.compareDocumentPosition(c) & Node.DOCUMENT_POSITION_FOLLOWING)); }));
await page.click('text=See what’s shared');
check('v2 consent route', (await route()) === '#/connect');
const consent = await text();
check('v2 consent: Simulation banner', (await page.locator('.sim-banner').count()) === 1 && consent.includes('Simulation'));
check('v2 consent: fictional Alder Bank', consent.includes('Alder Bank'));
check('v2 consent: current accounts and credit cards, read-only', consent.includes('current accounts') && consent.includes('credit cards') && consent.includes('Read-only'));
check('v2 consent: mortgage account and payments not included', consent.includes('Your mortgage account itself') && consent.includes('Make payments'));
check('v2 consent: access lasts 180 days', consent.includes('180 days'));
check('v2 consent: can be withdrawn at any time', consent.includes('withdraw it at any time'));
check('v2 consent: follows "Who sees your result?"', consent.includes('Who sees your result?'));
check('v2 consent: no input fields', (await page.locator('#app input, #app textarea, #app select').count()) === 0);
await page.click('text=Not now');
check('v2 "Not now" returns to outlook, not connected', (await route()) === '#/outlook' && (await saved()).openBanking === null);
await page.click('text=See what’s shared');
await page.click('text=Continue to Alder Bank');
check('v2 approve route', (await route()) === '#/connect-approve');
const appr = await text();
check('v2 approve: Simulation banner', (await page.locator('.sim-banner').count()) === 1);
check('v2 approve: no login or input fields', (await page.locator('#app input, #app textarea, #app select').count()) === 0 && !/password|PIN/i.test(appr));
check('v2 approve: access until 29 April 2027 (180 days)', appr.includes('29 April 2027'));
await page.click('[data-action="ob-cancel"]');
check('v2 cancel: back to outlook, not connected', (await route()) === '#/outlook' && (await saved()).openBanking === null);
await page.click('text=See what’s shared');
await page.click('text=Continue to Alder Bank');
await page.click('[data-action="ob-approve"]');
const out3 = await text();
check('v2 approve -> outlook with "Connected: Alder Bank" chip', (await route()) === '#/outlook' && out3.includes('Connected: Alder Bank'));
check('v2 Aoife: salary confirms income, no change', out3.includes('matches the take-home pay we used') && out3.includes('doesn’t change'));
check('v2 connected figures unchanged (€1,156 / €1,309 / €1,444)', out3.includes('€1,156') && out3.includes('€1,309') && out3.includes('€1,444'));
await page.goto(url + '#/home');
const home3 = await text();
check('v2 home: "Other accounts: 1 connected" with Simulation label', home3.includes('Other accounts: 1 connected') && (await page.locator('.status-row .sim-pill').count()) === 1);
await page.click('.status-row >> text=Manage');
check('v2 manage route with Simulation banner', (await route()) === '#/accounts' && (await page.locator('.sim-banner').count()) === 1);
check('v2 manage: follows share choice (private)', (await text()).includes('Right now your result is private'));

// D-37 (F4, F6): share screen wording, and screen 7 shows the account line only if shared
await page.goto(url + '#/share');
const share = await text();
check('v2 share: "Running this check doesn\'t affect your credit file"', share.includes('Running this check doesn’t affect your credit file.'));
check('v2 share: no staff see it unless shared', share.includes('No one at Larch Bank sees your result or your answers unless you choose to share them.'));
check('v2 share: data-use note makes no credit-decision claim', !share.includes('credit decisions'));
check('v2 share: old "rate, limits or credit file" claim removed', !share.includes('rate, limits'));
check('v2 share: mentions connected account when connected', share.includes('connected Alder Bank account'));
await page.click('text=Save my choice');
await page.goto(url + '#/bank');
check('v2 bank view (private): no Alder Bank line', !(await text()).includes('Alder Bank'));
await page.goto(url + '#/share');
await page.click('[data-action="share-pick"][data-v="shared"]');
await page.click('text=Save my choice');
await page.goto(url + '#/bank');
check('v2 bank view (shared): connected-account line, labelled Simulation', (await text()).includes('Alder Bank') && (await page.locator('dt .sim-pill').count()) === 1);
await page.goto(url + '#/accounts');
check('v2 manage: follows share choice (shared)', (await text()).includes('shared with our support team'));
await page.click('[data-action="ob-disconnect"]');
check('v2 disconnect -> home, no "Other accounts" row', (await route()) === '#/home' && !(await text()).includes('Other accounts') && (await saved()).openBanking === null);
await page.goto(url + '#/bank');
check('v2 bank view after disconnect: no Alder Bank line', !(await text()).includes('Alder Bank'));

// The extra line for the other two profiles
const connect = async () => { await page.click('text=See what’s shared'); await page.click('text=Continue to Alder Bank'); await page.click('[data-action="ob-approve"]'); return text(); };
await pick('ciaran'); await runCheck();
const ciaranOb = await connect();
check('v2 Ciarán: nothing of concern', ciaranOb.includes('We didn’t find anything in your Alder Bank accounts that changes your outlook.') && (await page.locator('.ob-connected [data-to="options"]').count()) === 0);
await pick('niamh'); await runCheck();
check('v2 Niamh (struggling) still routed to support first', (await route()) === '#/support');
await page.goto(url + '#/outlook');
const niamhOb = await connect();
check('v2 Niamh: card balance up in each of the last 4 months', niamhOb.includes('gone up in each of the last 4 months'));
check('v2 Niamh: calm wording, no alarm words', !/warning|risk|danger|overspend|problem/i.test(niamhOb.split('Connected: Alder Bank')[1].split('Ask about')[0]));
await page.click('.ob-connected >> text=See what you can do');
check('v2 Niamh: line points to the options screen', (await route()) === '#/options');
await page.click('text=Reset demo');
check('v2 reset clears the simulated connection', (await saved()).openBanking === null);
await pick('aoife');

check('v2 no requests leave the local server (no API calls)', offsite.length === 0);
if (offsite.length) console.log(offsite);

// About page
const about = await browser.newPage();
await about.goto(site);
const aboutText = await about.locator('body').innerText();
check('about: links to the prototype', (await about.locator('a[href="app.html"]').count()) >= 1);
check('about: links to BUILD_LOG.md on GitHub', (await about.locator('a[href="https://github.com/joshcarron05-afk/larch-health-check/blob/main/BUILD_LOG.md"]').count()) === 1);
check('about: interviewee by role only', aboutText.includes('Treasury manager') && !/AIB/.test(aboutText));
check('about: built vs concept', aboutText.includes('Working prototype') && aboutText.includes('Concept only'));
check('about: fictional-data disclaimer', aboutText.includes('Larch Bank is fictional. All figures are sample data. Not financial advice.'));
check('about: v2 open-banking simulation listed', aboutText.includes('Open banking') && aboutText.includes('simulation'));
check('about: v2 changes after feedback section', aboutText.includes('What changed after feedback'));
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
