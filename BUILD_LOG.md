# Build log: Larch Bank mortgage health check prototype

> Design options were developed with the help of AI tools (Claude and Claude Code). I reviewed them and made the final decisions recorded here.

This log records each design decision in the prototype, the reason for it and the evidence it comes from. Evidence is cited by **evidence card number (E1–E24)** and **cluster (A–D)** from Part 2, Appendix B, and by the published sources cited in Part 2. Feedback on v1 is cited by card number only: G cards from the first interviewee's review and F and W cards from the second interviewee's. No interview content is quoted or paraphrased here, because this repository is public.

Clusters (Part 2, Appendix B2): **A** Reaching the right borrower · **B** The business case is real but modest · **C** Knowing creates obligations · **D** AI's role: explain now, anticipate later.

Larch Bank is fictional. All figures are sample data. Not financial advice.

---

## Status

| Version | Date | State |
|---|---|---|
| pre-v1 | 24 Nov 2026 | Screens 1–5 working, screens 6–7 as concepts. Personalised outlook lines are **DRAFT** (D-15) and awaiting wording review before v1 is tagged. |
| pre-v1 (additions) | 27 Nov 2026 | Added "Why you're seeing this" (D-32), "Where this comes from" (D-33), "My plan" (D-34) and an About page (D-35). The "why" lines are also **DRAFT**. |
| v1 | 27 November 2026 | The 27 November 2026 build: git tag `v1` (commit `ce024e4`). It includes D-32 to D-35, and the D-15 and D-32 lines in the wording they had then. Reviewed by the first interviewee around 2 December 2026 (cards G1–G4) and by the second interviewee on 15 December 2026 (F and W cards). Screenshots of every screen for all three profiles were captured on 17 December 2026 from the v1 commit and are in `screenshots/v1/`. |
| v2 | 17 December 2026 | Changes after feedback on v1 (D-37 to D-40, and the change log at the end): git tag `v2`. Adds an optional open-banking **simulation**. Its personalised lines are **DRAFT** (D-40). Screenshots of every screen for all three profiles are in `screenshots/v2/`. |

---

## Decisions

### Approach and scope

**D-01 · Static site in plain HTML, CSS and JavaScript**
- *Decision:* No framework, no build step and no server. Screens are hash routes (`#/home`, `#/questions` and so on). State is saved in `localStorage` inside try/catch, so the prototype still works when storage is blocked. Fonts are self-hosted, so there are no external requests.
- *Reason:* The prototype has to be free to host, easy to link from the report and readable by anyone checking the code. Five screens don't need a framework.
- *Evidence:* Part 2 action plan (a working prototype with a link kept as evidence).

**D-02 · Working screens 1–5, concept screens 6–7**
- *Decision:* Build screens 1–5 as a clickable app. Screen 6 (vision) and screen 7 (bank view) are concept screens with a clear banner.
- *Reason:* Keeps what was built separate from what is only imagined.
- *Evidence:* Part 2 action plan and Appendix F; E18; clusters C and D.

**D-03 · Fictional bank, fictional people, sample data only**
- *Decision:* "Larch Bank", three invented profiles and a disclaimer on every screen: "Larch Bank is fictional. All figures are sample data. Not financial advice."
- *Reason:* Testers can try it without entering anything personal, and no real person or bank is represented.
- *Evidence:* Part 2 action plan; module ethics guidance.

### Screen 1: Home with invitation

**D-04 · Invite the customer three months before the fixed rate ends**
- *Decision:* A message card on the home screen reads "Your fixed rate ends in 3 months, on 31 January". The demo's "today" is fixed at **31 October 2026** and shown in the demo panel. The real date is never used. After the simulated two weeks, the card says "in 11 weeks".
- *Reason:* The bank chooses a known, dated moment, but the customer chooses whether to run the check. Fixing the demo date makes the card read the same for every tester on every day.
- *Evidence:* E3, E13, E19; cluster A; Part 2 insight 1 (B3).

**D-05 · Say privacy and effort up front on the card**
- *Decision:* "It takes about two minutes, and only you see the result unless you choose to share it."
- *Reason:* The invitation has to answer the trust question before the customer commits.
- *Evidence:* E14; clusters A and C.

