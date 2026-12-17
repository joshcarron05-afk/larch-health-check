// Records the prototype walkthrough video (v2): 1920x1080, the live phone on
// the right at 1.1x, large captions on the left, a moving cursor with click
// ripples, smooth scrolling, and purple title and end cards.
//
// Run:  node scripts/record-walkthrough.mjs [output.mp4]
// Default output: video/larch-walkthrough-v2.mp4 (video/ is git-ignored).
//
// Needs Playwright's Chromium (npm install && npx playwright install chromium)
// and ffmpeg on the PATH (or set FFMPEG=/path/to/ffmpeg). CHROME_PATH can point
// at another Chromium binary. Frames come from a CDP screencast and are encoded
// with H.264 (CRF 18, preset veryfast, yuv420p, +faststart).
//
// The app code is not changed: the demo panel is hidden inside the recording
// frame only, and every figure on screen comes from the app itself.
import { createRequire } from 'node:module';
import { readFileSync, existsSync, mkdirSync, writeFileSync, rmSync, mkdtempSync } from 'node:fs';
import { resolve, dirname, extname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { tmpdir } from 'node:os';
import { execFileSync, spawnSync } from 'node:child_process';
import http from 'node:http';

const require = createRequire(import.meta.url);
const { chromium } = require('playwright');
const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const OUT = resolve(process.argv[2] || join(root, 'video', 'larch-walkthrough-v2.mp4'));
const FFMPEG = process.env.FFMPEG || 'ffmpeg';
const W = 1920, H = 1080, PHONE_W = 390, PHONE_H = 844, SCALE = 1.1;

/* ------------------------------------------------------------------ */
/* Captions (each body must stay under 30 words)                        */
/* ------------------------------------------------------------------ */
const CAPTIONS = {
  invite: { kicker: '1 · Home', title: 'An invitation, three months early',
    body: 'Aoife’s fixed rate ends on 31 January. A card in her banking app invites a two-minute check that only she sees unless she shares it.' },
  inviteSplit: { kicker: 'What changed · Invitation', title: 'It says why it comes early',
    body: 'v2 says the check comes before the usual fixed-rate letter, and adds “Don’t show me this again” next to “Remind me later”.', chips: ['F3'] },
  questions: { kicker: '2 · Questions', title: 'Three questions, no score',
    body: 'Her account details are filled in. She answers three forward-looking questions. Anyone who picks “Struggling” goes straight to support.' },
  struggling: { kicker: 'Another profile · Niamh', title: 'Struggling? A clear route to support first',
    body: 'Niamh says repayments are a struggle, so she sees a call-back and free MABS advice before any figures. Her outlook is still one tap away.', chips: ['G4'] },
  outlook: { kicker: '3 · Outlook', title: 'Her repayment, in euro',
    body: 'From February, €1,309 on the variable rate: €153 more a month. These are scenarios, not predictions, and v2 says they can be wrong.' },
  ask: { kicker: '3 · Outlook', title: 'Prepared answers, not live AI',
    body: '“Ask about this outlook” gives prepared example answers using her own figures. Every figure comes from the standard repayment formula, never from AI.' },
  sources: { kicker: '3 · Outlook', title: 'Where this comes from',
    body: 'Figures and rules trace to the Central Bank, MABS and the CCPC, with a checked date. Checking found the old arrears code was revoked in March 2026.' },
  openBanking: { kicker: 'Optional · Simulation', title: 'A fuller picture, if she wants it',
    body: 'She can add accounts held at another bank. It’s a labelled simulation: read-only, no mortgage or payments, 180 days, and she can withdraw any time.' },
  options: { kicker: '4 · What you can do', title: 'Options, each with a trade-off',
    body: 'Re-fixing saves about €91 a month. Each option shows its trade-off and why it’s shown, and can become a dated plan before 31 January.' },
  share: { kicker: '5 · Who sees your result', title: 'Private by default',
    body: 'Aoife decides whether the bank’s support team sees her result. She can change or withdraw that choice at any time from her home screen.' },
  shareSplit: { kicker: 'What changed · Privacy wording', title: 'Only what the check can promise',
    body: 'v1 said her rate, limits and credit file wouldn’t change. v2 says only that the check doesn’t affect her credit file, and who can see it.', chips: ['F4', 'F6', 'G3'] },
  bank: { kicker: '7 · What the bank sees (concept)', title: 'Staff see only what she shares',
    body: 'Staff see only what the customer chose to share, including connected accounts. While her result is private, nothing about it appears.' },
  build: { kicker: 'How it was built', title: 'Behind the build',
    body: '40 recorded decisions · every figure tested · v1 → reviewed by two Irish banks → v2' }
};
for (const [k, c] of Object.entries(CAPTIONS)) {
  const n = c.body.split(/\s+/).filter((w) => /[\p{L}\p{N}]/u.test(w)).length;
  if (n >= 30) throw new Error(`Caption "${k}" has ${n} words; keep it under 30.`);
}

/* ------------------------------------------------------------------ */
/* BUILD_LOG.md -> HTML (small converter, enough for this file)        */
/* ------------------------------------------------------------------ */
const esc = (s) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
const inline = (s) => esc(s)
  .replace(/`([^`]+)`/g, '<code>$1</code>')
  .replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>')
  .replace(/(^|[^*])\*([^*\s][^*]*)\*/g, '$1<em>$2</em>')
  .replace(/\[([^\]]+)\]\(([^)]+)\)/g, '<a>$1</a>');
function mdToHtml(md) {
  const lines = md.split('\n'); const out = []; let i = 0;
  while (i < lines.length) {
    const l = lines[i];
    if (!l.trim()) { i++; continue; }
    let m;
    if ((m = l.match(/^(#{1,3}) (.*)/))) { const lv = m[1].length; out.push(`<h${lv}>${inline(m[2])}</h${lv}>`); i++; continue; }
    if (/^---\s*$/.test(l)) { out.push('<hr>'); i++; continue; }
    if (l.startsWith('>')) { const b = []; while (i < lines.length && lines[i].startsWith('>')) b.push(lines[i++].replace(/^>\s?/, '')); out.push(`<blockquote>${inline(b.join(' '))}</blockquote>`); continue; }
    if (l.startsWith('|')) {
      const rows = []; while (i < lines.length && lines[i].startsWith('|')) rows.push(lines[i++]);
      const cells = (r) => r.replace(/^\||\|$/g, '').split('|').map((c) => c.trim());
      const head = cells(rows[0]); const body = rows.slice(2).map(cells);
      out.push('<table><thead><tr>' + head.map((c) => `<th>${inline(c)}</th>`).join('') + '</tr></thead><tbody>' +
        body.map((r) => '<tr>' + r.map((c) => `<td>${inline(c)}</td>`).join('') + '</tr>').join('') + '</tbody></table>');
      continue;
    }
    if (/^\s*([-*]|\d+\.) /.test(l)) {
      const items = [];
      while (i < lines.length && /^\s*([-*]|\d+\.) /.test(lines[i])) {
        const depth = lines[i].match(/^\s*/)[0].length >= 2 ? 1 : 0;
        let t = lines[i].replace(/^\s*([-*]|\d+\.) /, '');
        t = t.replace(/^\[ \] /, '<span class="box">☐</span> ').replace(/^\[x\] /, '<span class="box">☑</span> ');
        items.push(`<li class="d${depth}">${inline(t).replace(/&lt;span class="box"&gt;(.)&lt;\/span&gt;/, '<span class="box">$1</span>')}</li>`); i++;
      }
      out.push(`<ul>${items.join('')}</ul>`); continue;
    }
    const p = []; while (i < lines.length && lines[i].trim() && !/^(#|\||>|---|\s*([-*]|\d+\.) )/.test(lines[i])) p.push(lines[i++]);
    const html = inline(p.join(' '));
    const d = html.match(/^<strong>(D-\d+)/);
    out.push(d ? `<p class="dec" data-d="${d[1]}">${html}</p>` : `<p>${html}</p>`);
  }
  return out.join('\n');
}
const LOG_HTML = mdToHtml(readFileSync(join(root, 'BUILD_LOG.md'), 'utf8'));
const DECISIONS = (LOG_HTML.match(/class="dec"/g) || []).length;

// Real output of the figure checks, captured now
const CALC_OUT = execFileSync(process.execPath, [join(root, 'scripts', 'check-calc.mjs')], { cwd: root, encoding: 'utf8' }).trimEnd();
if (!CALC_OUT.endsWith('All checks passed.')) throw new Error('check-calc.mjs did not pass; fix the figures before recording.');

/* ------------------------------------------------------------------ */
/* The stage page (served next to the app so the iframe is same-origin) */
/* ------------------------------------------------------------------ */
const STAGE = `<!doctype html><html lang="en-IE"><head><meta charset="utf-8"><title>Walkthrough stage</title>
<style>
@font-face { font-family: 'Inter'; font-weight: 400; src: url('fonts/inter-latin-400-normal.woff2') format('woff2'); }
@font-face { font-family: 'Inter'; font-weight: 500; src: url('fonts/inter-latin-500-normal.woff2') format('woff2'); }
@font-face { font-family: 'Inter'; font-weight: 600; src: url('fonts/inter-latin-600-normal.woff2') format('woff2'); }
@font-face { font-family: 'Space Grotesk'; font-weight: 500; src: url('fonts/space-grotesk-latin-500-normal.woff2') format('woff2'); }
@font-face { font-family: 'Space Grotesk'; font-weight: 700; src: url('fonts/space-grotesk-latin-700-normal.woff2') format('woff2'); }
:root { --primary:#6E1F86; --accent:#C2187A; --ink:#1E1626; --muted:#4F4658; --bg:#F4F0F6;
  --head:'Space Grotesk', system-ui, sans-serif; --body:'Inter', system-ui, sans-serif; }
