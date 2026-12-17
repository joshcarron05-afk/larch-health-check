# Larch Bank mortgage health check: prototype

A clickable prototype of a **customer-run mortgage health check** inside a fictional Irish banking app. It warns a homeowner early, before any missed payment, that their repayment is about to rise when their fixed rate ends. It shows what that could mean in euro, and points them to options and to MABS (the Money Advice and Budgeting Service).

Built as the practical step for BUU44712 Digital Entrepreneurship & AI (Trinity College Dublin). Every design decision, with its reason and evidence, is in [BUILD_LOG.md](BUILD_LOG.md).

> **Larch Bank is fictional. All figures are sample data. Not financial advice.**

## What's in it

| # | Screen | Status |
|---|---|---|
| 1 | Home, with an invitation three months before the fixed rate ends (before the usual fixed-rate letter), "Remind me later" and "Don't show me this again" | Working |
| 2 | Health check questions (step 1 of 2); "Struggling" opens a call-back and MABS route | Working |
| 3 | Your outlook: three euro scenarios, plus "Ask about this outlook" with prepared example answers | Working |
| – | Other accounts (optional, v2): add a fictional second bank (Alder Bank) for a fuller picture, with consent, approval, Manage and Disconnect | **Simulation**, no real connection |
| 4 | What you can do: five options, each with a trade-off and the reason it's shown | Working |
| – | My plan: turn an option into three dated steps before 31 January, with progress shown on the home screen | Working |
| 5 | Who sees your result: private by default, can be changed later | Working |
| 6 | Vision: AI outlook assistant | Static concept |
| 7 | What the bank sees (internal view), following the choice made on screen 5 | Concept |

The site opens on a short **About page** (`index.html`) that explains the problem, how the check works, what's built and the evidence behind it, then links to the prototype (`app.html`).

Screens 3 and 4 have a **"Where this comes from"** panel. It shows how the figures are calculated and links the real Irish rules and services behind the design (MABS, the Central Bank of Ireland and the CCPC), with the date the links were last checked.

A **demo panel** beside the phone (below it on a real phone) lets testers switch between three fictional profiles (Aoife, Ciarán and Niamh), fill in sample answers, simulate the two-week reminder, reset the demo and jump to any screen. The demo date is fixed at 31 October 2026. The real date is never used.

**How the AI is used:** every figure comes from the standard annuity formula in `js/calc.js`. The "Ask about this outlook" answers are prepared templates filled in with the customer's figures. They are clearly labelled, and there are no live model calls or API keys.

**Open banking is a simulation.** The optional "Add accounts you hold elsewhere" step uses a fictional bank and fixed sample data. There are no real bank connections, no sign-in, no input fields and no API calls, and every screen it uses is labelled "Simulation".

**Not tested by this prototype:** whether sending the invitation on **payday** increases take-up (Part 2 action plan). That needs a live pilot.

## Run it locally

You only need a web browser. A local web server is recommended so that the fonts load exactly as they will online.

**Option A: Python** (installed on most Macs and Linux machines)

```bash
cd larch-health-check
```

```bash
python3 -m http.server 8080
```

Then open <http://localhost:8080> in your browser.

**Option B: Node.js**

```bash
npx serve -l 8080 .
```

**Option C: no tools at all.** Double-click `index.html` for the About page, or `app.html` to go straight to the prototype. Everything works, though some browsers block local fonts from `file://` pages and fall back to a system font.

Choices are saved in your browser's local storage only. Use **Reset demo** in the demo panel to start again.

## Check the figures and the flows (optional)