**D-06 · "Remind me later" repeats once only**
- *Decision:* The card collapses to "We'll remind you once, on 14 November." After two weeks (the demo panel button "Simulate 2 weeks later"), the card appears once more with "Not now" instead of a snooze, and says it won't remind again. The check is always available from the mortgage tile ("Mortgage health check: not run · Run it"). *Changed in v2: see D-38.*
- *Reason:* A light nudge that doesn't nag, and the tool stays customer-run.
- *Evidence:* E13, E16, E19; cluster A.

**D-07 · Payday timing is not tested by the prototype**
- *Decision:* The invitation isn't tied to payday in the prototype. This is recorded as untested here and in the README.
- *Reason:* A clickable prototype with a fixed demo date can't show whether payday timing raises take-up. That needs a live pilot.
- *Evidence:* Part 2 action plan and insight 1; Olafsson and Pagel (2025); cluster A.

### Screen 2: Questions (step 1 of 2)

**D-08 · Reassurance comes before the questions**
- *Decision:* The first thing on the screen: "There are no right or wrong answers. Your answers are used only for this check, and running it doesn't affect your credit file."
- *Reason:* Customers need to know what happens to their answers before giving them.
- *Evidence:* E14, E16; cluster C.

**D-09 · Pre-filled account data plus three forward-looking questions**
- *Decision:* A panel headed "Already filled in from your accounts" (balance, term, rate, salary over the last 3 months) and three one-tap questions: income change, other costs rising (multi-select, where "None" is exclusive) and how comfortable the customer feels. "See my outlook" stays disabled until all three are answered.
- *Reason:* The bank already has the account data. What it lacks is what the customer expects to change.
- *Evidence:* E2, E6; cluster D.

**D-10 · Sample answers come from the demo panel, not pre-selected in the app**
- *Decision:* Answers start empty. The demo panel has a "Fill this profile's sample answers" button.
- *Reason:* An app that pre-selects how someone feels about their repayments would suggest the bank had already judged them. Testers should give their own answers. *This changed from the original plan, where the struggling profile had "Struggling" pre-selected.*
- *Evidence:* E14, E16; cluster C.

**D-11 · "Struggling" goes straight to a support route**
- *Decision:* Tapping "Struggling" opens a "Support, at your pace" screen with a call-back request and MABS first. It says the answer hasn't been shared with anyone. "See my outlook anyway" is still available.
- *Reason:* Someone who says they are struggling needs a route to help before figures. Keeping the outlook available leaves them in control.
- *Evidence:* E8, E13; cluster A; Moorhouse et al. (2023).

### Screen 3: Outlook (step 2 of 2)

**D-12 · Three euro scenarios, not a risk score**
- *Decision:* Today, after the fixed rate ends, and if rates rise by 1 point. Each is shown in euro per month and as a share of take-home pay, with purple bars and no red/amber/green colours. A label reads "Scenarios, not predictions", and the footnote reads "These are scenarios, not predictions."
- *Reason:* Concrete amounts are easier to act on than a score, and a score would read as a judgement about the customer.
- *Evidence:* E16, E21; cluster D; Part 2 section 3 (lenders).

**D-13 · Wording that doesn't overstate certainty**
- *Decision:* "Your repayment will rise by about €153 a month if you move to our variable rate of 4.15%." The rate-rise caption reads "An illustrative rise of 1 percentage point, not a forecast."
- *Reason:* The move to the variable rate is contractual, so "will rise ... if" is accurate. The 1-point rise is a stress test, not an outlook, so it shouldn't sound like a forecast.
- *Evidence:* E21; cluster D.

**D-14 · All figures come from the standard annuity formula, and on-screen differences add up**
- *Decision:* `js/calc.js` calculates every repayment live. Repayments are rounded to the nearest euro, and every rise or saving shown is worked out from those rounded figures. For example, the re-fix saving is €1,309 − €1,218 = **€91**, while the unrounded figures would give €90.29. `scripts/check-calc.mjs` checks all three profiles and the re-fix figure.
- *Reason:* The figures must come from ordinary calculations, never from AI, and a customer checking the subtraction must get the number on screen.
- *Evidence:* E7; cluster D; Part 2 Appendix F note.

**D-15 · A plain-language line that responds to the answers (DRAFT WORDING)**
- *Decision:* One sentence for each combination of the income and costs answers, plus a second sentence when the customer chose "A bit tight". The templates are in `js/content.js` and marked `DRAFT`. **The wording awaits review before v1.**
- *Reason:* The outlook should reflect what the customer said, in a calm tone. Because tone is a risk control, the wording is reviewed before it is fixed.
- *Evidence:* E16; clusters A and D.