* { box-sizing: border-box; }
html, body { margin:0; width:${W}px; height:${H}px; overflow:hidden; background:var(--bg); font-family:var(--body); color:var(--ink); }
#bg { position:absolute; inset:0; background:
  radial-gradient(900px 700px at 85% 20%, rgba(194,24,122,.10), transparent 60%),
  radial-gradient(1000px 800px at 10% 90%, rgba(110,31,134,.10), transparent 60%), var(--bg); }
.brand { position:absolute; left:140px; top:64px; display:flex; align-items:center; gap:14px; font-family:var(--head); font-weight:700; letter-spacing:.08em; font-size:22px; color:var(--primary); transition:left .7s ease; }
.brand i { width:40px; height:40px; border-radius:11px; background:linear-gradient(135deg,var(--primary),var(--accent)); display:inline-block; position:relative; }
.brand i::after { content:''; position:absolute; inset:9px 9px 11px; background:#fff; clip-path:polygon(50% 0,100% 45%,82% 45%,82% 100%,18% 100%,18% 45%,0 45%); }
#caption { position:absolute; left:140px; top:0; bottom:0; width:960px; display:flex; flex-direction:column; justify-content:center; transition:opacity .45s ease, width .7s ease, left .7s ease; }
#caption.out { opacity:0; }
#caption .kicker { font-family:var(--head); font-weight:700; text-transform:uppercase; letter-spacing:.09em; font-size:24px; color:var(--accent); }
#caption h1 { font-family:var(--head); font-weight:700; font-size:68px; line-height:1.08; margin:18px 0 26px; letter-spacing:-.01em; }
#caption p { font-size:36px; line-height:1.42; color:var(--muted); margin:0; max-width:900px; }
#caption .chips { display:flex; gap:12px; margin-top:30px; flex-wrap:wrap; }
#caption .chip { font-family:var(--head); font-weight:700; font-size:22px; padding:8px 18px; border-radius:999px; background:var(--primary); color:#fff; }
#caption .chip.lbl { background:transparent; color:var(--primary); border:2px solid rgba(110,31,134,.35); }
body.split #caption, body.build #caption { width:660px; left:100px; }
body.split .brand, body.build .brand { left:100px; }
body.split #caption h1, body.build #caption h1 { font-size:56px; }
body.split #caption p, body.build #caption p { font-size:31px; }
.fig { position:absolute; top:${Math.round((H - (PHONE_H + 24) * SCALE) / 2)}px; width:${PHONE_W + 24}px; transform-origin:0 0; transform:scale(${SCALE});
  transition:left .7s cubic-bezier(.65,0,.35,1), top .7s cubic-bezier(.65,0,.35,1), opacity .5s ease; }
.fig .bezel { width:${PHONE_W + 24}px; height:${PHONE_H + 24}px; padding:12px; border-radius:58px; background:#16111b;
  box-shadow:0 40px 80px -30px rgba(40,10,50,.55), 0 0 0 2px #2b2232 inset; }
.fig .screen { width:${PHONE_W}px; height:${PHONE_H}px; border-radius:46px; overflow:hidden; background:#fff; position:relative; }
.fig iframe, .fig img { width:${PHONE_W}px; height:${PHONE_H}px; border:0; display:block; }
.fig .label { position:absolute; left:0; right:0; top:-46px; text-align:center; opacity:0; transition:opacity .5s ease; }
.fig .label span { font-family:var(--head); font-weight:700; font-size:20px; padding:6px 16px; border-radius:999px; background:#fff; color:var(--ink); border:2px solid var(--border, #E3DCE7); }
#v2 .label span { background:var(--primary); color:#fff; border-color:var(--primary); }
#v2 { left:${W - 150 - Math.round((PHONE_W + 24) * SCALE)}px; }
#v1 { left:${W - 150 - Math.round((PHONE_W + 24) * SCALE)}px; opacity:0; }
body.split .fig { top:${Math.round((H - (PHONE_H + 24) * SCALE) / 2) + 22}px; }
body.split .fig .label { opacity:1; }
body.split #v2 { left:${W - 80 - Math.round((PHONE_W + 24) * SCALE)}px; }
body.split #v1 { left:${W - 80 - 44 - 2 * Math.round((PHONE_W + 24) * SCALE)}px; opacity:1; }
body.build .fig { opacity:0; }
#hl { position:absolute; inset:0; pointer-events:none; }
.hl { position:absolute; border:4px solid var(--accent); border-radius:14px; box-shadow:0 0 0 8px rgba(194,24,122,.16); animation:pulse 1.4s ease-in-out infinite; opacity:0; transition:opacity .4s ease; }
.hl.on { opacity:1; }
.hl.old { border-color:#8A8093; box-shadow:0 0 0 8px rgba(80,70,90,.12); border-style:dashed; }
.hl b { position:absolute; left:-4px; top:-40px; white-space:nowrap; font-family:var(--head); font-weight:700; font-size:18px; color:#fff; background:var(--accent); padding:5px 12px; border-radius:8px; }
.hl.old b { background:#6F6578; }
.hl.below b { top:auto; bottom:-40px; }
.hl.right b { left:auto; right:-4px; }
.hl.inright b { left:auto; top:auto; right:6px; bottom:5px; font-size:14px; padding:2px 8px; border-radius:6px; }
.hl.side b { left:calc(100% + 12px); top:50%; transform:translateY(-50%); }
@keyframes pulse { 50% { box-shadow:0 0 0 14px rgba(194,24,122,.08); } }
#build { position:absolute; left:800px; top:70px; width:1040px; height:940px; opacity:0; transform:translateY(30px); transition:opacity .6s ease, transform .6s ease; }
body.build #build { opacity:1; transform:none; }
#log { position:absolute; inset:0; background:#fff; border-radius:22px; overflow:hidden; box-shadow:0 30px 70px -30px rgba(40,10,50,.45); border:1px solid #E3DCE7; }
#log .chrome { height:78px; background:#F6F2F8; border-bottom:1px solid #E3DCE7; display:flex; align-items:center; gap:10px; padding:0 22px; font-family:var(--head); font-weight:500; font-size:19px; color:var(--muted); }
#log .chrome em { font-style:normal; margin-left:18px; padding-left:18px; border-left:1px solid #D9CFE0; font-size:17px; }
#logscroll { position:absolute; top:78px; left:0; right:0; bottom:0; overflow:hidden; }
#loginner { padding:34px 56px 400px; font-size:17px; line-height:1.55; color:#2A2230; }
#loginner h1 { font-family:var(--head); font-size:34px; margin:0 0 14px; color:var(--primary); }
#loginner h2 { font-family:var(--head); font-size:27px; margin:30px 0 10px; padding-bottom:6px; border-bottom:2px solid #EADFF0; }
#loginner h3 { font-family:var(--head); font-size:21px; margin:24px 0 8px; color:var(--primary); }
#loginner p { margin:0 0 10px; }
#loginner p.dec { margin-top:18px; padding:10px 14px; background:#F7F1FA; border-left:5px solid var(--primary); border-radius:8px; font-size:18px; }
#loginner ul { margin:0 0 10px; padding-left:24px; }
#loginner li { margin:3px 0; }
#loginner li.d1 { margin-left:26px; list-style:circle; }
#loginner blockquote { margin:0 0 14px; padding:10px 16px; border-left:4px solid var(--accent); background:#FCF3F8; }
#loginner code { font-size:.9em; background:#F1ECF4; padding:1px 5px; border-radius:5px; }
#loginner table { border-collapse:collapse; width:100%; font-size:15px; margin:6px 0 14px; }
#loginner th, #loginner td { border:1px solid #E3DCE7; padding:6px 8px; text-align:left; vertical-align:top; }
#loginner th { background:#F6F2F8; }
#loginner hr { border:0; border-top:1px solid #E3DCE7; margin:22px 0; }
#loginner .box { font-family:system-ui; }
#dbadge { position:absolute; right:18px; top:9px; height:60px; display:flex; flex-direction:column; justify-content:center; font-family:var(--head); font-weight:700; font-size:25px; line-height:1.05; color:#fff; background:var(--primary); padding:0 18px; border-radius:12px; box-shadow:0 10px 24px -8px rgba(110,31,134,.6); opacity:0; transition:opacity .3s ease; }
#dbadge small { display:block; font-size:13px; font-weight:500; opacity:.85; letter-spacing:.04em; }
#term { position:absolute; left:60px; right:-20px; top:150px; bottom:-10px; background:#17121D; border-radius:18px; box-shadow:0 40px 80px -30px rgba(0,0,0,.7); opacity:0; transform:translateY(40px); transition:opacity .5s ease, transform .5s ease; overflow:hidden; }
#term.on { opacity:1; transform:none; }
#term .bar { height:46px; background:#241C2C; display:flex; align-items:center; gap:9px; padding:0 18px; font-family:var(--head); color:#B9AEC4; font-size:17px; }
#term .bar i { width:14px; height:14px; border-radius:50%; display:inline-block; }
#term pre { position:absolute; top:46px; left:0; right:0; bottom:0; margin:0; padding:20px 26px; font:17px/1.5 'DejaVu Sans Mono', Menlo, Consolas, monospace; color:#E9E3EF; overflow:hidden; white-space:pre; }
#term pre .p { color:#E58BC4; } #term pre .ok { color:#7CDB9B; } #term pre .h { color:#fff; font-weight:700; } #term pre .pass { color:#7CDB9B; font-weight:700; }
#card { position:absolute; inset:0; background:linear-gradient(135deg, #5A1870 0%, var(--primary) 45%, var(--accent) 100%); color:#fff; display:flex; flex-direction:column; justify-content:center; padding:0 180px; opacity:0; transition:opacity .7s ease; z-index:5; }
#card.on { opacity:1; }
#card .k { font-family:var(--head); font-weight:700; letter-spacing:.12em; font-size:26px; opacity:.9; display:flex; align-items:center; gap:16px; }
#card .k i { width:52px; height:52px; border-radius:14px; background:#fff; position:relative; display:inline-block; }
#card .k i::after { content:''; position:absolute; inset:12px 12px 14px; background:var(--primary); clip-path:polygon(50% 0,100% 45%,82% 45%,82% 100%,18% 100%,18% 45%,0 45%); }
#card h1 { font-family:var(--head); font-weight:700; font-size:104px; line-height:1.02; margin:34px 0 26px; max-width:1300px; letter-spacing:-.015em; }
#card p { font-size:38px; line-height:1.4; margin:0; opacity:.95; max-width:1300px; }
#card .foot { position:absolute; left:180px; right:180px; bottom:70px; display:flex; justify-content:space-between; font-size:22px; opacity:.85; }
#curtain { position:absolute; inset:0; z-index:3; display:flex; flex-direction:column; align-items:center; justify-content:center; gap:10px; color:#fff;
  background:linear-gradient(160deg, #5A1870 0%, var(--primary) 50%, var(--accent) 100%); opacity:0; transition:opacity .35s ease; pointer-events:none; }
#curtain.on { opacity:1; }
#curtain small { font-family:var(--head); font-weight:700; letter-spacing:.12em; font-size:15px; text-transform:uppercase; opacity:.85; }
#curtain b { font-family:var(--head); font-weight:700; font-size:40px; }
#cursor { position:absolute; left:0; top:0; width:40px; height:40px; z-index:10; pointer-events:none; transition:opacity .3s ease; filter:drop-shadow(0 4px 6px rgba(0,0,0,.35)); }
.ripple { position:absolute; z-index:9; width:24px; height:24px; margin:-12px 0 0 -12px; border-radius:50%; border:4px solid var(--accent); background:rgba(194,24,122,.18); animation:rip .65s ease-out forwards; pointer-events:none; }
@keyframes rip { to { transform:scale(3.6); opacity:0; } }
</style></head><body class="single">
<div id="bg"></div>
<div class="brand"><i></i>LARCH BANK · MORTGAGE HEALTH CHECK</div>
<section id="caption" class="out"><div class="kicker"></div><h1></h1><p></p><div class="chips"></div></section>
<figure class="fig" id="v1" style="margin:0"><div class="label"><span>v1 (27 Nov)</span></div><div class="bezel"><div class="screen"><img alt=""></div></div></figure>
<figure class="fig" id="v2" style="margin:0"><div class="label"><span>v2 (after review)</span></div><div class="bezel"><div class="screen"><iframe name="app" src="app.html#/home" title="Prototype"></iframe><div id="curtain"><small></small><b></b></div></div></div></figure>
<div id="hl"></div>
<section id="build"><div id="log"><div class="chrome">BUILD_LOG.md<em>${DECISIONS} decisions · each with a reason and evidence</em></div><div id="logscroll"><div id="loginner"></div></div><div id="dbadge"></div></div>
  <div id="term"><div class="bar"><i style="background:#FF5F57"></i><i style="background:#FEBC2E"></i><i style="background:#28C840"></i><span style="margin-left:12px">larch-health-check</span></div><pre></pre></div></section>
<div id="card"></div>
<svg id="cursor" viewBox="0 0 40 40" style="opacity:0"><path d="M8 4 L8 32 L15 25 L20 36 L25 34 L20 23 L30 23 Z" fill="#fff" stroke="#1E1626" stroke-width="2.4" stroke-linejoin="round"/></svg>
<script>
const $ = (s) => document.querySelector(s);
const ease = (t) => t < .5 ? 4*t*t*t : 1 - Math.pow(-2*t + 2, 3) / 2;
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const cur = { x: 1500, y: 900 };
window.stage = {
  mode(m) { document.body.className = m; },
  async caption(c) {
    const el = $('#caption'); el.classList.add('out'); await sleep(450);
    el.querySelector('.kicker').textContent = c.kicker || '';
    el.querySelector('h1').textContent = c.title || '';
    el.querySelector('p').textContent = c.body || '';
    el.querySelector('.chips').innerHTML = (c.chips || []).length ? '<span class="chip lbl">Evidence</span>' + c.chips.map((x) => '<span class="chip">' + x + '</span>').join('') : '';
    el.classList.remove('out');
  },
  curtain(on, small, big) { const c = $('#curtain'); if (on) { c.querySelector('small').textContent = small || ''; c.querySelector('b').textContent = big || ''; c.classList.add('on'); } else c.classList.remove('on'); return sleep(320); },
  hideCaption() { $('#caption').classList.add('out'); },
  v1(src) { $('#v1 img').src = src; },
  // phone-space rect -> stage rect
  map(which, r) {
    const el = which === 'v1' ? $('#v1 img') : $('#v2 iframe');
    const b = el.getBoundingClientRect(); const k = b.width / ${PHONE_W};
    return { x: b.left + r.x * k, y: b.top + r.y * k, w: r.w * k, h: r.h * k };
  },
  hl(which, r, label, opts = {}) {
    const s = this.map(which, r); const pad = opts.pad ?? 6;
    const d = document.createElement('div'); d.className = 'hl' + (opts.old ? ' old' : '') + (opts.pos ? ' ' + opts.pos : '');
    Object.assign(d.style, { left: (s.x - pad) + 'px', top: (s.y - pad) + 'px', width: (s.w + 2*pad) + 'px', height: (s.h + 2*pad) + 'px' });
    if (label) d.innerHTML = '<b>' + label + '</b>';
    $('#hl').appendChild(d); requestAnimationFrame(() => d.classList.add('on'));
  },
  async clearHl() { document.querySelectorAll('.hl').forEach((d) => d.classList.remove('on')); await sleep(400); $('#hl').innerHTML = ''; },
  cursorShow(on) { $('#cursor').style.opacity = on ? 1 : 0; },
  cursorTo(x, y, ms = 800) {
    const x0 = cur.x, y0 = cur.y, t0 = performance.now(); const el = $('#cursor');
    // a slight arc makes the movement look hand-made
    const bend = Math.min(60, Math.hypot(x - x0, y - y0) * 0.12);
    return new Promise((res) => {
      const step = (t) => {
        const p = Math.min(1, (t - t0) / ms), e = ease(p);
        const cx = x0 + (x - x0) * e, cy = y0 + (y - y0) * e - Math.sin(Math.PI * e) * bend;
        el.style.transform = 'translate(' + (cx - 8) + 'px,' + (cy - 4) + 'px)'; cur.x = cx; cur.y = cy;
        p < 1 ? requestAnimationFrame(step) : res();
      };
      requestAnimationFrame(step);
    });
  },
  ripple() { const r = document.createElement('div'); r.className = 'ripple'; r.style.left = cur.x + 'px'; r.style.top = cur.y + 'px'; document.body.appendChild(r); setTimeout(() => r.remove(), 800); },
  card(html) { const c = $('#card'); if (html) { c.innerHTML = html; c.classList.add('on'); } else c.classList.remove('on'); },
  logInit(html) { $('#loginner').innerHTML = html; },
  logScroll(ms) {
    const sc = $('#logscroll'), inner = $('#loginner'), badge = $('#dbadge');
    const decs = [...inner.querySelectorAll('p.dec')];
    const start = inner.querySelector('h2:nth-of-type(2)') || decs[0];
    const y0 = Math.max(0, decs[0].offsetTop - 160), y1 = decs[decs.length - 1].offsetTop - 240;
    sc.scrollTop = y0; badge.style.opacity = 1; const t0 = performance.now();
    return new Promise((res) => {
      const step = (t) => {
        const p = Math.min(1, (t - t0) / ms), e = p < .08 ? 0 : ease((p - .08) / .92);
        sc.scrollTop = y0 + (y1 - y0) * e;
        let cur = decs[0]; for (const d of decs) if (d.offsetTop - sc.scrollTop < 420) cur = d;
        badge.innerHTML = '<small>DECISION ' + (decs.indexOf(cur) + 1) + ' OF ' + decs.length + '</small>' + cur.dataset.d;
        p < 1 ? requestAnimationFrame(step) : res();
      };
      requestAnimationFrame(step);
    });
  },
  async term(cmd, text, ms) {
    const t = $('#term'), pre = t.querySelector('pre'); t.classList.add('on');
    const fmt = (l) => {
      const e = l.replace(/&/g,'&amp;').replace(/</g,'&lt;');
      if (/^ok /.test(l)) return '<span class="ok">ok</span>' + e.slice(2);
      if (/^All checks passed/.test(l)) return '<span class="pass">' + e + '  ✔</span>';
      if (/^\\S/.test(l) && !/^ /.test(l) && l.trim()) return '<span class="h">' + e + '</span>';
      return e;
    };
    pre.innerHTML = '<span class="p">$</span> '; await sleep(250);
    for (const ch of cmd) { pre.innerHTML += ch; await sleep(28); }
    await sleep(250);
    const lines = text.split('\\n'); const per = ms / lines.length;
    for (const l of lines) { pre.innerHTML += '\\n' + fmt(l); pre.scrollTop = pre.scrollHeight; await sleep(per); }
  }
};
</script></body></html>`;

/* ------------------------------------------------------------------ */
/* Local server                                                         */
/* ------------------------------------------------------------------ */
const TYPES = { '.html': 'text/html; charset=utf-8', '.css': 'text/css', '.js': 'text/javascript', '.woff2': 'font/woff2', '.png': 'image/png', '.svg': 'image/svg+xml' };
const server = http.createServer((req, res) => {
  const path = decodeURIComponent(new URL(req.url, 'http://x').pathname);
  if (path === '/__stage.html') { res.writeHead(200, { 'Content-Type': TYPES['.html'] }); res.end(STAGE); return; }
  const file = join(root, path === '/' ? 'index.html' : path);
  if (!file.startsWith(root) || !existsSync(file)) { res.writeHead(404); res.end(); return; }
  res.writeHead(200, { 'Content-Type': TYPES[extname(file)] || 'application/octet-stream' });
  res.end(readFileSync(file));
});
await new Promise((r) => server.listen(0, '127.0.0.1', r));
const site = `http://127.0.0.1:${server.address().port}/`;

/* ------------------------------------------------------------------ */
/* Browser + screencast                                                 */
/* ------------------------------------------------------------------ */
const browser = await chromium.launch(process.env.CHROME_PATH ? { executablePath: process.env.CHROME_PATH } : {});
const page = await browser.newPage({ viewport: { width: W, height: H }, deviceScaleFactor: 1 });
await page.goto(site + '__stage.html');
await page.evaluate(() => document.fonts.ready);
const app = page.frame({ name: 'app' });
await app.waitForSelector('#app .screen');

// Recording-only tweaks inside the frame: hide the demo panel, no scrollbars
const FRAME_CSS = '#demo{display:none!important}.page{padding:0!important;display:block!important}html,body{overflow:hidden!important}::-webkit-scrollbar{display:none}*{scrollbar-width:none}';
async function prepFrame() {
  await app.addStyleTag({ content: FRAME_CSS });
  await app.evaluate(() => {
    const sc = () => document.querySelector('#app .scroll') || document.querySelector('#sheet .sheet-body') || document.scrollingElement;
    const ease = (t) => t < .5 ? 4*t*t*t : 1 - Math.pow(-2*t + 2, 3) / 2;
    window.__wt = {
      rect(sel, i = 0) { const el = document.querySelectorAll(sel)[i]; if (!el) return null; const r = el.getBoundingClientRect(); return { x: r.left, y: r.top, w: r.width, h: r.height }; },
      scrollTo(y, ms = 900, el) {
        const s = el ? document.querySelector(el) : sc(); const y0 = s.scrollTop; const y1 = Math.max(0, Math.min(y, s.scrollHeight - s.clientHeight)); const t0 = performance.now();
        return new Promise((res) => { const f = (t) => { const p = Math.min(1, (t - t0) / ms); s.scrollTop = y0 + (y1 - y0) * ease(p); p < 1 ? requestAnimationFrame(f) : res(); }; requestAnimationFrame(f); });
      },
      reveal(sel, top = 120, ms = 900, i = 0) {
        const s = sc(); const el = document.querySelectorAll(sel)[i]; if (!el) return Promise.resolve();
        const y = el.getBoundingClientRect().top - s.getBoundingClientRect().top + s.scrollTop - top; return this.scrollTo(y, ms);
      },
      bottom(ms = 900) { const s = sc(); return this.scrollTo(s.scrollHeight, ms); },
      click(sel, i = 0) { document.querySelectorAll(sel)[i].click(); }
    };
  });
}
await app.evaluate(() => { try { localStorage.clear(); } catch (e) {} location.hash = '#/home'; location.reload(); });
await page.waitForTimeout(300);
await app.waitForSelector('#app .screen');
await prepFrame();
await page.evaluate((h) => stage.logInit(h), LOG_HTML);
await page.evaluate((src) => stage.v1(src), 'screenshots/v1/aoife/01-home-invitation.png');

const frameDir = mkdtempSync(join(tmpdir(), 'larch-walkthrough-'));
const frames = [];
const cdp = await page.context().newCDPSession(page);
let n = 0;
cdp.on('Page.screencastFrame', async (f) => {
  const file = join(frameDir, `f${String(n++).padStart(6, '0')}.jpg`);
  writeFileSync(file, Buffer.from(f.data, 'base64'));
  frames.push({ file, t: f.metadata.timestamp });
  try { await cdp.send('Page.screencastFrameAck', { sessionId: f.sessionId }); } catch (e) {}
});

/* ------------------------------------------------------------------ */
/* Helpers used by the scenes                                           */
/* ------------------------------------------------------------------ */
const wait = (ms) => page.waitForTimeout(ms);
const st = (fn, ...a) => page.evaluate(([f, args]) => stage[f](...args), [fn, a]);
const wt = (fn, ...a) => app.evaluate(([f, args]) => window.__wt[f](...args), [fn, a]);
const caption = (k) => st('caption', CAPTIONS[k]);
const go = async (route) => { await app.evaluate((r) => { location.hash = '#/' + r; }, route); await wait(250); };
async function point(sel, i = 0, ms = 800) {
  const r = await wt('rect', sel, i); if (!r) throw new Error('Not found in app: ' + sel);
  const s = await st('map', 'v2', r);
  await st('cursorTo', s.x + Math.min(s.w / 2, 90), s.y + s.h / 2, ms);
}
async function click(sel, i = 0, { ms = 800, after = 450 } = {}) {
  await point(sel, i, ms); await wait(120);
  await st('ripple'); await wt('click', sel, i); await wait(after);
}
const tagText = (text, tag) => app.evaluate(([t, g]) => { const b = [...document.querySelectorAll('#app button, #app a')].find((x) => x.textContent.includes(t)); if (!b) throw new Error('No button: ' + t); b.setAttribute('data-wt', g); }, [text, tag]);
const clearToast = () => app.evaluate(() => { const t = document.getElementById('toast'); if (t) t.textContent = ''; });
// Switch demo profile behind a labelled overlay (uses the demo panel's own buttons)
async function asProfile(id, name, setup) {
  await st('curtain', true, 'Demo profile', name);
  await wt('click', `[data-action="profile"][data-v="${id}"]`); await wait(150);
  if (setup) await setup();
  await clearToast(); await wait(150);
  await st('curtain', false);
}
const v2hl = async (sel, label, opts = {}, i = 0) => { const r = await wt('rect', sel, i); if (!r) throw new Error('Not found: ' + sel); await st('hl', 'v2', r, label, opts); };

const t0 = Date.now();
const mark = (name) => console.log(`${((Date.now() - t0) / 1000).toFixed(1).padStart(6)}s  ${name}`);

await cdp.send('Page.startScreencast', { format: 'jpeg', quality: 90, maxWidth: W, maxHeight: H, everyNthFrame: 1 });
await wait(300);

/* ------------------------------------------------------------------ */
/* Scenes                                                               */
/* ------------------------------------------------------------------ */
// Title card
mark('title');
await st('card', `<div class="k"><i></i>LARCH BANK</div><h1>Mortgage health check</h1><p>A customer-run check before a fixed rate ends. Prototype walkthrough, version 2.</p><div class="foot"><span>Larch Bank is fictional. All figures are sample data. Not financial advice.</span><span>BUU44712 · Trinity College Dublin</span></div>`);
await wait(4600);
await st('card', null);
await wait(700);

// 1. Invitation
mark('invitation');
await caption('invite');
await st('cursorShow', true);
await wait(900);
await point('[data-action="snooze"]', 0, 1000);
await wait(700);
await point('[data-action="go"][data-to="questions"], [data-action="start"], .invite .btn-primary', 0, 900);
await wait(2600);

// 1b. Split: v1 vs v2 invitation (F3)
mark('split: invitation');
await st('cursorShow', false);
await st('mode', 'split');
await caption('inviteSplit');
await wait(900);
await v2hl('.before-letter', 'New in v2', { pos: 'right' });
await wait(1800);
await st('hl', 'v1', { x: 18, y: 352, w: 354, h: 80 }, '', { old: true });
await v2hl('.dont-show .link-btn', 'New', { pos: 'side' });
await wait(5200);
await st('clearHl');
await st('mode', 'single');
await wait(800);

// 2. Questions
mark('questions');
await caption('questions');
await st('cursorShow', true);
const runBtn = await app.evaluate(() => { const b = [...document.querySelectorAll('#app button')].find((x) => /Run my health check/.test(x.textContent)); b.setAttribute('data-wt', 'run'); return true; });
await click('[data-wt="run"]', 0, { after: 700 });
await click('[data-q="income"][data-v="down"]', 0, { ms: 700, after: 350 });
await click('[data-q="costs"][data-v="energy"]', 0, { ms: 650, after: 350 });
await wt('reveal', '[data-q="comfort"]', 220, 700); await wait(200);
await click('[data-q="comfort"][data-v="tight"]', 0, { ms: 650, after: 500 });
await wt('bottom', 600);
await wait(500);

// 2b. Struggling route (Niamh, G4)
mark('struggling route');
await caption('struggling');
await asProfile('niamh', 'Niamh K.');
await wait(150);
await tagText('Run my health check', 'run2');
await click('[data-wt="run2"]', 0, { ms: 650, after: 600 });
await click('[data-q="income"][data-v="down"]', 0, { ms: 550, after: 250 });
await click('[data-q="costs"][data-v="energy"]', 0, { ms: 500, after: 250 });
await wt('reveal', '[data-q="comfort"]', 220, 600); await wait(150);
await click('[data-q="comfort"][data-v="struggling"]', 0, { ms: 600, after: 700 });
await tagText('Request a call-back', 'cb');
await point('[data-wt="cb"]', 0, 700);
await wait(1700);
const mabsIdx = await app.evaluate(() => [...document.querySelectorAll('#app h2')].findIndex((h) => /MABS/.test(h.textContent)));
await point('#app h2', mabsIdx, 700);
await wait(1800);
// back to Aoife's answered questions, exactly where the questions scene ended
await asProfile('aoife', 'Aoife M.', async () => { await wt('click', '[data-action="fill-sample"]'); await wait(200); await wt('bottom', 10); });
await wait(200);

// 3. Outlook
mark('outlook');
await click('[data-action="to-outlook"]', 0, { ms: 700, after: 900 });
await caption('outlook');
await point('.scen-card .scen', 1, 900);
await wait(2400);
await wt('reveal', '.caveat', 300, 1400);
await point('.caveat', 0, 700);
await wait(2200);

// 3b. Ask about this outlook
mark('ask');
await caption('ask');
await wt('reveal', '[data-action="open-assistant"]', 380, 800);
await click('[data-action="open-assistant"]', 0, { after: 800 });
await click('[data-action="ask"][data-q="why"]', 0, { after: 2600 });
await click('#sheet .close', 0, { ms: 700, after: 600 });

// 3c. Where this comes from
mark('sources');
await caption('sources');
await wt('reveal', '.sources summary', 200, 1000);
await click('.sources summary', 0, { after: 700 });
await wt('reveal', '.sources .source-list, .sources ul', 90, 1300);
await point('.sources a', 0, 700);
await wait(1500);
await wt('reveal', '.sources .checked, .sources-body p:last-child', 420, 1000);
await point('.sources .checked, .sources-body p:last-child', 0, 700);
await wait(2400);

// 3d. Open banking (simulation)
mark('open banking');
await caption('openBanking');
await asProfile('niamh', 'Niamh K.', async () => {
  await wt('click', '[data-action="fill-sample"]'); await wait(150);
  await wt('click', '[data-action="to-outlook"]'); await wait(150);   // struggling -> support
  await go('outlook'); await wait(100);
  await wt('reveal', '.ob-card', 200, 10);
});
await wt('reveal', '.ob-card', 200, 1000);
await click('.ob-card [data-to="connect"]', 0, { after: 900 });
await wait(1200);
await wt('bottom', 1600);
await wait(800);
const contBtn = await app.evaluate(() => { const b = [...document.querySelectorAll('#app button')].find((x) => /Continue to Alder Bank/.test(x.textContent)); b.setAttribute('data-wt', 'cont'); return true; });
await click('[data-wt="cont"]', 0, { after: 1200 });
await wait(900);
await click('[data-action="ob-approve"]', 0, { after: 900 });
await wt('reveal', '.ob-connected', 200, 1000);
await point('.chip-connected', 0, 700);
await wait(600);
await point('.ob-line', 0, 700);
await wait(1900);
await asProfile('aoife', 'Aoife M.', async () => {
  await wt('click', '[data-action="fill-sample"]'); await wait(150);
  await wt('click', '[data-action="to-outlook"]'); await wait(150);
  await go('connect-approve'); await wait(150);
  await wt('click', '[data-action="ob-approve"]'); await wait(200);
  await wt('reveal', '.ob-connected', 200, 10);
});

// 4. Options and plan
mark('options');
await caption('options');
await wt('bottom', 600);
await click('[data-action="go"][data-to="options"]', 0, { after: 900 });
await point('.option .tradeoff', 0, 800);
await wait(1600);
await click('[data-action="plan-add"][data-v="refix"]', 0, { after: 1600 });
await wt('bottom', 1600);
await wait(500);

// 5. Who sees your result
mark('share');
await click('[data-action="go"][data-to="share"]', 0, { after: 900 });
await caption('share');
await point('[data-action="share-pick"][data-v="private"]', 0, 800);
await wait(1400);
await point('[data-action="share-pick"][data-v="shared"]', 0, 700);
await wait(1300);
await wt('bottom', 1000);
await wait(1400);

// 5b. Split: v1 vs v2 privacy wording (F4, F6, G3)
mark('split: privacy wording');
await st('cursorShow', false);
await page.evaluate((src) => stage.v1(src), 'screenshots/v1/aoife/05b-who-sees-result-scrolled.png');
await st('mode', 'split');
await caption('shareSplit');
await wait(1000);
await st('hl', 'v1', { x: 44, y: 449, w: 310, h: 21 }, '', { old: true, pad: 3 });
const liIdx = await app.evaluate(() => [...document.querySelectorAll('#app li')].findIndex((li) => /credit file/.test(li.textContent)));
await st('hl', 'v2', await wt('rect', '#app li', liIdx), 'Changed in v2', { pos: 'inright' });
await wait(2000);
await v2hl('.data-use', 'New in v2', { pos: 'below' });
await wait(5000);
await st('clearHl');
await st('mode', 'single');
await wait(700);
await st('cursorShow', true);
await click('[data-action="share-save"]', 0, { after: 900 });

// 7. What the bank sees: private, then shared with Alder Bank connected
mark('bank view');
await caption('bank');
await go('bank');
await wait(600);
await wt('reveal', '.concept-caption, .scroll > *:nth-child(2)', 120, 900);
await wait(1800);
const priv = await app.evaluate(() => { const el = [...document.querySelectorAll('#app *')].find((x) => x.children.length === 0 && /Nothing appears here/.test(x.textContent)); if (!el) return null; el.setAttribute('data-wt', 'nothing'); return true; });
if (priv) { await wt('reveal', '[data-wt="nothing"]', 300, 900); await point('[data-wt="nothing"]', 0, 700); }
await wait(2000);
await go('share');
await click('[data-action="share-pick"][data-v="shared"]', 0, { ms: 700, after: 500 });
await click('[data-action="share-save"]', 0, { ms: 700, after: 700 });
await go('bank');
await wait(700);
const obRow = await app.evaluate(() => { const dt = [...document.querySelectorAll('#app dt')].find((x) => /Other accounts/.test(x.textContent)); if (!dt) return false; dt.setAttribute('data-wt', 'ob'); return true; });
if (!obRow) throw new Error('Bank view has no connected-account row.');
await wt('reveal', '[data-wt="ob"]', 420, 1200);
await point('[data-wt="ob"]', 0, 800);
await wait(2800);
await st('cursorShow', false);

// Behind the build (12 s)
mark('behind the build');
await st('mode', 'build');
await caption('build');
await wait(500);
await st('logScroll', 5000);
await wait(200);
await st('term', 'node scripts/check-calc.mjs', CALC_OUT, 2800);
await wait(2400);

// End card
mark('end card');
await st('hideCaption');
await st('card', `<div class="k"><i></i>LARCH BANK</div><h1>Warn early.<br>Explain plainly.<br>Let the customer choose.</h1><p>v1, 27 November · reviewed by two Irish banks · v2, 17 December 2026</p><div class="foot"><span>Larch Bank is fictional. All figures are sample data. Not financial advice.</span><span>BUU44712 · Trinity College Dublin</span></div>`);
await wait(5200);
mark('done');

const tEnd = Date.now() / 1000; // screencast timestamps are wall-clock seconds
await cdp.send('Page.stopScreencast');
await wait(200);
await browser.close();
server.close();

/* ------------------------------------------------------------------ */
/* Encode                                                               */
/* ------------------------------------------------------------------ */
if (frames.length < 10) throw new Error('The screencast produced too few frames.');
const list = frames.map((f, i) => {
  const d = Math.max(0.001, (i + 1 < frames.length ? frames[i + 1].t : tEnd) - f.t);
  return `file '${f.file}'\nduration ${d.toFixed(4)}`;
}).join('\n') + `\nfile '${frames[frames.length - 1].file}'\n`;
const listFile = join(frameDir, 'frames.txt');
writeFileSync(listFile, list);
mkdirSync(dirname(OUT), { recursive: true });
const ff = spawnSync(FFMPEG, ['-y', '-loglevel', 'error', '-f', 'concat', '-safe', '0', '-i', listFile,
  '-vf', `fps=30,scale=${W}:${H}:flags=lanczos,format=yuv420p`,
  '-c:v', 'libx264', '-preset', 'veryfast', '-crf', '18', '-pix_fmt', 'yuv420p', '-movflags', '+faststart', OUT], { stdio: 'inherit' });
rmSync(frameDir, { recursive: true, force: true });
if (ff.status !== 0) throw new Error('ffmpeg failed');
const dur = (tEnd - frames[0].t).toFixed(1);
console.log(`\nSaved ${OUT} (${frames.length} captured frames, about ${dur} s).`);