Needs [Node.js](https://nodejs.org) 18 or later.

```bash
node scripts/check-calc.mjs
```

This checks every repayment, rise, saving and share of take-home pay for all three profiles against the expected figures (e.g. €1,156 → €1,309, +€153; re-fix saving €91).

For the click-through test and the screenshots, install Playwright once:

```bash
npm install
```

```bash
npx playwright install chromium
```

Then:

```bash
node scripts/flow-test.mjs
```

```bash
node scripts/screenshots.mjs screenshots/v2
```

`flow-test.mjs` clicks through every flow: the reminder and "Don't show me this again", the questions, the struggling route, the outlook, the assistant, call-backs, sharing and withdrawing, the open-banking simulation for all three profiles, screen 7, and running with storage blocked. It also fails if the page makes any request beyond the local test server. `screenshots.mjs` saves a 2× image of every screen and state into the folder you name.

## Deploy it for free

It's a static site with no build step, so the whole folder is the website.

### GitHub Pages

1. Create a free account at <https://github.com> if you don't have one.
2. Click **New repository**. Name it, for example, `larch-health-check`, set it to **Public** and click **Create repository**. Don't add a README.
3. From this folder, push the code. Replace `YOUR-USERNAME` with your GitHub username:

   ```bash
   git remote add origin https://github.com/YOUR-USERNAME/larch-health-check.git
   ```

   ```bash
   git push -u origin main --tags
   ```

4. On GitHub, open the repository's **Settings → Pages**.
5. Under **Build and deployment**, set **Source** to **Deploy from a branch**, choose **main** and **/ (root)**, then click **Save**.
6. Wait a minute or two and refresh. The page shows your link, for example `https://YOUR-USERNAME.github.io/larch-health-check/`.

To update the site later, commit and push again. Pages redeploys automatically.

### Netlify (drag and drop)

1. Go to <https://app.netlify.com/drop> and sign up for a free account.
2. Drag the whole `larch-health-check` folder onto the page.
3. Netlify gives you a link straight away, such as `https://random-name.netlify.app`. You can rename it under **Site configuration → Change site name**.

To update the site, drag the folder again under **Deploys**.

## Versions and evidence

- Versions are git tags:
  - `v1`: the 27 November 2026 build (commit `ce024e4`). It was reviewed by the first interviewee around 2 December 2026 and by the second on 15 December 2026. Its screenshots were captured on 17 December 2026 from that commit.
  - `v2`: changes after that feedback (17 December 2026).
- To see one: `git checkout v1`, then `git checkout main` to come back.
- Screenshots of each version are in `screenshots/<version>/`.
- Changes made after feedback are recorded in the change log at the end of [BUILD_LOG.md](BUILD_LOG.md).

## Project structure

```
index.html              About page (where a shared link lands)
app.html                the prototype: phone frame + demo panel
css/styles.css          colours, fonts, layout
js/calc.js              repayment calculations (annuity formula, rounding rule), simulated other-bank facts
js/profiles.js          the three fictional test profiles, with sample Alder Bank data
js/content.js           wording that responds to the customer, plan steps, sources + checked date
js/app.js               screens, navigation, saved state
fonts/                  Inter and Space Grotesk (SIL Open Font License)
scripts/check-calc.mjs  figure checks
scripts/flow-test.mjs   click-through test
scripts/screenshots.mjs screenshot every screen
BUILD_LOG.md            design decisions, reasons and evidence
```

## Keeping the sources up to date

The source links and their "Checked" date are kept in one place: `SOURCES` and `SOURCES_CHECKED` in `js/content.js`. When you re-check the links, update the date there. It appears on screens 3 and 4 and on the About page.

The About page's "build log" link points at `BUILD_LOG.md` on GitHub (`joshcarron05-afk/larch-health-check`), where it displays formatted. The repository must be public for visitors to open it. If the repository moves or is renamed, update that link in `index.html` and in `scripts/flow-test.mjs`.

## Privacy

No real personal or financial data is used anywhere. The prototype sends nothing over the network: there are no analytics, no external scripts and no API calls, and the open-banking step is only a simulation. The only outgoing links are to public pages of MABS, the Central Bank of Ireland and the CCPC, which open in a new tab.

## Credits

Fonts: [Inter](https://github.com/rsms/inter) and [Space Grotesk](https://github.com/floriankarsten/space-grotesk), both under the SIL Open Font License 1.1 (see `fonts/`).