**D-16 · Take-home pay is assumed and stated**
- *Decision:* Aoife's take-home pay is €3,600 a month, shown in the footnote. Each profile states its own figure.
- *Reason:* Shares of take-home pay are only meaningful if the assumption is visible.
- *Evidence:* Part 2 Appendix F.

### "Ask about this outlook"

**D-17 · Prepared example answers, not a live model**
- *Decision:* Four suggested questions: "Why is my repayment going up?", "What is a variable rate?", "What happens if I can't pay?" and "How does re-fixing change this?". Each answer is a fixed template filled in with the customer's own figures. The sheet is labelled "Example answers, prepared in advance. Not generated live. The figures come from standard repayment calculations, not from AI." Free-text input is visibly disabled. There are no API keys and no model calls.
- *Reason:* AI's near-term role is explaining, not calculating, and a misleading explanation is a risk. Prepared answers show the explaining role without that risk.
- *Evidence:* E7, E16; cluster D; Part 2 section 3 (emerging technology) and action plan.

**D-18 · "What happens if I can't pay?" points to help and promises nothing**
- *Decision:* The answer points to the call-back (sharing only the request and time) and to MABS (free, independent, no need to tell the bank). It says the check can't tell the customer what the outcome would be. Call-back and MABS buttons appear under the answer.
- *Reason:* Promising an outcome would mislead, and the next step should stay light-touch.
- *Evidence:* E16, E24; clusters A and C.

### Screen 4: What you can do

**D-19 · Five options at most, led by those that lower the payment, each with one trade-off line**
- *Decision:* In order: (1) fix your rate again (3 years at 3.45%, saves about €91 a month); (2) spread it over a longer term; (3) talk to us early (call-back); (4) MABS; (5) review your spending. Each has one line headed "Trade-off", "What it shares" or "Good to know".
- *Reason:* Payment size strongly drives default, so options that lower the payment come first. Showing each one's trade-off keeps the advice honest.
- *Evidence:* Part 2 section 3 (lenders); Fuster and Willen (2017); E24.

**D-20 · Term extension of 5 years on the variable rate**
- *Decision:* For Aoife, adding 5 years gives about €1,179 a month instead of €1,309 (about €130 less), with the trade-off of about €33,400 more interest overall (rounded to the nearest €100). It notes that it needs a conversation with the bank.
- *Reason:* Part 2 names a longer term as a payment-lowering option. Five years is an illustrative choice, and the extra interest makes the trade-off concrete.
- *Evidence:* Part 2 section 3 (lenders); Fuster and Willen (2017).

**D-21 · MABS as an independent route**
- *Decision:* "You don't need to tell us you've contacted them." The option links to mabs.ie in a new tab, and its "Good to know" line says MABS is separate from the bank.
- *Reason:* Customers who don't trust the bank need a route that doesn't go through it.
- *Evidence:* Cluster A; Part 2 section 3 (society); Moorhouse et al. (2023).

**D-22 · Spending line from each profile's data**
- *Decision:* For example, "Your energy spend is up 18% on last year" for Aoife, and childcare up 22% for Niamh.
- *Reason:* Ties the option to the customer's own spending, matching the concept screen.
- *Evidence:* Part 2 Appendix F; E2.

### Call-backs

**D-23 · A call-back is a separate, explicit consent that shares only the request and the time**
- *Decision:* Requesting a call-back (from screen 4, the struggling route or the assistant) opens a sheet with three times: weekday mornings, weekday afternoons or weekday evenings. It states: "only your request and the time you choose ... It doesn't share your health-check outlook or answers." The saved record holds only the time. On screen 7 with a private result, the bank sees "A call-back was requested. No health-check details shared." The request can be cancelled from the home screen. If a private customer has asked for a call-back, the "Keep it private" text notes "apart from the call-back you asked for."
- *Reason:* **Building the prototype exposed a conflict in the concept.** Screen 7 promised that with a private result the bank wouldn't even know a check had been run. But asking for a call-back from inside the check tells the bank something. Treating the call-back as its own narrow consent keeps the private result private while still letting the customer ask for help.
- *Evidence:* E15, E24; cluster C; Part 2 insight 2.

