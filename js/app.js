/*
 * Larch Bank mortgage health check: clickable prototype.
 *
 * Working screens (1-5):  #/home  #/questions  #/support  #/outlook  #/options  #/share
 * My plan:                #/plan
 * Open-banking SIMULATION (v2, D-40): #/connect  #/connect-approve  #/accounts
 *   No real bank connections, no API calls, no login fields.
 * Concept screens (6-7):  #/vision  #/bank
 *
 * State is saved in localStorage, wrapped in try/catch so the prototype still
 * works in private windows or when storage is blocked. Nothing leaves the browser.
 * See BUILD_LOG.md for the reasoning and evidence behind each design decision.
 */
(function () {
  'use strict';

  var C = window.LarchCalc;
  var P = window.LarchProfiles;
  var T = window.LarchContent;
  var euro = C.euro;
  var rate = C.rate;

  var STORAGE_KEY = 'larch-health-check-v1';
  var DEMO_START = '2026-10-31'; // fixed demo "today"; the real date is never used (D-03)
  var REMIND_AFTER_DAYS = 14;

  var CALLBACK_TIMES = {
    mornings: 'Weekday mornings',
    afternoons: 'Weekday afternoons',
    evenings: 'Weekday evenings'
  };
  var INCOME = [['same', 'No change'], ['down', 'It may go down'], ['up', 'It may go up']];
  var COSTS = [['energy', 'Energy bills'], ['childcare', 'Childcare'], ['loans', 'Other loans'], ['none', 'None']];
  var COMFORT = [['comfortable', 'Comfortable'], ['tight', 'A bit tight'], ['struggling', 'Struggling']];
  var INCOME_LABEL = { same: 'No change', down: 'May go down', up: 'May go up' };
  var COMFORT_LABEL = { comfortable: 'Comfortable', tight: 'A bit tight', struggling: 'Struggling' };

  /* ------------------------------------------------------------------ */
  /* State                                                               */
  /* ------------------------------------------------------------------ */

  function freshState(profileId) {
    return {
      v: 1,
      profileId: profileId || 'aoife',
      demoDate: DEMO_START,
      simulated: false,
      reminder: 'active',          // active | snoozed | final | dismissed
      answers: { income: null, costs: [], comfort: null },
      checkDone: false,
      share: 'private',            // private (default) | shared
      shareSaved: false,
      sharedOn: null,
      callback: null,              // { time, requestedOn } when requested
      plan: null,                  // { option, addedOn, done: [stepId] } (D-34)
      openBanking: null            // SIMULATION (D-40): { bank, connectedOn } once approved
    };
  }

  function load() {
    try {
      var raw = window.localStorage.getItem(STORAGE_KEY);
      if (!raw) return freshState();
      var s = JSON.parse(raw);
      if (!s || s.v !== 1 || !P.profiles[s.profileId]) return freshState();
      return s;
    } catch (e) {
      return freshState();
    }
  }

  function save() {
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch (e) { /* storage unavailable: the prototype still works for this visit */ }
  }

  var state = load();
  var ui = { sheet: null, assistantQ: null, callbackDraft: null, callbackDone: false, shareDraft: null, lastRoute: null, sourcesOpen: false };

  function profile() { return P.profiles[state.profileId]; }
  var OB = P.OTHER_BANK;
  function obUntil() { return addDays(state.openBanking.connectedOn, OB.accessDays); }
  function obLine() { return T.otherAccountLine(OB.name, C.otherAccountFacts(profile())); }
  function simPill() { return '<span class="pill sim-pill">Simulation</span>'; }
  function simBanner() { return '<div class="sim-banner">SIMULATION · No real bank is connected and nothing is sent anywhere</div>'; }
  function figures() { return C.scenarios(profile()); }

  /* ------------------------------------------------------------------ */
  /* Dates (string-based, UTC, so time zones never shift the demo date)  */
  /* ------------------------------------------------------------------ */

  var MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
  function parseDate(iso) { var p = iso.split('-'); return Date.UTC(+p[0], +p[1] - 1, +p[2]); }
  function addDays(iso, n) { return new Date(parseDate(iso) + n * 86400000).toISOString().slice(0, 10); }
  function daysBetween(a, b) { return Math.round((parseDate(b) - parseDate(a)) / 86400000); }
  function dayMonth(iso) { var d = new Date(parseDate(iso)); return d.getUTCDate() + ' ' + MONTHS[d.getUTCMonth()]; }
  function dayMonthShort(iso) { return dayMonth(iso).slice(0, dayMonth(iso).indexOf(' ') + 4); }
  function fullDate(iso) { return dayMonth(iso) + ' ' + iso.slice(0, 4); }

  function timeUntilEnd() {
    var days = daysBetween(state.demoDate, profile().fixedEnd);
    if (days >= 88 && days <= 95) return '3 months';
    var weeks = Math.round(days / 7);
    return weeks + ' weeks';
  }

  /* ------------------------------------------------------------------ */
  /* Icons                                                               */
  /* ------------------------------------------------------------------ */

  function icon(name, size) {
    var s = size || 20;
    var paths = {
      back: '<path d="M15 5l-7 7 7 7" />',
      bell: '<path d="M6 16V11a6 6 0 1112 0v5l1.5 2h-15z"/><path d="M10 20a2 2 0 004 0"/>',
      house: '<path d="M4 11l8-7 8 7"/><path d="M6 10v10h12V10"/><path d="M10 20v-5h4v5"/>',
      info: '<circle cx="12" cy="12" r="9"/><path d="M12 11v5"/><path d="M12 8h.01"/>',
      shield: '<path d="M12 3l7 3v6c0 4.5-3 7.5-7 9-4-1.5-7-4.5-7-9V6z"/><path d="M9 12l2 2 4-4"/>',
      sparkle: '<path d="M12 4l1.8 4.7L18.5 10.5 13.8 12.3 12 17l-1.8-4.7L5.5 10.5l4.7-1.8z"/>',
      close: '<path d="M6 6l12 12M18 6L6 18"/>',
      arrow: '<path d="M5 12h14M13 6l6 6-6 6"/>',
      check: '<circle cx="12" cy="12" r="9"/><path d="M8 12l3 3 5-6"/>',
      phone: '<path d="M5 4h4l2 5-2.5 1.5a11 11 0 005 5L15 13l5 2v4a2 2 0 01-2 2A16 16 0 013 6a2 2 0 012-2z"/>',
      home: '<path d="M4 11l8-7 8 7v9h-5v-6H9v6H4z"/>',
      pay: '<path d="M7 17L17 7M9 7h8v8"/>',
      chart: '<path d="M4 19h16"/><path d="M6 15l4-5 3 3 5-7"/>',
      list: '<path d="M9 6h11M9 12h11M9 18h11"/><path d="M4 6l1 1 2-2M4 12l1 1 2-2M4 18l1 1 2-2"/>',
      help: '<circle cx="12" cy="12" r="9"/><path d="M9.5 9.5a2.5 2.5 0 114 2c-1 .6-1.5 1.2-1.5 2.5"/><path d="M12 17h.01"/>'
    };
    return '<svg width="' + s + '" height="' + s + '" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + paths[name] + '</svg>';
  }

  /* ------------------------------------------------------------------ */
  /* Shared fragments                                                    */
  /* ------------------------------------------------------------------ */

  function topbar(opts) {
    return '<header class="topbar"><div class="topbar-row">' +
      '<button class="back" data-action="go" data-to="' + opts.back + '" aria-label="Back">' + icon('back', 22) + '</button>' +
      '<div>' + (opts.eyebrow ? '<div class="eyebrow">' + opts.eyebrow + '</div>' : '') +
      '<h1 tabindex="-1">' + opts.title + '</h1></div></div>' +
      (opts.progress ? '<div class="progress" aria-hidden="true"><span style="width:' + opts.progress + '%"></span></div>' : '') +
      '</header>';
  }

  function chipGroup(name, options, selected, multi) {
    return '<div class="chips" role="' + (multi ? 'group' : 'radiogroup') + '" aria-labelledby="q-' + name + '">' +
      options.map(function (o) {
        var on = multi ? selected.indexOf(o[0]) !== -1 : selected === o[0];
        return '<button class="chip" ' + (multi ? 'aria-pressed' : 'role="radio" aria-checked') + '="' + on + '" data-action="answer" data-q="' + name + '" data-v="' + o[0] + '">' + o[1] + '</button>';
      }).join('') + '</div>';
  }

  function callbackBlock() {
    if (state.callback) {
      return '<p class="small"><b>Call-back requested:</b> ' + CALLBACK_TIMES[state.callback.time].toLowerCase() + '. You can cancel it from your home screen.</p>';
    }
    return '<button class="btn btn-primary btn-block" data-action="open-callback">Request a call-back</button>';
  }

  // "Why you're seeing this" (D-32)
  function why(text) {
    return '<p class="why">' + icon('info', 15) + '<span><span class="sr-only">Why you’re seeing this: </span>' + text + '</span></p>';
  }

  // "Where this comes from" (D-33): collapsible, same sources on screens 3 and 4
  function sourcesPanel(screen) {
    var p = profile();
    var figures = screen === 'outlook'
      ? 'Your outlook uses sample figures for a fictional bank: your balance of ' + euro(p.balance) + ', ' + p.yearsLeft + ' years left, Larch Bank’s sample variable rate of ' + rate(p.variableRate) + ', and an illustrative rise of 1 percentage point. Take-home pay of ' + euro(p.takeHome) + ' a month is assumed.'
      : 'The amounts on this page are sample figures for a fictional bank: a ' + p.refixYears + '-year fixed rate of ' + rate(p.refixRate) + ', our sample variable rate of ' + rate(p.variableRate) + ', and a term ' + p.extendYears + ' years longer than your current ' + p.yearsLeft + ' years. Extra interest is rounded to the nearest €100.';
    return '<details class="sources"' + (ui.sourcesOpen ? ' open' : '') + '><summary>Where this comes from</summary><div class="sources-body">' +
      '<h3>The figures</h3><p>' + figures + '</p>' +
      '<p>Every repayment is worked out with the standard repayment (annuity) formula, then rounded to the nearest euro:</p>' +
      '<p class="formula"><span class="nowrap">repayment = P × r ÷ (1 − (1 + r)<sup>−n</sup>)</span><br><span class="small">P is the balance, r is the yearly rate ÷ 12, and n is the number of monthly payments left</span></p>' +
      '<p>No figure comes from AI.</p>' +
      '<h3>The rules and services behind this</h3><p class="small">These are real Irish organisations. Larch Bank is fictional and isn’t connected to them.</p>' +
      '<ul class="source-list">' + T.SOURCE_ORDER.map(function (k) {
        var src = T.SOURCES[k];
        return '<li><a href="' + src.url + '" target="_blank" rel="noopener noreferrer">' + src.org + ': ' + src.title + '<span class="sr-only"> (opens in a new tab)</span></a><span class="small">' + src.what + '</span></li>';
      }).join('') + '</ul>' +
      '<p class="checked">Checked ' + fullDate(T.SOURCES_CHECKED) + '</p></div></details>';
  }

  function planSteps() {
    if (!state.plan) return [];
    return T.PLANS[state.plan.option].steps.map(function (st) {
      var done = st.auto === 'callback' ? !!state.callback : state.plan.done.indexOf(st.id) !== -1;
      return { id: st.id, text: st.text, due: addDays(DEMO_START, st.due), auto: st.auto, link: st.link, done: done };
    });
  }

  function planProgress() {
    var steps = planSteps();
    var done = steps.filter(function (x) { return x.done; }).length;
    return { done: done, total: steps.length };
  }

  function planButton(id) {
    if (state.plan && state.plan.option === id) {
      return '<p class="in-plan">' + icon('check', 16) + '<span>In your plan</span><button class="link-btn" data-action="go" data-to="plan">View plan</button></p>';
    }
    return '<button class="btn btn-quiet btn-sm" data-action="plan-add" data-v="' + id + '">' + icon('list', 16) +
      (state.plan ? 'Make this my plan instead' : 'Add to my plan') + '</button>';
  }

  function mabsLink() {
    return '<a class="link-btn" href="https://www.mabs.ie" target="_blank" rel="noopener noreferrer">Visit mabs.ie<span class="sr-only"> (opens in a new tab)</span></a>';
  }

  /* ------------------------------------------------------------------ */
  /* Screen 1: Home with invitation                                      */
  /* ------------------------------------------------------------------ */

  function screenHome() {
    var p = profile();
    var s = figures();
    var showInvite = !state.checkDone && (state.reminder === 'active' || state.reminder === 'final');
    var remindOn = dayMonth(addDays(DEMO_START, REMIND_AFTER_DAYS));
    var html = '<div class="screen home">' +
      '<header class="hero"><div class="hero-top"><div class="avatar" aria-hidden="true">' + p.initials + '</div>' +
      '<div class="brand">LARCH BANK</div><span class="bell" aria-hidden="true">' + icon('bell', 22) + '</span></div>' +
      '<h1 tabindex="-1">Hi ' + p.first + '</h1><p>You’ve spent ' + euro(p.monthSpend, 2) + ' so far this month</p></header>' +
      '<div class="scroll">';

    if (showInvite) {
      var final = state.reminder === 'final';
      html += '<section class="invite" aria-labelledby="invite-title"><div class="invite-head">' +
        '<div class="invite-icon">' + icon('house', 20) + '</div><div>' +
        '<h2 id="invite-title">Your fixed rate ends in ' + timeUntilEnd() + ', on 31 January</h2>' +
        '<p>See what it could mean for your monthly repayment. It takes about two minutes, and only you see the result unless you choose to share it.</p>' +
        '<p class="before-letter">This comes before our usual letter about your fixed rate ending, so you have more time to plan.</p>' +
        why(T.inviteReason(p)) +
        '</div></div><div class="invite-actions">' +
        '<button class="btn btn-primary" data-action="go" data-to="questions">Run my health check</button>' +
        (final
          ? '<button class="btn btn-quiet" data-action="dismiss-reminder">Don’t show again</button>'
          : '<button class="btn btn-quiet" data-action="snooze">Remind me later</button>') +
        '</div>' +
        (final ? '' : '<p class="dont-show"><button class="link-btn" data-action="dismiss-reminder">Don’t show me this again</button></p>') +
        '<p class="small">' +
        (final ? 'This is the one reminder we said we’d send. We won’t remind you again.'
               : 'If you choose “Remind me later”, we’ll remind you once, in two weeks.') +
        '</p></section>';
    } else if (!state.checkDone && state.reminder === 'snoozed') {
      html += '<div class="snoozed"><span>We’ll remind you once, on ' + remindOn + '.</span>' +
        '<button class="link-btn" data-action="go" data-to="questions">Run it now</button></div>';
    }

    html += '<div class="tabs" aria-label="Accounts">' +
      '<button class="tab inert" aria-disabled="true" title="Not part of the prototype">Everyday</button>' +
      '<button class="tab inert" aria-disabled="true" title="Not part of the prototype">Savings</button>' +
      '<button class="tab" aria-current="true">Mortgage</button></div>';

    html += '<section class="card mortgage-tile" aria-label="Home mortgage">' +
      '<div class="row"><span class="small">Home mortgage</span><span class="small">' + p.yearsLeft + ' years left</span></div>' +
      '<div><div class="balance">' + euro(p.balance, 2) + '</div><div class="small">Balance outstanding</div></div>' +
      '<div class="mini-grid"><div class="mini"><span class="small">Monthly repayment</span><b>' + euro(s.today.shown) + '</b></div>' +
      '<div class="mini"><span class="small">Fixed rate</span><b>' + rate(p.fixedRate) + ' to 31 Jan</b></div></div>';

    if (state.checkDone) {
      html += '<div class="status-row"><span class="label">Health check: <b>' +
        (state.share === 'shared' ? 'Shared with support team' : 'Private') + '</b></span>' +
        '<button class="link-btn" data-action="go" data-to="share">Change</button></div>';
    } else if (!showInvite && state.reminder !== 'snoozed') {
      html += '<div class="status-row"><span class="label">Mortgage health check: <b>not run</b></span>' +
        '<button class="link-btn" data-action="go" data-to="questions">Run it</button></div>';
    }
    if (state.plan) {
      var pp = planProgress();
      html += '<div class="status-row"><span class="label">Your plan: <b>' + pp.done + ' of ' + pp.total + ' done</b></span>' +
        '<button class="link-btn" data-action="go" data-to="plan">View</button></div>';
    }
    if (state.openBanking) {
      html += '<div class="status-row"><span class="label">Other accounts: <b>1 connected</b> ' + simPill() + '</span>' +
        '<button class="link-btn" data-action="go" data-to="accounts">Manage</button></div>';
    }
    if (state.callback) {
      html += '<div class="status-row"><span class="label">Call-back requested: <b>' + CALLBACK_TIMES[state.callback.time].toLowerCase() + '</b></span>' +
        '<button class="link-btn" data-action="cancel-callback">Cancel</button></div>';
    }
    html += '</section></div>';

    html += '<nav class="tabbar" aria-label="Main">' +
      '<button aria-current="page">' + icon('home', 22) + 'Home</button>' +
      '<button class="inert" aria-disabled="true" title="Not part of the prototype">' + icon('pay', 22) + 'Payments</button>' +
      '<button class="inert" aria-disabled="true" title="Not part of the prototype">' + icon('chart', 22) + 'Insights</button>' +
      '<button class="inert" aria-disabled="true" title="Not part of the prototype">' + icon('help', 22) + 'Help</button>' +
      '</nav></div>';
    return html;
  }

  /* ------------------------------------------------------------------ */
  /* Screen 2: Questions (step 1 of 2)                                   */
  /* ------------------------------------------------------------------ */

  function answersComplete() {
    var a = state.answers;
    return !!(a.income && a.comfort && a.costs.length);
  }

  function screenQuestions() {
    var p = profile();
    var a = state.answers;
    var ready = answersComplete();
    return '<div class="screen">' +
      topbar({ back: 'home', eyebrow: 'Mortgage · Step 1 of 2', title: 'Mortgage health check', progress: 50 }) +
      '<div class="scroll">' +
      '<div class="reassure">' + icon('shield', 18) + '<p>There are no right or wrong answers. Your answers are used only for this check, and running it doesn’t affect your credit file.</p></div>' +
      '<section class="card card-tint" aria-labelledby="prefill"><div class="card-label" id="prefill">Already filled in from your accounts</div>' +
      '<dl class="kv"><dt>Balance</dt><dd>' + euro(p.balance) + '</dd><dt>Term left</dt><dd>' + p.yearsLeft + ' years</dd>' +
      '<dt>Fixed rate</dt><dd>' + rate(p.fixedRate) + ' to 31 Jan</dd><dt>Salary, last 3 months</dt><dd>' + p.salaryTrend + '</dd></dl></section>' +
      '<section class="q"><h2 id="q-income">Do you expect your household income to change in the next year?</h2>' + chipGroup('income', INCOME, a.income) + '</section>' +
      '<section class="q"><h2 id="q-costs">Are any other costs going up?</h2><p class="sub">Choose any that apply.</p>' + chipGroup('costs', COSTS, a.costs, true) + '</section>' +
      '<section class="q"><h2 id="q-comfort">How comfortable do you feel about your repayments?</h2>' + chipGroup('comfort', COMFORT, a.comfort) + '</section>' +
      '</div><div class="cta-bar">' +
      (ready ? '' : '<p class="hint">Answer the three questions to see your outlook.</p>') +
      '<button class="btn btn-primary btn-block" data-action="to-outlook"' + (ready ? '' : ' disabled') + '>See my outlook</button></div></div>';
  }

  /* ------------------------------------------------------------------ */
  /* Struggling route: call-back and MABS first                          */
  /* ------------------------------------------------------------------ */

  function screenSupport() {
    return '<div class="screen">' +
      topbar({ back: 'questions', eyebrow: 'Mortgage health check', title: 'Support, at your pace' }) +
      '<div class="scroll">' +
      '<p class="lead">Thanks for telling us. You don’t have to work this out alone, and there are usually more options before a payment is missed.</p>' +
      '<div class="reassure">' + icon('shield', 18) + '<p>Your answer hasn’t been shared with anyone. Nothing from this check reaches the bank unless you choose to share it.</p></div>' +
      '<section class="card"><h2>Talk to us, when it suits you</h2>' +
      '<p>We’ll call you at a time you choose. A short-term arrangement is simpler to agree before a payment is missed.</p>' +
      '<p class="tradeoff"><b>What it shares:</b> only your request and the time you choose, not this check.</p>' +
      callbackBlock() + '</section>' +
      '<section class="card"><h2>Free, independent advice from MABS</h2>' +
      '<p>MABS, the Money Advice and Budgeting Service, offers free and confidential help. You don’t need to tell us you’ve contacted them.</p>' +
      mabsLink() + '</section>' +
      '</div><div class="cta-bar"><button class="btn btn-secondary btn-block" data-action="go" data-to="outlook">See my outlook anyway</button></div></div>';
  }

  /* ------------------------------------------------------------------ */
  /* Screen 3: Outlook (step 2 of 2)                                     */
  /* ------------------------------------------------------------------ */

  function screenOutlook() {
    var p = profile();
    var s = figures();
    var max = s.rise.shown;
    function row(name, sc, meta, diff, light) {
      return '<div class="scen"><div class="scen-top"><span class="scen-name">' + name + '</span>' +
        '<span class="scen-amt">' + euro(sc.shown) + (diff ? '<span class="scen-diff">+' + euro(diff) + '</span>' : '') + '</span></div>' +
        '<div class="bar' + (light ? ' light' : '') + '" aria-hidden="true"><span style="width:' + Math.round(sc.shown / max * 100) + '%"></span></div>' +
        '<p class="scen-meta">' + meta + '</p></div>';
    }
    return '<div class="screen">' +
      topbar({ back: 'questions', eyebrow: 'Mortgage · Step 2 of 2', title: 'Your outlook', progress: 100 }) +
      '<div class="scroll">' +
      '<p class="lead">When your fixed rate ends, your repayment will rise by about <b>' + euro(s.variable.diff) + ' a month</b> if you move to our variable rate of ' + rate(p.variableRate) + '. Here’s how it could look.</p>' +
      '<section class="scen-card" aria-label="Repayment scenarios">' +
      '<div class="scen-label"><span class="scenario-flag">Scenarios, not predictions</span><span>per month</span></div>' +
      row('Today', s.today, 'Fixed at ' + rate(p.fixedRate) + ' · ' + s.today.pct + '% of your take-home pay', 0, true) +
      row('From February', s.variable, 'If you move to our variable rate of ' + rate(p.variableRate) + ' · ' + s.variable.pct + '% of take-home pay', s.variable.diff) +
      row('If rates rise 1 point', s.rise, 'At ' + rate(s.rise.rate) + '. An illustrative rise of 1 percentage point, not a forecast · ' + s.rise.pct + '% of take-home pay', s.rise.diff) +
      '</section>' +
      '<p class="caveat">' + icon('info', 16) + '<span>These scenarios can be wrong. If anything changes, talk to us or MABS.</span></p>' +
      otherAccountsBlock() +
      '<div class="note">' + icon('info', 18) + '<p>' + T.personalLine(state.answers) + '</p></div>' +
      '<button class="ask" data-action="open-assistant"><span class="ask-icon">' + icon('sparkle', 18) + '</span>' +
      '<span><b>Ask about this outlook</b><span class="small">For example: why is my repayment going up?</span></span></button>' +
      '<p class="small">These are scenarios, not predictions. They use your balance of ' + euro(p.balance) + ' and ' + p.yearsLeft + ' years left, and assume take-home pay of ' + euro(p.takeHome) + ' a month.</p>' +
      sourcesPanel('outlook') +
      '</div><div class="cta-bar"><button class="btn btn-primary btn-block" data-action="go" data-to="options">See what I can do</button></div></div>';
  }

  // Open-banking SIMULATION on the outlook (D-40): optional card, or the
  // connected chip plus one line from the combined picture
  function otherAccountsBlock() {
    if (!state.openBanking) {
      return '<section class="card ob-card"><div class="ob-head"><h2>Add accounts you hold elsewhere for a fuller picture (optional)</h2>' + simPill() + '</div>' +
        '<p>Let us read current accounts and credit cards at another bank. Your outlook above works without it.</p>' +
        '<button class="btn btn-secondary btn-sm" data-action="go" data-to="connect">See what’s shared</button></section>';
    }
    var line = obLine();
    return '<section class="card ob-card ob-connected"><div class="ob-head"><span class="chip-connected">' + icon('check', 16) + 'Connected: ' + OB.name + '</span>' + simPill() + '</div>' +
      '<p class="ob-line">' + line.text + '</p>' +
      (line.toOptions ? '<button class="link-btn" data-action="go" data-to="options">See what you can do</button>' : '') +
      '</section>';
  }

  /* ------------------------------------------------------------------ */
  /* Open-banking SIMULATION screens (D-40)                              */
  /* ------------------------------------------------------------------ */

  function screenConnect() {
    return '<div class="screen">' + simBanner() +
      topbar({ back: 'outlook', eyebrow: 'Optional · Simulation', title: 'Add an account from another bank' }) +
      '<div class="scroll">' +
      '<p>You can let us read accounts you hold at another bank, to give your health check a fuller picture. It’s optional, and your outlook works without it.</p>' +
      '<section class="card"><div class="small">Bank (fictional)</div><h2>' + OB.name + '</h2><p>The only bank in this simulation.</p></section>' +
      '<section class="card"><h2>What we’d see</h2><ul class="plain">' +
      '<li>Your current accounts: balances and transactions</li>' +
      '<li>Your credit cards: balances and transactions</li>' +
      '<li>Read-only: we can look, but we can’t change anything</li></ul></section>' +
      '<section class="card"><h2>What we wouldn’t see or do</h2><ul class="plain">' +
      '<li>Your mortgage account itself</li>' +
      '<li>Make payments or move money</li></ul></section>' +
      '<section class="card card-tint"><div class="card-label">How long, and who sees it</div><ul class="plain">' +
      '<li>Access lasts 180 days, then ends unless you renew it.</li>' +
      '<li>You can withdraw it at any time from your home screen.</li>' +
      '<li>What we find follows your choice on “Who sees your result?”: if you keep your result private, no one at Larch Bank sees it.</li></ul></section>' +
      '</div><div class="cta-bar">' +
      '<button class="btn btn-primary btn-block" data-action="go" data-to="connect-approve">Continue to ' + OB.name + '</button>' +
      '<button class="btn btn-quiet btn-block" data-action="go" data-to="outlook">Not now</button></div></div>';
  }

  // A simulated approval page "at" the other bank: no login fields (D-40)
  function screenConnectApprove() {
    var until = fullDate(addDays(state.demoDate, OB.accessDays));
    return '<div class="screen alder">' + simBanner() +
      '<header class="alder-head"><div class="alder-brand">ALDER BANK</div><div class="small">Fictional bank · simulated approval page</div></header>' +
      '<div class="scroll">' +
      '<h1 tabindex="-1" class="alder-title">Larch Bank would like to read your accounts</h1>' +
      '<section class="card"><dl class="kv"><dt>Current accounts</dt><dd>Read-only</dd><dt>Credit cards</dt><dd>Read-only</dd>' +
      '<dt>Payments</dt><dd>Not allowed</dd><dt>Access until</dt><dd>' + until + '</dd></dl></section>' +
      '<p class="small">You can withdraw access at any time. In a real connection you would sign in to ' + OB.name + ' here. This simulation has no sign-in and sends nothing anywhere.</p>' +
      '</div><div class="cta-bar">' +
      '<button class="btn btn-alder btn-block" data-action="ob-approve">Approve</button>' +
      '<button class="btn btn-quiet btn-block" data-action="ob-cancel">Cancel</button></div></div>';
  }

  function screenAccounts() {
    if (!state.openBanking) {
      return '<div class="screen">' + simBanner() + topbar({ back: 'home', eyebrow: 'Simulation', title: 'Other accounts' }) +
        '<div class="scroll"><section class="card"><h2>No accounts connected</h2><p>You can add one from your health-check outlook. It’s optional.</p></section></div>' +
        '<div class="cta-bar"><button class="btn btn-quiet btn-block" data-action="go" data-to="home">Back to home</button></div></div>';
    }
    return '<div class="screen">' + simBanner() + topbar({ back: 'home', eyebrow: 'Simulation', title: 'Other accounts' }) +
      '<div class="scroll">' +
      '<section class="card"><div class="ob-head"><h2>' + OB.name + '</h2>' + simPill() + '</div>' +
      '<dl class="kv"><dt>Connected</dt><dd>' + fullDate(state.openBanking.connectedOn) + '</dd><dt>Access until</dt><dd>' + fullDate(obUntil()) + '</dd>' +
      '<dt>Shared</dt><dd>Current accounts, credit cards (read-only)</dd><dt>Not shared</dt><dd>Your mortgage, payments</dd></dl></section>' +
      '<p>What we found follows your choice on “Who sees your result?”. Right now your result is <b>' + (state.checkDone && state.share === 'shared' ? 'shared with our support team' : 'private') + '</b>.</p>' +
      '</div><div class="cta-bar"><button class="btn btn-secondary btn-block" data-action="ob-disconnect">Disconnect ' + OB.name + '</button>' +
      '<button class="btn btn-quiet btn-block" data-action="go" data-to="home">Back to home</button></div></div>';
  }

  /* ------------------------------------------------------------------ */
  /* Screen 4: What you can do                                           */
  /* ------------------------------------------------------------------ */

  function screenOptions() {
    var p = profile();
    var s = figures();
    var r = T.optionReasons(p, s, state.answers);
    return '<div class="screen">' +
      topbar({ back: 'outlook', title: 'What you can do' }) +
      '<div class="scroll">' +
      '<p>You have time. These options are easiest to arrange before 31 January. The first two lower your monthly repayment. Add one to your plan to keep track of the steps.</p>' +

      '<section class="card option"><h2>Fix your rate again <span class="pill pill-accent">Saves about ' + euro(s.refix.saving) + ' a month</span></h2>' +
      '<p>A ' + p.refixYears + '-year fixed rate of ' + rate(p.refixRate) + ' would make your repayment about ' + euro(s.refix.shown) + ', compared with ' + euro(s.variable.shown) + ' on the variable rate.</p>' +
      '<p class="tradeoff"><b>Trade-off:</b> it’s fixed for ' + p.refixYears + ' years, and a fee may apply if you switch or pay off the mortgage early.</p>' +
      why(r.refix) +
      '<div class="option-actions">' + planButton('refix') + '<button class="link-btn inert" aria-disabled="true" title="Not part of the prototype">Compare fixed rates</button></div></section>' +

      '<section class="card option"><h2>Spread it over a longer term <span class="pill pill-accent">About ' + euro(s.extend.saving) + ' less a month</span></h2>' +
      '<p>Adding ' + p.extendYears + ' years to your mortgage would bring the variable-rate repayment to about ' + euro(s.extend.shown) + ', instead of ' + euro(s.variable.shown) + '.</p>' +
      '<p class="tradeoff"><b>Trade-off:</b> you’d pay about ' + euro(s.extend.extraInterest) + ' more in interest overall. It needs a conversation with us.</p>' +
      why(r.extend) + '<div class="option-actions">' + planButton('extend') + '</div></section>' +

      '<section class="card option"><h2>Talk to us early</h2>' +
      '<p>If money is getting tight, a short-term arrangement is simpler to agree before a payment is missed. We’ll call you at a time that suits you.</p>' +
      '<p class="tradeoff"><b>What it shares:</b> only your request and the time you choose, not this check.</p>' +
      why(r.talk) +
      callbackBlock() + '<div class="option-actions">' + planButton('talk') + '</div></section>' +

      '<section class="card option"><h2>Get free, independent advice</h2>' +
      '<p>MABS, the Money Advice and Budgeting Service, offers free and confidential help. You don’t need to tell us you’ve contacted them.</p>' +
      '<p class="tradeoff"><b>Good to know:</b> MABS is separate from Larch Bank. They see only what you choose to show them.</p>' +
      why(r.mabs) +
      '<div class="option-actions">' + planButton('mabs') + mabsLink() + '</div></section>' +

      '<section class="card option"><h2>Review your spending</h2>' +
      '<p>' + p.spendingLine + '</p>' +
      '<p class="tradeoff"><b>Trade-off:</b> this usually frees up less than the options above, but it’s fully in your hands.</p>' +
      why(r.spending) +
      '<div class="option-actions">' + planButton('spending') + '<button class="link-btn inert" aria-disabled="true" title="Not part of the prototype">Open Insights</button></div></section>' +
      sourcesPanel('options') +

      '</div><div class="cta-bar"><button class="btn btn-secondary btn-block" data-action="go" data-to="share">Continue</button></div></div>';
  }

  /* ------------------------------------------------------------------ */
  /* Screen 5: Who sees your result                                      */
  /* ------------------------------------------------------------------ */

  function screenShare() {
    var choice = ui.shareDraft || state.share;
    function radio(value, title, text, tag) {
      return '<button class="radio-card" role="radio" aria-checked="' + (choice === value) + '" data-action="share-pick" data-v="' + value + '">' +
        '<span class="radio-dot" aria-hidden="true"></span><span><b>' + title + (tag ? '<span class="pill tag">' + tag + '</span>' : '') + '</b>' +
        '<span class="small">' + text + '</span></span></button>';
    }
    var privateText = 'Only you can see this result. Nothing about your account changes, and no one will contact you about it' +
      (state.callback ? ', apart from the call-back you asked for.' : '.');
    return '<div class="screen">' +
      topbar({ back: state.shareSaved ? 'home' : 'options', title: 'Who sees your result?' }) +
      '<div class="scroll">' +
      '<p>You decide. You can change this at any time from the mortgage tile on your home screen.</p>' +
      '<div role="radiogroup" aria-label="Who sees your result" style="display:grid;gap:10px">' +
      radio('private', 'Keep it private', privateText, 'Default') +
      radio('shared', 'Share with our support team', 'A specialist can get in touch with options before February, at a time you choose.') +
      '</div>' +
      '<section class="card card-tint"><div class="card-label">What sharing means</div><ul class="plain">' +
      (state.openBanking
        ? '<li>We see your outlook, your answers and what your connected ' + OB.name + ' account showed, nothing more.</li>'
        : '<li>We see your outlook and your answers, nothing more.</li>') +
      '<li>Running this check doesn’t affect your credit file.</li>' +
      '<li>You can withdraw it at any time.</li></ul></section>' +
      '<section class="card data-use"><h2>How your data is used</h2>' +
      '<p>No one at Larch Bank sees your result or your answers unless you choose to share them. Your result isn’t used for credit decisions.</p></section>' +
      '</div><div class="cta-bar"><button class="btn btn-primary btn-block" data-action="share-save">Save my choice</button></div></div>';
  }

  /* ------------------------------------------------------------------ */
  /* My plan (D-34): dated steps before 31 January, saved on the device  */
  /* ------------------------------------------------------------------ */

  function screenPlan() {
    if (!state.plan) {
      return '<div class="screen">' + topbar({ back: 'home', eyebrow: 'Before 31 January', title: 'My plan' }) +
        '<div class="scroll"><section class="card"><h2>No plan yet</h2><p>After your health check, choose an option on “What you can do” and add it to your plan. You’ll get a few dated steps to follow before 31 January.</p></section></div>' +
        '<div class="cta-bar"><button class="btn btn-primary btn-block" data-action="go" data-to="' + (state.checkDone ? 'options' : 'questions') + '">' + (state.checkDone ? 'See what I can do' : 'Run my health check') + '</button></div></div>';
    }
    var tpl = T.PLANS[state.plan.option];
    var steps = planSteps();
    var pp = planProgress();
    var allDone = pp.done === pp.total;
    var html = '<div class="screen">' + topbar({ back: 'home', eyebrow: 'Before 31 January', title: 'My plan' }) +
      '<div class="scroll">' +
      '<section class="card"><div class="small">Your plan</div><h2>' + tpl.title + '</h2>' +
      '<div class="plan-progress"><span><b>' + pp.done + ' of ' + pp.total + '</b> steps done</span><span class="small">Added ' + dayMonth(state.plan.addedOn) + '</span></div>' +
      '<div class="bar" role="progressbar" aria-valuemin="0" aria-valuemax="' + pp.total + '" aria-valuenow="' + pp.done + '" aria-label="Plan progress"><span style="width:' + Math.round(pp.done / pp.total * 100) + '%"></span></div>' +
      (allDone ? '<p class="done-msg">' + icon('check', 18) + '<span>You’ve done every step in your plan.</span></p>' : '') +
      '</section><ol class="plan-steps">';
    steps.forEach(function (st, i) {
      var passed = !st.done && daysBetween(state.demoDate, st.due) < 0;
      var control;
      if (st.auto === 'callback') {
        control = st.done
          ? '<span class="small">Done: call-back requested for ' + CALLBACK_TIMES[state.callback.time].toLowerCase() + '.</span>'
          : '<button class="btn btn-secondary btn-sm" data-action="open-callback">Request a call-back</button>';
      } else {
        control = st.done
          ? '<span class="small">Done</span><button class="link-btn" data-action="plan-step" data-v="' + st.id + '">Undo</button>'
          : '<button class="btn btn-secondary btn-sm" data-action="plan-step" data-v="' + st.id + '">Mark step done</button>';
      }
      var link = st.link ? '<a class="link-btn" href="' + T.SOURCES[st.link].url + '" target="_blank" rel="noopener noreferrer">' + T.SOURCES[st.link].org + ': ' + T.SOURCES[st.link].title + '<span class="sr-only"> (opens in a new tab)</span></a>' : '';
      html += '<li class="plan-step' + (st.done ? ' is-done' : '') + '"><span class="step-mark" aria-hidden="true">' + (st.done ? icon('check', 22) : (i + 1)) + '</span>' +
        '<div class="step-body"><p class="step-text">' + st.text + (st.done ? '<span class="sr-only"> (done)</span>' : '') + '</p>' +
        '<p class="small">By ' + dayMonth(st.due) + '</p>' +
        (passed ? '<p class="small">This date has passed. You can still do it.</p>' : '') +
        (link ? '<p>' + link + '</p>' : '') +
        '<div class="step-control">' + control + '</div></div></li>';
    });
    html += '</ol>' +
      '<div class="reassure">' + icon('shield', 18) + '<p>Only you can see your plan. It isn’t shared with us, even if you share your health-check result.</p></div>' +
      '<p><button class="link-btn" data-action="plan-remove">Remove this plan</button></p>' +
      '</div><div class="cta-bar"><button class="btn btn-quiet btn-block" data-action="go" data-to="' + (state.shareSaved ? 'home' : 'share') + '">' + (state.shareSaved ? 'Back to home' : 'Continue to who sees your result') + '</button></div></div>';
    return html;
  }

  /* ------------------------------------------------------------------ */
  /* Screen 6: Vision (static concept)                                   */
  /* ------------------------------------------------------------------ */

  function screenVision() {
    return '<div class="screen">' +
      '<div class="concept-banner">VISION · NOT PART OF THE PROTOTYPE</div>' +
      '<header class="topbar"><div class="topbar-row">' +
      '<button class="back" data-action="go" data-to="home" aria-label="Back to the prototype">' + icon('back', 22) + '</button>' +
      '<span class="ask-icon">' + icon('sparkle', 18) + '</span><div><h1 tabindex="-1" style="font-size:18px">Mortgage assistant</h1>' +
      '<div class="eyebrow">Uses your accounts, your answers and the economic outlook</div></div></div></header>' +
      '<div class="scroll">' +
      '<p class="concept-caption">A static concept for Aoife. In this future version, AI adds the economic outlook to each check and explains it. Repayment figures would still come from standard calculations.</p>' +
      '<div class="signals"><div class="signal"><span class="small">Interest rates</span><b>Rising</b></div>' +
      '<div class="signal"><span class="small">Your sector</span><b>Hours cut</b></div>' +
      '<div class="signal"><span class="small">Living costs</span><b>Energy up</b></div></div>' +
      '<div class="bubble-q">Why does my outlook say my repayments could get tight?</div>' +
      '<div class="bubble-a"><p>Three things are shaping it:</p><ol style="margin:6px 0 0;padding-left:20px">' +
      '<li>Your fixed rate ends on 31 January.</li>' +
      '<li>Interest rates have been rising, and another rise of 1 point would take your repayment to about €1,444.</li>' +
      '<li>You told us your hours may be cut, and many employers in your sector are doing the same.</li></ol>' +
      '<p>This is a scenario, not a prediction. Re-fixing before January would keep your repayment near €1,218.</p>' +
      '<p class="small">Why am I seeing this? Based on your balance, your answers and public economic data.</p></div>' +
      '<div class="answer-actions"><span class="chip inert">Compare fixed rates</span><span class="chip inert">What’s a payment break?</span></div>' +
      '</div><div class="cta-bar"><div class="fake-input"><input disabled value="" placeholder="Ask about your mortgage" aria-label="Ask about your mortgage (concept only)"><button disabled aria-label="Send (concept only)">' + icon('arrow', 18) + '</button></div></div></div>';
  }

  /* ------------------------------------------------------------------ */
  /* Screen 7: What the bank sees (concept, reflects the demo state)     */
  /* ------------------------------------------------------------------ */

  function screenBank() {
    var p = profile();
    var s = figures();
    var shared = state.checkDone && state.share === 'shared';
    var a = state.answers;
    var usingSample = !(a.income && a.comfort && a.costs.length);
    var ans = usingSample ? p.sampleAnswers : a;
    var costs = ans.costs.filter(function (c) { return c !== 'none'; });
    var costsText = costs.length ? costs.map(function (c) { return T.COST_NAMES[c]; }).join(', ') + ' rising' : 'None';
    costsText = costsText.charAt(0).toUpperCase() + costsText.slice(1);
    var cb = state.callback;
    var nextStep = (cb ? 'Call ' + CALLBACK_TIMES[cb.time].toLowerCase() + ' to review' : 'Get in touch to review') +
      ' fixed-rate options before 31 January. Offer MABS details.';
    var current = '<span class="current-flag">◀ current state in this demo</span>';

    var sharedCard = '<section class="card' + (shared ? '' : ' dimmed') + '">' +
      '<div class="row" style="display:flex;justify-content:space-between"><h2>' + p.first + ' ' + p.surnameInitial + '.</h2>' +
      '<span class="small">Shared ' + dayMonthShort(state.sharedOn || state.demoDate) + '</span></div>' +
      '<dl class="kv"><dt>Repayment now</dt><dd>' + euro(s.today.shown) + '</dd>' +
      '<dt>From February</dt><dd>' + euro(s.variable.shown) + ' (+' + euro(s.variable.diff) + ')</dd>' +
      '<dt>If rates rise 1 point</dt><dd>' + euro(s.rise.shown) + ' (+' + euro(s.rise.diff) + ')</dd>' +
      '<dt>Income outlook</dt><dd>' + INCOME_LABEL[ans.income] + '</dd>' +
      '<dt>Other costs</dt><dd>' + costsText + '</dd>' +
      '<dt>Feels</dt><dd>' + COMFORT_LABEL[ans.comfort] + '</dd>' +
      (shared && state.openBanking ? '<dt>Other accounts ' + simPill() + '</dt><dd>' + T.otherAccountStaffLine(OB.name, C.otherAccountFacts(p)) + '</dd>' : '') +
      '</dl>' +
      (cb ? '<div class="card card-tint" style="padding:10px 12px"><div class="card-label">Customer asked for</div><p style="color:var(--text)">A call-back, ' + CALLBACK_TIMES[cb.time].toLowerCase() + '</p></div>' : '') +
      '<div><div class="small"><b style="color:var(--text)">Suggested next step</b></div><p style="color:var(--text)">' + nextStep + '</p></div>' +
      '<p class="small" style="border-top:1px solid var(--border);padding-top:8px">Shared by the customer for support only. Not used for credit decisions, limits or pricing.</p>' +
      (usingSample && !shared ? '<p class="small"><i>Example values: this profile hasn’t answered the questions in this demo.</i></p>' : '') +
      '</section>';

    var privateCards = '<section class="card dashed' + (shared ? ' dimmed' : '') + '"><h2>Nothing appears here</h2>' +
      '<p>The bank doesn’t see the result, the answers, or even that this customer ran a check.</p>' +
      '<p>Only anonymous totals are kept to measure the pilot: checks run, steps taken.</p></section>' +
      (cb && !shared ? '<section class="card"><div class="state-head"><h2>Call-back request</h2></div>' +
        '<dl class="kv"><dt>Customer</dt><dd>' + p.first + ' ' + p.surnameInitial + '.</dd><dt>When</dt><dd>' + CALLBACK_TIMES[cb.time] + '</dd></dl>' +
        '<p>A call-back was requested. No health-check details shared.</p></section>' : '');

    var sharedSection = '<div class="state-head"><span class="state-tag">IF THE CUSTOMER SHARES</span>' + (shared ? current : '') + '</div>' + sharedCard;
    var privateSection = '<div class="state-head"><span class="state-tag grey">IF THE CUSTOMER KEEPS IT PRIVATE</span>' + (shared ? '' : current) + '</div>' + privateCards;

    return '<div class="screen bank">' +
      '<div class="concept-banner">CONCEPT · INTERNAL VIEW · NOT PART OF THE WORKING PROTOTYPE</div>' +
      '<header class="bank-head"><div class="eyebrow">LARCH BANK · SUPPORT TEAM VIEW (INTERNAL)</div><h1 tabindex="-1">What the bank sees</h1></header>' +
      '<div class="scroll">' +
      '<p class="concept-caption">This view follows the choice made on “Who sees your result?” in this demo. Right now the result is <b>' + (shared ? 'shared' : 'private') + '</b>' + (cb ? ' and a call-back has been requested' : '') + '.</p>' +
      // The state that matches the demo comes first; the other is shown dimmed below
      (shared ? sharedSection + privateSection : privateSection + sharedSection) +
      '</div><div class="cta-bar"><button class="btn btn-quiet btn-block" data-action="go" data-to="home">Back to the customer app</button></div></div>';
  }

  /* ------------------------------------------------------------------ */
  /* Bottom sheets: assistant and call-back                              */
  /* ------------------------------------------------------------------ */

  function sheetFrame(title, body) {
    return '<button class="scrim" data-action="close-sheet" aria-label="Close" tabindex="-1"></button>' +
      '<div class="sheet" role="dialog" aria-modal="true" aria-labelledby="sheet-title">' +
      '<div class="sheet-head"><h2 id="sheet-title">' + title + '</h2>' +
      '<button class="close" data-action="close-sheet" aria-label="Close">' + icon('close', 18) + '</button></div>' +
      '<div class="sheet-body">' + body + '</div></div>';
  }

  function sheetAssistant() {
    var answers = T.assistantAnswers(profile(), figures());
    var picked = answers.filter(function (x) { return x.id === ui.assistantQ; })[0];
    var body = '<div class="example-label">' + icon('info', 16) + '<span><b>Example answers, prepared in advance.</b> Not generated live. The figures come from standard repayment calculations, not from AI.</span></div>' +
      '<div class="q-list" role="group" aria-label="Suggested questions">' + answers.map(function (x) {
        return '<button class="q-btn" aria-pressed="' + (picked && picked.id === x.id) + '" data-action="ask" data-q="' + x.id + '">' + x.q + '</button>';
      }).join('') + '</div>';
    if (picked) {
      body += '<div class="bubble-q">' + picked.q + '</div><div class="bubble-a" aria-live="polite">' +
        picked.a.map(function (t) { return '<p>' + t + '</p>'; }).join('') +
        '<p class="tagline">Example answer · prepared in advance</p></div>';
      if (picked.actions) {
        body += '<div class="answer-actions">' +
          (state.callback ? '<span class="small">Call-back requested: ' + CALLBACK_TIMES[state.callback.time].toLowerCase() + '.</span>'
                          : '<button class="btn btn-primary btn-sm" data-action="open-callback">Request a call-back</button>') +
          '<a class="btn btn-secondary btn-sm" href="https://www.mabs.ie" target="_blank" rel="noopener noreferrer">Visit mabs.ie</a></div>';
      }
    }
    body += '<div class="fake-input"><input disabled placeholder="Typing your own question isn’t part of this prototype" aria-label="Free-text questions are not part of this prototype"><button disabled aria-label="Send (not available)">' + icon('arrow', 18) + '</button></div>';
    return sheetFrame('Ask about this outlook', body);
  }

  function sheetCallback() {
    var body;
    if (ui.callbackDone && state.callback) {
      body = '<div class="done-msg">' + icon('check', 22) + '<div><p><b>Call-back requested.</b> We’ll call you on ' + CALLBACK_TIMES[state.callback.time].toLowerCase() + '.</p>' +
        '<p class="small" style="margin-top:6px">You can cancel it at any time from your home screen.</p></div></div>' +
        '<button class="btn btn-primary btn-block" data-action="close-sheet">Done</button>';
      return sheetFrame('Request a call-back', body);
    }
    var pick = ui.callbackDraft;
    body = '<p id="cb-when"><b>When suits you?</b></p><div role="radiogroup" aria-labelledby="cb-when" style="display:grid;gap:8px">' +
      Object.keys(CALLBACK_TIMES).map(function (k) {
        return '<button class="radio-card" role="radio" aria-checked="' + (pick === k) + '" data-action="cb-pick" data-v="' + k + '">' +
          '<span class="radio-dot" aria-hidden="true"></span><span><b>' + CALLBACK_TIMES[k] + '</b></span></button>';
      }).join('') + '</div>' +
      '<div class="consent">' + '<b>What this shares:</b> only your request and the time you choose, with our support team. It doesn’t share your health-check outlook or answers.</div>' +
      '<button class="btn btn-primary btn-block" data-action="cb-confirm"' + (pick ? '' : ' disabled') + '>Request call-back</button>';
    return sheetFrame('Request a call-back', body);
  }

  /* ------------------------------------------------------------------ */
  /* Demo panel (outside the phone frame)                                */
  /* ------------------------------------------------------------------ */

  var JUMPS = [['home', '1 · Home'], ['questions', '2 · Questions'], ['outlook', '3 · Outlook'], ['options', '4 · Options'], ['share', '5 · Who sees it'], ['support', 'Struggling route'], ['plan', 'My plan'], ['connect', 'Other accounts (sim.)']];

  function renderDemo(route) {
    var html = '<h2>Demo controls</h2><p class="intro">Outside the app, for trying the prototype. Everything here is fictional and stays in this browser. <a href="index.html">About this prototype</a></p>' +
      '<section><h3>Demo date</h3><div class="demo-date">' + fullDate(state.demoDate) + '</div>' +
      '<p class="small">Fixed for the demo, three months before the fixed rate ends.</p></section>' +
      '<section><h3>Test profile</h3><div role="radiogroup" aria-label="Test profile">' +
      P.order.map(function (id) {
        var p = P.profiles[id];
        var blurb = p.demoBlurb.replace('{variableDiff}', euro(C.scenarios(p).variable.diff));
        return '<button class="profile-opt" role="radio" aria-checked="' + (state.profileId === id) + '" data-action="profile" data-v="' + id + '">' +
          '<span><b>' + p.demoLabel + '</b><span class="small">' + blurb + '</span></span></button>';
      }).join('') + '</div>' +
      '<p class="small">Switching profile restarts the demo.</p></section>' +
      '<section><h3>Shortcuts</h3>' +
      '<button class="btn btn-quiet" data-action="fill-sample">Fill this profile’s sample answers</button>' +
      '<button class="btn btn-quiet" data-action="simulate"' + (state.simulated ? ' disabled' : '') + '>' + (state.simulated ? 'Two weeks have passed' : 'Simulate 2 weeks later') + '</button>' +
      '<button class="btn btn-quiet" data-action="reset">Reset demo</button>' +
      '<p class="small">“Simulate 2 weeks later” shows the one repeat reminder if you chose “Remind me later”.</p></section>' +
      '<section><h3>Go to a screen</h3><nav class="jump">' +
      JUMPS.map(function (j) { return '<a href="#/' + j[0] + '"' + (route === j[0] ? ' aria-current="page"' : '') + '>' + j[1] + '</a>'; }).join('') +
      '<a class="concept" href="#/vision"' + (route === 'vision' ? ' aria-current="page"' : '') + '>6 · Vision: AI outlook assistant (concept)</a>' +
      '<a class="concept" href="#/bank"' + (route === 'bank' ? ' aria-current="page"' : '') + '>7 · What the bank sees (concept)</a>' +
      '</nav></section>' +
      '<footer>Larch Bank is fictional. All figures are sample data. Not financial advice.</footer>';
    document.getElementById('demo').innerHTML = html;
  }

  /* ------------------------------------------------------------------ */
  /* Routing and rendering                                               */
  /* ------------------------------------------------------------------ */

  var SCREENS = {
    home: screenHome, questions: screenQuestions, support: screenSupport, outlook: screenOutlook,
    options: screenOptions, share: screenShare, plan: screenPlan, vision: screenVision, bank: screenBank,
    connect: screenConnect, 'connect-approve': screenConnectApprove, accounts: screenAccounts
  };

  function currentRoute() {
    var r = (window.location.hash || '').replace(/^#\/?/, '');
    return SCREENS[r] ? r : 'home';
  }

  function go(route) {
    if (currentRoute() === route) render();
    else window.location.hash = '#/' + route;
  }

  function render() {
    var route = currentRoute();
    var changed = route !== ui.lastRoute;
    if (changed) {
      if (route === 'outlook' && !state.checkDone) { state.checkDone = true; save(); }
      if (route === 'share') ui.shareDraft = state.share;
      ui.sheet = null;
      ui.sourcesOpen = false;
    }
    var app = document.getElementById('app');
    app.innerHTML = SCREENS[route]();
    document.getElementById('sheet').innerHTML = ui.sheet === 'assistant' ? sheetAssistant() : ui.sheet === 'callback' ? sheetCallback() : '';
    renderDemo(route);
    if (changed) {
      ui.lastRoute = route;
      var h = app.querySelector('h1');
      if (h) h.focus({ preventScroll: true });
    }
  }

  // Re-render while keeping the scroll position of the current screen
  function refresh() {
    var sc = document.querySelector('#app .scroll');
    var top = sc ? sc.scrollTop : 0;
    var sb = document.querySelector('.sheet-body');
    var sbTop = sb ? sb.scrollTop : 0;
    render();
    sc = document.querySelector('#app .scroll');
    if (sc) sc.scrollTop = top;
    sb = document.querySelector('.sheet-body');
    if (sb) sb.scrollTop = sbTop;
  }

  var toastTimer;
  function toast(msg) {
    var el = document.getElementById('toast');
    el.textContent = msg;
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { el.textContent = ''; }, 3200);
  }

  function openSheet(name) {
    ui.sheet = name;
    if (name === 'callback') { ui.callbackDraft = null; ui.callbackDone = false; }
    refresh();
    var first = document.querySelector('.sheet .close');
    if (first) first.focus();
  }

  /* ------------------------------------------------------------------ */
  /* Actions                                                             */
  /* ------------------------------------------------------------------ */

  var actions = {
    go: function (el) { go(el.getAttribute('data-to')); },

    snooze: function () {
      state.reminder = 'snoozed'; save(); refresh();
      toast('We’ll remind you once, on ' + dayMonth(addDays(DEMO_START, REMIND_AFTER_DAYS)) + '.');
    },
    'dismiss-reminder': function () {
      state.reminder = 'dismissed'; save(); refresh();
      toast('We won’t show this again. You can still run the check from your mortgage tile.');
    },

    answer: function (el) {
      var q = el.getAttribute('data-q');
      var v = el.getAttribute('data-v');
      var a = state.answers;
      if (q === 'costs') {
        if (v === 'none') a.costs = a.costs.indexOf('none') !== -1 ? [] : ['none'];
        else {
          a.costs = a.costs.filter(function (c) { return c !== 'none'; });
          var i = a.costs.indexOf(v);
          if (i === -1) a.costs.push(v); else a.costs.splice(i, 1);
        }
      } else {
        a[q] = v;
      }
      save();
      // Choosing "Struggling" goes straight to the call-back and MABS route
      if (q === 'comfort' && v === 'struggling') { go('support'); return; }
      refresh();
    },
    'to-outlook': function () {
      if (!answersComplete()) return;
      go(state.answers.comfort === 'struggling' ? 'support' : 'outlook');
    },

    'open-assistant': function () { ui.assistantQ = null; openSheet('assistant'); },
    ask: function (el) { ui.assistantQ = el.getAttribute('data-q'); refresh(); },
    'open-callback': function () { openSheet('callback'); },
    'cb-pick': function (el) { ui.callbackDraft = el.getAttribute('data-v'); refresh(); },
    'cb-confirm': function () {
      if (!ui.callbackDraft) return;
      state.callback = { time: ui.callbackDraft, requestedOn: state.demoDate };
      ui.callbackDone = true; save(); refresh();
    },
    'cancel-callback': function () { state.callback = null; save(); refresh(); toast('Call-back request cancelled.'); },
    'close-sheet': function () { ui.sheet = null; refresh(); },

    'plan-add': function (el) {
      var id = el.getAttribute('data-v');
      var replacing = !!state.plan;
      state.plan = { option: id, addedOn: state.demoDate, done: [] };
      save(); refresh();
      toast(replacing ? 'Your plan now follows “' + T.PLANS[id].title + '”.'
                      : 'Added to your plan. You’ll find it on your home screen.');
    },
    'plan-step': function (el) {
      if (!state.plan) return;
      var id = el.getAttribute('data-v');
      var i = state.plan.done.indexOf(id);
      if (i === -1) state.plan.done.push(id); else state.plan.done.splice(i, 1);
      save(); refresh();
    },
    'plan-remove': function () {
      state.plan = null; save(); go('home');
      toast('Plan removed.');
    },

    'ob-approve': function () {
      state.openBanking = { bank: 'alder', connectedOn: state.demoDate };
      save(); go('outlook');
      toast('Connected: ' + OB.name + ' (simulation).');
    },
    'ob-cancel': function () { go('outlook'); toast('Not connected. Nothing was shared.'); },
    'ob-disconnect': function () {
      state.openBanking = null; save(); go('home');
      toast(OB.name + ' disconnected. We no longer read those accounts.');
    },

    'share-pick': function (el) { ui.shareDraft = el.getAttribute('data-v'); refresh(); },
    'share-save': function () {
      var before = state.share;
      var after = ui.shareDraft || 'private';
      state.share = after;
      state.shareSaved = true;
      state.sharedOn = after === 'shared' ? (before === 'shared' && state.sharedOn ? state.sharedOn : state.demoDate) : null;
      save();
      go('home');
      toast(after === 'shared' ? 'Saved. Your result is shared with our support team.'
        : before === 'shared' ? 'Sharing withdrawn. Your result is private again.'
        : 'Saved. Your result is private.');
    },

    profile: function (el) {
      var id = el.getAttribute('data-v');
      if (id === state.profileId) return;
      state = freshState(id); save();
      ui.lastRoute = null;
      go('home');
      toast('Switched to ' + P.profiles[id].first + '. The demo has restarted.');
    },
    'fill-sample': function () {
      var sa = profile().sampleAnswers;
      state.answers = { income: sa.income, costs: sa.costs.slice(), comfort: sa.comfort };
      save();
      go('questions');
      toast('Sample answers filled in. You can change them.');
    },
    simulate: function () {
      if (state.simulated) return;
      state.demoDate = addDays(state.demoDate, REMIND_AFTER_DAYS);
      state.simulated = true;
      if (state.reminder === 'snoozed') state.reminder = 'final';
      save();
      go('home');
      toast('It’s now ' + fullDate(state.demoDate) + '.');
    },
    reset: function () {
      state = freshState(state.profileId); save();
      ui.lastRoute = null;
      go('home');
      toast('Demo reset.');
    }
  };

  document.addEventListener('click', function (e) {
    var el = e.target.closest('[data-action]');
    if (!el || el.disabled || el.getAttribute('aria-disabled') === 'true') return;
    var fn = actions[el.getAttribute('data-action')];
    if (fn) { e.preventDefault(); fn(el); }
  });

  document.addEventListener('keydown', function (e) {
    if (e.key === 'Escape' && ui.sheet) { ui.sheet = null; refresh(); }
  });

  // Keep "Where this comes from" open across re-renders on the same screen
  document.addEventListener('toggle', function (e) {
    if (e.target.classList && e.target.classList.contains('sources')) ui.sourcesOpen = e.target.open;
  }, true);

  window.addEventListener('hashchange', render);
  render();
})();