### Screen 5: Who sees your result

**D-24 · Private by default, sharing is an explicit choice that can be changed or withdrawn**
- *Decision:* "Keep it private" (labelled Default) or "Share with our support team", followed by "What sharing means": the bank sees the outlook and answers, nothing more; it doesn't change the rate, limits or credit file; it can be withdrawn at any time. The choice is saved, and the home mortgage tile then shows "Health check: Private · Change" (or "Shared with support team · Change"), which reopens this screen. Withdrawing shows "Sharing withdrawn. Your result is private again." *Changed in v2: see D-37.*
- *Reason:* Who sees the result is the tool's central design question. Making it the customer's explicit choice lets the prototype test whether customers understand and value that choice. Whether a bank could offer it is a question for Compliance and Data Protection.
- *Evidence:* E14, E15, E24; cluster C; Part 2 insight 2.

### Screens 6 and 7: concepts

**D-25 · Screen 6, the vision of the AI outlook assistant, is static and labelled**
- *Decision:* A banner reads "VISION · NOT PART OF THE PROTOTYPE". It shows interest rates, the customer's sector and living costs feeding an example explanation for Aoife. A caption says the figures would still come from standard calculations. The input is disabled.
- *Reason:* Shows the "anticipate later" layer without implying it was built.
- *Evidence:* E20, E21; cluster D; Part 2 insight 4.

**D-26 · Screen 7, what the bank sees, follows the choice made in the demo**
- *Decision:* A banner reads "CONCEPT · INTERNAL VIEW · NOT PART OF THE WORKING PROTOTYPE". Both states are shown, with the state that matches the demo first and marked "current state in this demo", and the other dimmed. Shared: a summary card with the outlook, the answers, any call-back and a suggested next step, plus "Shared by the customer for support only. Not used for credit decisions, limits or pricing." Private: "Nothing appears here"; only anonymous totals (checks run, steps taken) are kept for the pilot, plus the call-back-only card if one was requested.
- *Reason:* A prototype that shows what the bank sees, or doesn't see, makes the privacy choice concrete.
- *Evidence:* E17, E18; clusters B and C.

### Test profiles and demo controls

**D-27 · Three fictional test profiles**

| Profile | Balance / term | Fixed → variable | Take-home | Today → after fixed ends | 1-point rise | Re-fix saving |
|---|---|---|---|---|---|---|
| Aoife (default) | €238,400 / 24 yrs | 2.95% → 4.15% | €3,600 | €1,156 → €1,309 (+€153) | €1,444 (+€288) | €91 |
| Ciarán (comfortable) | €152,000 / 18 yrs | 3.10% → 4.15% | €4,800 | €919 → €1,000 (+€81) | €1,081 (+€162) | €54 |
| Niamh (struggling) | €265,000 / 27 yrs | 2.65% → 4.15% | €3,100 | €1,146 → €1,361 (+€215) | €1,516 (+€370) | €103 |

- *Decision:* As above. All fixed rates end on 31 January 2027. Ciarán's rise was first estimated at €78 in planning. Recalculation gave **€81**, which is now covered by `scripts/check-calc.mjs`.
- *Reason:* Lets others try a typical case, a comfortable case and a struggling case without entering personal data.
- *Evidence:* Part 2 action plan (testing with fictional profiles).

**D-28 · Demo controls sit outside the phone frame**
- *Decision:* A panel beside the phone (below it on a real phone) shows the demo date, a profile switcher (switching restarts the demo), "Fill this profile's sample answers", "Simulate 2 weeks later", "Reset demo" and links to every screen, including concept screens 6 and 7.
- *Reason:* Keeps test tools visibly separate from what a customer would see.
- *Evidence:* Part 2 action plan.

**D-29 · Decorative parts are inert**
- *Decision:* The bottom navigation (Payments, Insights, Help), the Everyday/Savings tabs, "Compare fixed rates" and "Open Insights" are visibly dimmed and do nothing.
- *Reason:* They place the check inside a familiar banking app without building more than the test needs.
- *Evidence:* Part 2 action plan ("where it fits").

### Design system and access

**D-30 · Look and accessibility**
- *Decision:* Deep purple #6E1F86, magenta accent #C2187A, text #1B1F1E / #4A5451, background #F7F5F8; Space Grotesk for headings and Inter for body text. The phone frame is 390×844 on desktop and full-screen on a real phone. Basics: headings receive focus on each screen change, chips and choices use radio and pressed states, the Escape key closes sheets, and the colour contrast is readable.
- *Reason:* Matches the Part 2 concept screens and keeps a calm, non-alarming tone.
- *Evidence:* Part 2 Appendix F; E16.

### Additions before v1: explanation, sources, follow-through

These four additions raise the depth of the prototype in explanation, transparency and follow-through, while keeping the existing design and decisions. Free-text chat, a custom-numbers mode and extra questions were deliberately left out (D-36).

**D-32 · "Why you're seeing this" on the invitation and on every option (DRAFT WORDING)**
- *Decision:* A short line, marked with an info icon, below the invitation text ("You're seeing this because your fixed rate ends on 31 January.") and on each of the five option cards on screen 4. The option lines come from the profile and answers. Examples: "Shown first because it lowers your monthly repayment and keeps it the same for 3 years, even if rates rise."; "Shown because you said repayments feel a bit tight."; "Shown because your energy spend is up 18% on last year." The templates are in `js/content.js` and marked `DRAFT`. The option order itself doesn't change with the answers (D-19), so the line explains the order rather than reshuffling it.
- *Reason:* A customer who can see why the bank is showing them something can judge it, instead of wondering what the bank has concluded about them. Because these lines speak about the customer's own situation, their tone is reviewed with the D-15 lines.
- *Evidence:* E14, E16; cluster C.

**D-33 · "Where this comes from" panel on screens 3 and 4**
- *Decision:* A collapsible panel, closed by default, near the end of the outlook and options screens. It says the figures are sample data for a fictional bank, gives the inputs used, and shows the standard repayment (annuity) formula in plain terms, with "No figure comes from AI". It links four real sources, each with a one-line explanation: MABS (mortgage arrears help), the Central Bank of Ireland's mortgages and financial difficulty page, the Central Bank's Consumer Protection Code, and the CCPC's guide to switching your mortgage. It says these are real organisations that Larch Bank isn't connected to, and ends with "Checked 27 November 2026". The links and the date are kept in one place in `js/content.js` (`SOURCES`, `SOURCES_CHECKED`).
- *Reason:* Showing where figures and rules come from makes the outlook checkable and keeps the line between sample data and real help clear. Keeping it collapsed stops it crowding the screen for customers who don't need it.
- *Evidence:* E7, E14; clusters C and D; Part 2 section 3 (society: MABS as an independent route).
- *Note on the Central Bank link:* see "What building the prototype exposed", item 7.

**D-34 · "My plan": dated steps before 31 January**
- *Decision:* Each option on screen 4 has "Add to my plan". The plan holds one option at a time; adding another replaces it, and the button reads "Make this my plan instead". Each plan has three steps with demo due dates relative to 31 October, all before 31 January: 15 Nov, 30 Nov, 15 Dec, 31 Dec or 15 Jan. For re-fixing, the steps are: compare fixed rates by 15 December (linked to the CCPC switching guide), request a call-back by 31 December, and decide and confirm by 15 January. The plan screen shows "1 of 3 steps done" with a progress bar and "Mark step done" / "Undo" for each step. A call-back step completes itself when a call-back is requested, and reopens if the request is cancelled. A step past its date says "This date has passed. You can still do it." The plan is saved in `localStorage`, and the home mortgage tile shows "Your plan: 1 of 3 done · View". The plan screen says: "Only you can see your plan. It isn't shared with us, even if you share your health-check result." It never appears on screen 7.
- *Reason:* Next steps taken is one of the measures of whether the check helps, so the prototype should help people follow through, not only show options. One plan at a time keeps it simple. Keeping the plan private matches the privacy design of the check: only anonymous totals of steps taken would be counted for the pilot (D-26).
- *Evidence:* E17; clusters B and C.

**D-35 · An About page before the prototype**
- *Decision:* `index.html` is now a short landing page, and the prototype moves to `app.html`, so a shared link lands on the explanation first. The page covers the problem in two sentences, how it works in three steps, what's built and what's only a concept, how AI is used, the evidence base (an interview with a Treasury manager at an Irish bank, described by role only, plus the Central Bank and research sources cited in Part 2), a link to this build log, the four real sources with their checked date, and the fictional-data disclaimer. It doesn't quote or paraphrase the interview or name the bank. The demo panel links back to it ("About this prototype").
- *Reason:* People trying the prototype, including the interviewee and markers, need the context before the phone screen, and the evidence base should be visible without opening the report.
- *Evidence:* Part 2 action plan; module interview-ethics guidance; D-31.
- *Changed after v2 (17 December 2026):* the "build log" link now opens this file on GitHub (`joshcarron05-afk/larch-health-check`), not the raw file. On GitHub Pages the raw file opens as unformatted plain text; GitHub displays it formatted. It opens in a new tab and needs the repository to be public.

**D-36 · Deliberately left out for now**
- *Decision:* No free-text chat, no mode for entering your own numbers, and no extra questions.
- *Reason:* Free-text chat would need live AI, which would go against keeping AI to prepared explanations (D-17). Entering custom numbers would invite real personal data into a prototype built on fictional profiles (D-03). More questions would lengthen a check designed to take two minutes.
- *Evidence:* E7, E16; cluster D; D-03, D-17.

### Changes after feedback on v1 (v2)

Version 1, the 27 November 2026 build, was reviewed by the first interviewee around 2 December 2026 (cards G1–G4) and by the second interviewee on 15 December 2026 (F and W cards). These four changes respond to those reviews. Each cites its feedback cards only. The before-and-after table is in "Change log after feedback" below.

**D-37 · "Who sees your result": a narrower credit-file claim and a plain note on data use**
- *Decision:* The "What sharing means" list now reads: "We see your outlook and your answers, nothing more."; "Running this check doesn't affect your credit file."; "You can withdraw it at any time." The v1 bullet "It doesn't change your rate, limits or credit file." is removed. A new card, "How your data is used", says: "No one at Larch Bank sees your result or your answers unless you choose to share them." It makes no claim about credit decisions. If another bank's accounts are connected (D-40), the first bullet adds "and what your connected Alder Bank account showed".
- *Reason:* The v1 bullet promised more than the check itself can guarantee: rates and limits depend on other things the customer does with the bank. The new wording only claims what running the check does and doesn't do. The data-use note answers the question of who at the bank can see the result, in plain words, on the screen where the choice is made. An earlier v2 draft of the note also said "Your result isn't used for credit decisions."; that sentence was removed on 17 December 2026, because, like the v1 bullet, it promised more than the check itself can guarantee.
- *Evidence:* F4, F6, G3; refines D-24.

**D-38 · The invitation says where it sits next to the usual letter, and can be turned off**
- *Decision:* The invitation card adds: "This comes before our usual letter about your fixed rate ending, so you have more time to plan." Below "Run my health check" and "Remind me later" there is a text button, "Don't show me this again", and the small print reads "If you choose "Remind me later", we'll remind you once, in two weeks." On the one repeat reminder, the second button is now "Don't show again" (it was "Not now"). Either way the card goes, a message confirms "We won't show this again. You can still run the check from your mortgage tile.", and the tile shows "Mortgage health check: not run · Run it".
- *Reason:* The check is an extra contact before a letter the customer would get anyway. Saying so explains why it arrives now and makes clear it doesn't replace the letter. A customer who doesn't want it should be able to say so the first time, not only after a reminder.
- *Evidence:* F3; refines D-04, D-06.

**D-39 · The outlook says the scenarios can be wrong**
- *Decision:* Directly below the three scenarios, with an info icon: "These scenarios can be wrong. If anything changes, talk to us or MABS."
- *Reason:* "Scenarios, not predictions" (D-13) explains what the figures are, but not what to do if life doesn't follow them. The line points to both the bank and an independent route, the same pair offered elsewhere (D-18, D-21).
- *Evidence:* F11; D-13.

**D-40 · Optional open banking, as a labelled simulation (DRAFT WORDING for the personalised lines)**
- *Decision:* Below the scenarios on the outlook, an optional card: "Add accounts you hold elsewhere for a fuller picture (optional)", with "See what's shared". It is a **simulation**: there are no real bank connections, no API calls, no sign-in and no input fields. The other bank is fictional (Alder Bank), and its account data is fixed sample data in `js/profiles.js`. Every place the simulation appears is labelled "Simulation": the outlook card or connected chip, the home tile row and the bank-view row carry a dashed "Simulation" label, and the consent, approval and Manage screens carry a striped banner: "SIMULATION · No real bank is connected and nothing is sent anywhere".
  - *Consent screen* (`#/connect`): what we'd see (current accounts and credit cards: balances and transactions, read-only); what we wouldn't see or do (the mortgage account itself, making payments or moving money); access lasts 180 days, then ends unless renewed; it can be withdrawn at any time from the home screen; what we find follows the choice on "Who sees your result?". Buttons: "Continue to Alder Bank" or "Not now".
  - *Approval screen* (`#/connect-approve`): one simulated Alder Bank page listing current accounts and credit cards as read-only, payments as not allowed, and access until 29 April 2027 (180 days after the demo date). It says that in a real connection you would sign in to Alder Bank here, and that this simulation has no sign-in and sends nothing anywhere. Buttons: "Approve" or "Cancel".
  - *After approval:* back to the outlook, where the card becomes a "Connected: Alder Bank" chip and one extra line. The line is chosen by code from facts worked out in `js/calc.js` (`otherAccountFacts`) and worded in `js/content.js` (`otherAccountLine`, marked DRAFT):
    - Aoife: her salary is paid into Alder Bank and matches the take-home pay used (within 2%), so her outlook doesn't change.
    - Ciarán: nothing found that changes the outlook.
    - Niamh: her Alder Bank credit card balance has gone up in each of the last 4 months. The line says so calmly ("That often happens when costs rise, and it's worth looking at now, while there's time.") and links to the options screen. A balance counts as rising only after 3 or more consecutive monthly rises.
  - None of the figures on the outlook change, and no figure comes from AI.
  - *Home tile:* "Other accounts: 1 connected · Manage". The Manage screen (`#/accounts`) shows the connection date, access-until date, what is and isn't shared, and whether the result is currently private or shared, with "Disconnect Alder Bank". Disconnecting, resetting the demo or switching profile removes the connection.
  - *Follows the share choice:* the share screen mentions the connected account when there is one. Screen 7 shows an "Other accounts" row (labelled Simulation) only if the result is shared and an account is connected. With a private result, nothing about the other bank appears.
- *Reason:* A check that only sees one bank's accounts can miss what is happening elsewhere. Keeping it optional, after the outlook, means the core check stays two minutes and works without it, and keeps the core journey simple, with a clear route to support. Building it as a clearly labelled simulation lets the flow and the consent wording be tested without real data or real connections (D-03). Making the extra data follow the same share choice as the result keeps one privacy rule for everything the check knows (D-23, D-24). The personalised lines speak about the customer's own spending, so their tone is a risk control and they stay DRAFT until reviewed (D-15).
- *Evidence:* F7, W3, G4; tone E16; privacy rule cluster C.

### Repository

**D-31 · Public repository rules**
- *Decision:* Evidence is cited by card number and cluster only, with no quotes or paraphrases of the interview. Part 1, Part 2 and the rubric aren't committed, and `.gitignore` excludes PDF and Word files.
- *Reason:* Interview records shouldn't be published.
- *Evidence:* Module interview-ethics guidance.

---

## What building the prototype exposed

These issues weren't visible in the static concept screens. They surfaced when the screens had to work together.

1. **The call-back vs. private conflict** (D-23). Screen 7's promise that the bank doesn't see that a check was run couldn't hold once the check offered a call-back. This sharpens cluster C: privacy has to be designed for each thing shared, not as one switch.
2. **Rounding** (D-14). The exact saving (€90.29) and the on-screen subtraction (€91) disagreed. Customers check arithmetic, so on-screen figures must add up.
3. **Certainty in wording** (D-13). "Likely to rise" and "based on the current outlook for interest rates" in the concepts implied forecasts, which contradicts "scenarios, not predictions".
4. **Missing trade-offs** (D-19). Part 2 section 3 calls for each option to show its trade-offs, but concept screen 4 didn't.
5. **Timing copy** (D-04). The concept card named a date, while the action plan named "3 months". Fixing the demo date made both consistent.
6. **"Change this in Settings"** (D-24) pointed to a screen that didn't exist. The change now lives on the mortgage tile.
7. **The rules had changed since the concept was drawn** (D-33). When the sources were checked on 27 November 2026, the Central Bank's Code of Conduct on Mortgage Arrears turned out to have been revoked in March 2026. Its protections now sit in the Consumer Protection Code as the conduct requirements for mortgage arrears. The panel links the Central Bank's current pages and explains the change rather than linking the old code. Sources in a tool like this need a checked date and a re-check routine.
8. **Connected data needs the same privacy rule as the result** (D-40). Adding a second bank's accounts raised a question the v1 screens never had to answer: if the result is private but an account is connected, can the bank see what the other account showed? The simulation applies the one rule (it follows "Who sees your result?"), and the consent, Manage and share screens all have to say so.
9. **A pattern needs a threshold, and someone has to own it** (D-40). Aoife's sample card balance also went up last month. Flagging every rise would make the line noisy and alarming, so the simulation only mentions a balance after 3 consecutive monthly rises. Any threshold is a judgement about what the bank has noticed and what it says about it, which is cluster C in practice.

---

## Open items

- [ ] Review and approve the DRAFT personalised lines (D-15, `js/content.js`).
- [ ] Review and approve the DRAFT "why" lines (D-32, `js/content.js`).
- [ ] Open each source link in a browser to confirm it (D-33), and update `SOURCES_CHECKED` if the date changes.
- [x] Tag `v1`, then save screenshots to `screenshots/v1/` with `node scripts/screenshots.mjs screenshots/v1`.
- [ ] Review and approve the DRAFT open-banking lines (D-40, `js/content.js`: `otherAccountLine` and `otherAccountStaffLine`).
- [x] Screen 7 still tells staff "Not used for credit decisions, limits or pricing." (D-26). It is kept as an instruction to staff, but after D-37 it says more than the customer is told. Decide whether to keep it, and confirm with Compliance whether a bank could commit to it. Removed on 17 December 2026 for the same reason as D-37.
- [x] Tag `v2`, then save screenshots to `screenshots/v2/`.

## Change log after feedback

Feedback on v1 (tag `v1`, the 27 November 2026 build), from the first interviewee around 2 December 2026 and the second on 15 December 2026, led to v2 (tag `v2`). The v1 screenshots were captured on 17 December 2026 from the v1 commit. Screenshot paths are for Aoife unless stated. The same shots exist for `ciaran/` and `niamh/`.

| Change | Reason / feedback | Before (v1) | After (v2) |
|---|---|---|---|
| "Who sees your result": the credit-file claim is narrowed to "Running this check doesn't affect your credit file." A "How your data is used" note says no one at the bank sees the result unless you share it (D-37). | F4, F6, G3 | "It doesn't change your rate, limits or credit file." No data-use note. `screenshots/v1/aoife/05b-who-sees-result-scrolled.png` | `screenshots/v2/aoife/05b-who-sees-result-scrolled.png` |
| Invitation: says it comes before the usual fixed-rate letter, and adds "Don't show me this again" next to "Remind me later". The repeat reminder's "Not now" becomes "Don't show again" (D-38). | F3 | No mention of the letter; turning it off was only possible on the repeat reminder ("Not now"). `screenshots/v1/aoife/01-home-invitation.png`, `01c-home-reminder-repeat.png` | `screenshots/v2/aoife/01-home-invitation.png`, `01c-home-reminder-repeat.png`, `01d-home-after-dont-show-again.png` |
| Outlook: "These scenarios can be wrong. If anything changes, talk to us or MABS." below the scenarios (D-39). | F11 | Not present. `screenshots/v1/aoife/03b-outlook-scrolled.png` | `screenshots/v2/aoife/03f-outlook-caveat-and-other-accounts.png` |
| Optional open banking, as a labelled simulation with a fictional Alder Bank: consent, one approval screen, a "Connected: Alder Bank" chip with one DRAFT line per profile, a home-tile row with Manage and Disconnect, and screen 7 shows it only if shared (D-40). | F7, W3, G4 | Not present. | `screenshots/v2/aoife/09-sim-connect-consent.png` to `09f-sim-manage-accounts.png`; `screenshots/v2/niamh/09d-sim-outlook-connected.png`; `screenshots/v2/aoife/05d-who-sees-result-connected.png`; `screenshots/v2/niamh/07d-bank-view-shared-connected.png` |

Tests updated for v2: `scripts/check-calc.mjs` checks the simulated other-bank facts for all three profiles, and `scripts/flow-test.mjs` checks each change above, that there are no input fields on the simulated screens, and that the page makes no requests beyond the local test server.
